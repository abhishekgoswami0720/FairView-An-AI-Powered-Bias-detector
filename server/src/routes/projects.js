const express = require('express');
const db = require('../db');
const rows = require('../db/rows');
const { requireAuth, requireRole, requireVerified } = require('../middleware/auth');
const { auditBy } = require('../utils/audit');
const httpError = require('../utils/httpError');
const sameId = require('../utils/sameId');
const v = require('../utils/validate');
const views = require('../services/views');
const { domainOf, PERSONAL_DOMAINS } = require('../utils/clientEmail');

const router = express.Router();
router.use(requireAuth);

// The client contact must be a real outsider: an email that belongs to someone in
// FairView, or one on the company's own domain, could be used to rate one's own team (D-85).
async function checkClient(raw, org) {
  const client = {
    name: v.text(raw?.name, 'Client name', { required: true, max: 120 }),
    email: v.email(raw?.email, 'Client email'),
    company: v.text(raw?.company, 'Client company', { max: 120 }),
  };
  if (await db.one('select 1 from users where email = $1', [client.email])) {
    throw httpError(400, 'The client email belongs to a FairView user. Use the email of the person at the client who accepts the work.');
  }
  const domain = domainOf(client.email);
  if (!PERSONAL_DOMAINS.has(domain) && (await db.one(`select 1 from users where org_id = $1 and split_part(email, '@', 2) = $2 limit 1`, [org, domain]))) {
    throw httpError(400, `${domain} is your company's own email domain. The client must be someone outside the company: use the email of the person at the client who accepts the work.`);
  }
  return client;
}

// Returns the projects row (snake_case) or a 404.
async function loadProject(req, id) {
  const project = await db.one('select * from projects where id = $1 and org_id = $2', [v.id(id), req.user.org]);
  if (!project) throw httpError(404, 'Project not found.');
  return project;
}

function canSee(req, project, employeeTaskExists) {
  return req.user.role === 'hr' || sameId(project.manager_id, req.user.id) || employeeTaskExists;
}

const withManagerName = (id) =>
  db.one('select p.*, m.name as manager_name from projects p join users m on m.id = p.manager_id where p.id = $1', [id]);

// POST /api/projects  (manager or HR) { name, description, client: { name, email, company }, managerId? }
// A manager creates his own projects; HR must say which manager runs it.
router.post('/', requireRole('manager', 'hr'), requireVerified, async (req, res) => {
  const b = req.body || {};
  let managerId = req.user.id;
  if (req.user.role === 'hr') {
    managerId = v.id(b.managerId, 'manager');
    const manager = await db.one(
      `select 1 from users where id = $1 and org_id = $2 and role = 'manager' and active`,
      [managerId, req.user.org]
    );
    if (!manager) throw httpError(400, 'Please choose an active manager.');
  }
  const client = await checkClient(b.client, req.user.org);
  const project = await db.one(
    `insert into projects (org_id, name, description, manager_id, client_name, client_email, client_company, client_added_by_role)
     values ($1, $2, $3, $4, $5, $6, $7, $8) returning *`,
    [req.user.org, v.text(b.name, 'Project name', { required: true, max: 200 }),
      v.text(b.description, 'Description', { max: 5000 }) || null, managerId, client.name, client.email, client.company || null, req.user.role]
  );
  await auditBy(req, { action: 'project.create', entity: 'Project', entityId: project.id, detail: `Client ${project.client_email}` });
  res.status(201).json(rows.project(project, { clientCheck: req.user.role === 'hr' }));
});

// GET /api/projects  -> HR: all; manager: his own; employee: projects with a task of hers.
router.get('/', async (req, res) => {
  const { org, id, role } = req.user;
  const list = await db.query(
    `select p.*, m.name as manager_name,
            coalesce((select jsonb_object_agg(status, n) from
                      (select status, count(*) as n from tasks where project_id = p.id group by status) c), '{}') as task_counts
     from projects p join users m on m.id = p.manager_id
     where p.org_id = $1
       and ($2 <> 'manager' or p.manager_id = $3)
       and ($2 <> 'employee' or exists (select 1 from tasks t where t.project_id = p.id and t.employee_id = $3))
     order by p.status, p.created_at desc`,
    [org, role, id]
  );
  // Only HR and the project's manager see the client's email address; only HR sees the client check.
  res.json(list.map((p) => ({ ...rows.project(p, { hideClientEmail: role === 'employee', clientCheck: role === 'hr' }), taskCounts: p.task_counts })));
});

// GET /api/projects/:id  -> the project and its tasks (an employee sees only her own tasks).
router.get('/:id', async (req, res) => {
  const project = await loadProject(req, req.params.id);
  const isEmployee = req.user.role === 'employee';
  const tasks = (
    await db.query(
      `${rows.TASK_WITH_NAMES} where t.project_id = $1 and ($2::uuid is null or t.employee_id = $2) order by t.created_at desc`,
      [project.id, isEmployee ? req.user.id : null]
    )
  ).map(rows.task);
  if (!canSee(req, project, isEmployee && tasks.length > 0)) throw httpError(403, 'You do not have access to this project.');
  const json = rows.project(await withManagerName(project.id), { hideClientEmail: isEmployee, clientCheck: req.user.role === 'hr' });
  res.json({ project: json, tasks: await views.withRatings(tasks, req.user) });
});

// PATCH /api/projects/:id/client  (HR only) { name, email, company }
// Only HR can change who receives rating links, and every change is logged.
// Links that were already sent keep going to the old contact.
router.patch('/:id/client', requireRole('hr'), async (req, res) => {
  const project = await loadProject(req, req.params.id);
  const client = await checkClient(req.body, req.user.org);
  const updated = await db.one(
    `update projects set client_name = $2, client_email = $3, client_company = $4, client_added_by_role = 'hr' where id = $1 returning *`,
    [project.id, client.name, client.email, client.company || null]
  );
  await auditBy(req, { action: 'project.client.change', entity: 'Project', entityId: project.id, detail: `${project.client_email} -> ${client.email}` });
  res.json(rows.project(updated, { clientCheck: true }));
});

// PATCH /api/projects/:id/status  (project's manager or HR) { status: 'active' | 'closed' }
router.patch('/:id/status', requireRole('manager', 'hr'), async (req, res) => {
  const project = await loadProject(req, req.params.id);
  if (req.user.role !== 'hr' && !sameId(project.manager_id, req.user.id)) throw httpError(403, 'This is not your project.');
  const status = v.oneOf(req.body?.status, ['active', 'closed'], 'Status');
  const updated = await db.one('update projects set status = $2 where id = $1 returning *', [project.id, status]);
  await auditBy(req, { action: `project.${status}`, entity: 'Project', entityId: project.id });
  res.json(rows.project(updated));
});

module.exports = router;
