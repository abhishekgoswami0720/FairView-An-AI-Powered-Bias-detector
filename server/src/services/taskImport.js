// Import a project's work from a CSV file (D-87), so a manager never types his task list twice.
//
// The file can be our simple template or a Jira "Export CSV":
//   title        also read from: summary, task
//   assignee     also read from: employee, employee email, email, assignee email, owner
//                (an employee's email, or her full name exactly as it is in FairView)
//   description  optional; also read from: details
//
// All or nothing: every line is checked first. If any line is wrong, nothing is added and the
// reply lists every problem, so the manager fixes the file and uploads it again. Uploading the
// same file twice is safe: work with the same title and owner already on the project is refused.
const { parse } = require('csv-parse/sync');
const db = require('../db');
const rows = require('../db/rows');
const { auditBy } = require('../utils/audit');
const httpError = require('../utils/httpError');
const sameId = require('../utils/sameId');
const v = require('../utils/validate');

const MAX_ROWS = 500;
const COLUMNS = {
  title: ['title', 'summary', 'task'],
  assignee: ['assignee', 'employee', 'employee email', 'employee_email', 'email', 'assignee email', 'owner'],
  description: ['description', 'details'],
};

const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

// Finds which header holds each field. Jira repeats some headers, so the first match wins.
function findColumns(headers) {
  const found = {};
  for (const [field, names] of Object.entries(COLUMNS)) {
    const index = headers.findIndex((h) => names.includes(norm(h)));
    if (index >= 0) found[field] = index;
  }
  if (found.title === undefined || found.assignee === undefined) {
    throw httpError(400, 'The first row must be the headers, with at least: title, assignee. A Jira export (Summary, Assignee) also works.');
  }
  return found;
}

function readCsv(csvText) {
  let lines;
  try {
    lines = parse(csvText, { skip_empty_lines: true, trim: true, bom: true, relax_column_count: true });
  } catch (err) {
    throw httpError(400, `This file is not a valid CSV: ${err.message}`);
  }
  if (lines.length < 2) throw httpError(400, 'The file has no work in it: only a header row, or nothing at all.');
  if (lines.length - 1 > MAX_ROWS) throw httpError(400, `At most ${MAX_ROWS} pieces of work per file.`);
  return { cols: findColumns(lines[0]), body: lines.slice(1) };
}

async function importTasks(req, projectId, csvText) {
  const project = await db.one('select * from projects where id = $1 and org_id = $2', [projectId, req.user.org]);
  if (!project) throw httpError(404, 'Project not found.');
  if (!sameId(project.manager_id, req.user.id)) throw httpError(403, 'This is not your project.');
  if (project.status !== 'active') throw httpError(409, 'This project is closed for new work.');

  const { cols, body } = readCsv(csvText);
  const employees = await db.query(`select id, name, email from users where org_id = $1 and role = 'employee' and active`, [req.user.org]);
  const byEmail = new Map(employees.map((e) => [e.email, e]));
  const byName = new Map();
  for (const e of employees) byName.set(norm(e.name), byName.has(norm(e.name)) ? 'many' : e);
  const existing = new Set(
    (await db.query('select title, employee_id from tasks where project_id = $1', [project.id])).map((t) => `${norm(t.title)}|${t.employee_id}`)
  );

  const ready = [];
  const errors = [];
  const seen = new Set();
  body.forEach((cells, i) => {
    const line = i + 2; // +1 for the header row, +1 because people count from 1
    try {
      const title = v.text(cells[cols.title], 'Title', { required: true, max: 200 });
      const description = cols.description === undefined ? undefined : v.text(cells[cols.description], 'Description', { max: 5000 });
      const who = norm(cells[cols.assignee]);
      if (!who) throw httpError(400, 'Assignee is empty.');
      const employee = who.includes('@') ? byEmail.get(who) : byName.get(who);
      if (employee === 'many') throw httpError(400, `Two employees are called "${cells[cols.assignee]}". Use her email instead.`);
      if (!employee) throw httpError(400, `"${cells[cols.assignee]}" is not an active employee in FairView.`);
      const key = `${norm(title)}|${employee.id}`;
      if (existing.has(key)) throw httpError(400, `"${title}" for ${employee.name} is already on this project.`);
      if (seen.has(key)) throw httpError(400, `"${title}" for ${employee.name} is in the file twice.`);
      seen.add(key);
      ready.push({ line, title, description, employee });
    } catch (err) {
      errors.push({ line, error: err.message });
    }
  });
  if (errors.length) return { created: [], errors };

  const created = await db.tx(async (t) => {
    const out = [];
    for (const r of ready) {
      const task = await t.one(
        `insert into tasks (org_id, project_id, manager_id, employee_id, title, description)
         values ($1, $2, $3, $4, $5, $6) returning *`,
        [req.user.org, project.id, req.user.id, r.employee.id, r.title, r.description || null]
      );
      await auditBy(req, { action: 'task.create', entity: 'Task', entityId: task.id, detail: `Assigned to ${r.employee.name} (CSV import)` }, t);
      out.push({ line: r.line, ...rows.task(task), employeeName: r.employee.name });
    }
    return out;
  });
  return { created, errors: [] };
}

module.exports = { importTasks, MAX_ROWS };
