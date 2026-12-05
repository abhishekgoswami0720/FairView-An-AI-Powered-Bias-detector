const express = require('express');
const db = require('../db');
const rows = require('../db/rows');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditBy } = require('../utils/audit');
const httpError = require('../utils/httpError');
const sameId = require('../utils/sameId');
const v = require('../utils/validate');
const workflow = require('../services/workflow');
const views = require('../services/views');

const router = express.Router();
router.use(requireAuth);

const STATUSES = ['assigned', 'in_progress', 'submitted', 'delivered'];

// POST /api/tasks  (manager) { projectId, employeeId, title, description }
// One piece of work, one owner.
router.post('/', requireRole('manager'), async (req, res) => {
  const b = req.body || {};
  const project = await db.one('select * from projects where id = $1 and org_id = $2', [v.id(b.projectId, 'project'), req.user.org]);
  if (!project) throw httpError(404, 'Project not found.');
  if (!sameId(project.manager_id, req.user.id)) throw httpError(403, 'This is not your project.');
  if (project.status !== 'active') throw httpError(409, 'This project is closed for new work.');

  const employee = await db.one(
    `select id, name from users where id = $1 and org_id = $2 and role = 'employee' and active`,
    [v.id(b.employeeId, 'employee'), req.user.org]
  );
  if (!employee) throw httpError(400, 'Please choose an active employee.');

  const task = await db.one(
    `insert into tasks (org_id, project_id, manager_id, employee_id, title, description)
     values ($1, $2, $3, $4, $5, $6) returning *`,
    [req.user.org, project.id, req.user.id, employee.id, v.text(b.title, 'Title', { required: true, max: 200 }),
      v.text(b.description, 'Description', { max: 5000 }) || null]
  );
  await auditBy(req, { action: 'task.create', entity: 'Task', entityId: task.id, detail: `Assigned to ${employee.name}` });
  res.status(201).json(rows.task(task));
});

// GET /api/tasks?status=submitted&projectId=...
// Employee: her work. Manager: work he manages. HR: everything.
router.get('/', async (req, res) => {
  const { org, id, role } = req.user;
  const status = req.query.status ? v.oneOf(req.query.status, STATUSES, 'Status') : null;
  const projectId = req.query.projectId ? v.id(req.query.projectId, 'project') : null;
  const tasks = (
    await db.query(
      `${rows.TASK_WITH_NAMES}
       where t.org_id = $1
         and ($2 <> 'employee' or t.employee_id = $3)
         and ($2 <> 'manager' or t.manager_id = $3)
         and ($4::text is null or t.status = $4)
         and ($5::uuid is null or t.project_id = $5)
       order by t.updated_at desc
       limit 500`,
      [org, role, id, status, projectId]
    )
  ).map(rows.task);
  res.json(await views.withRatings(tasks, req.user));
});

// GET /api/tasks/:id
router.get('/:id', async (req, res) => {
  const task = rows.task(await db.one(`${rows.TASK_WITH_NAMES} where t.id = $1 and t.org_id = $2`, [v.id(req.params.id), req.user.org]));
  if (!task) throw httpError(404, 'Task not found.');
  const allowed = req.user.role === 'hr' || sameId(task.manager, req.user.id) || sameId(task.employee, req.user.id);
  if (!allowed) throw httpError(403, 'You do not have access to this task.');
  const [withRatings] = await views.withRatings([task], req.user);
  res.json(withRatings);
});

// PATCH /api/tasks/:id/status  { status, submission }
// Employee: assigned -> in_progress -> submitted
// Manager:  submitted -> in_progress (send back for rework, only before he has rated it)
router.patch('/:id/status', requireRole('employee', 'manager'), async (req, res) => {
  const b = req.body || {};
  const status = v.oneOf(b.status, ['in_progress', 'submitted'], 'Status');
  const task = await db.one('select * from tasks where id = $1 and org_id = $2', [v.id(req.params.id), req.user.org]);
  if (!task) throw httpError(404, 'Task not found.');

  const project = await db.one('select status from projects where id = $1', [task.project_id]);
  if (project.status !== 'active') throw httpError(409, 'This project is closed.');

  let submission = null;
  if (req.user.role === 'employee') {
    if (!sameId(task.employee_id, req.user.id)) throw httpError(403, 'This is not your task.');
    const next = { assigned: 'in_progress', in_progress: 'submitted' };
    if (next[task.status] !== status) throw httpError(409, `Work that is "${task.status}" cannot move to "${status}".`);
    if (status === 'submitted') submission = v.text(b.submission, 'A link or note about the work', { required: true, max: 5000 });
  } else {
    if (!sameId(task.manager_id, req.user.id)) throw httpError(403, 'This is not your task.');
    if (!(task.status === 'submitted' && status === 'in_progress')) {
      throw httpError(409, 'A manager can only send submitted work back for rework.');
    }
    if (await db.one('select 1 from manager_ratings where task_id = $1', [task.id])) {
      throw httpError(409, 'You have already rated this work, so it cannot be sent back.');
    }
  }

  // "and status = $4": the change only happens if nobody moved the task in the meantime.
  const updated = await db.one(
    `update tasks set status = $2,
       submission = coalesce($3, submission),
       submitted_at = case when $3::text is not null then now() else submitted_at end
     where id = $1 and status = $4 returning *`,
    [task.id, status, submission, task.status]
  );
  if (!updated) throw httpError(409, 'This work changed in the meantime. Please reload.');
  await auditBy(req, { action: `task.${status === 'in_progress' && req.user.role === 'manager' ? 'rework' : status}`, entity: 'Task', entityId: task.id });
  res.json(rows.task(updated));
});

// POST /api/tasks/:id/rating  (manager) { score: 1-5, comment }
// The blind rating: given before delivery, so before the client's rating can exist. Locked once saved.
router.post('/:id/rating', requireRole('manager'), async (req, res) => {
  const b = req.body || {};
  const rating = await workflow.rateAsManager(req, v.id(req.params.id), {
    score: v.stars(b.score),
    comment: v.text(b.comment, 'Comment', { max: 1000 }),
  });
  res.status(201).json(rating);
});

// POST /api/tasks/:id/deliver  (manager) -> emails the client a one-time rating link,
// or, on a 'weekly' project, adds it to the next weekly email (D-88).
router.post('/:id/deliver', requireRole('manager'), async (req, res) => {
  res.json(await workflow.deliverTask(req, v.id(req.params.id)));
});

// POST /api/tasks/:id/resend-link  (task's manager or HR) -> a new link; older ones stop working.
router.post('/:id/resend-link', requireRole('manager', 'hr'), async (req, res) => {
  res.json(await workflow.resendRatingLink(req, v.id(req.params.id)));
});

module.exports = router;
