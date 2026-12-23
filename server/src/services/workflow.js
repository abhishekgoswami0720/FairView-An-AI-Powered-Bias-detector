// The steps of FairView's core loop that change more than one record.
// Each one runs in a transaction: every step is saved, or none is.
//
//   manager rates (blind)  ->  deliver (creates a rating link)  ->  client rates through the link
const db = require('../db');
const rows = require('../db/rows');
const audit = require('../utils/audit');
const { auditBy } = require('../utils/audit');
const httpError = require('../utils/httpError');
const sameId = require('../utils/sameId');
const { ratingLinkDays, maxLinksPerTask } = require('../config/env');
const links = require('./links');
const emails = require('./emails');
const analysis = require('./analysis');

const DAY = 24 * 60 * 60 * 1000;

// Loads the task and locks its row until the transaction ends ("for update"), so two
// requests for the same task (two clicks on Deliver, say) run one after the other.
async function loadTaskForUpdate(t, req, taskId) {
  const task = await t.one('select * from tasks where id = $1 and org_id = $2 for update', [taskId, req.user.org]);
  if (!task) throw httpError(404, 'Task not found.');
  return task;
}

async function loadOwnTask(t, req, taskId) {
  const task = await loadTaskForUpdate(t, req, taskId);
  if (!sameId(task.manager_id, req.user.id)) throw httpError(403, 'This is not your task.');
  return task;
}

const exists = async (t, sql, params) => Boolean(await t.one(`select exists (${sql}) as yes`, params).then((r) => r.yes));

async function createLink(t, req, task, expiresAt) {
  const project = await t.one('select id, client_name, client_email, client_added_by_role from projects where id = $1', [task.project_id]);
  const link = await t.one(
    `insert into rating_links (org_id, task_id, project_id, client_name, client_email, client_added_by_role, expires_at, created_by)
     values ($1, $2, $3, $4, $5, $6, $7, $8) returning *`,
    [task.org_id, task.id, project.id, project.client_name, project.client_email, project.client_added_by_role, expiresAt, req.user.id]
  );
  return { link, project };
}

// 1. The manager rates submitted work. He has not seen the client's rating, because the
//    client can only rate after delivery, and delivery needs this rating first.
async function rateAsManager(req, taskId, { score, comment }) {
  return db.tx(async (t) => {
    const task = await loadOwnTask(t, req, taskId);
    if (task.status !== 'submitted') {
      throw httpError(409, task.status === 'delivered' ? 'This work is already delivered.' : 'You can rate work only after it is submitted.');
    }
    if (await exists(t, 'select 1 from manager_ratings where task_id = $1', [task.id])) {
      throw httpError(409, 'You have already rated this work. Ratings cannot be changed.');
    }
    const rating = await t.one(
      `insert into manager_ratings (org_id, task_id, project_id, manager_id, employee_id, score, comment)
       values ($1, $2, $3, $4, $5, $6, $7) returning *`,
      [task.org_id, task.id, task.project_id, task.manager_id, task.employee_id, score, comment || null]
    );
    await auditBy(req, { action: 'rating.manager.create', entity: 'ManagerRating', entityId: rating.id }, t);
    return rows.rating(rating);
  });
}

// 2. Deliver: the work goes to the client and a one-time rating link is created.
//    The email is sent only after everything is saved.
async function deliverTask(req, taskId) {
  const { task, link, weekly } = await db.tx(async (t) => {
    const current = await loadOwnTask(t, req, taskId);
    if (current.status === 'delivered') throw httpError(409, 'This work is already delivered.');
    if (current.status !== 'submitted') throw httpError(409, 'The work has not been submitted yet.');
    if (!(await exists(t, 'select 1 from manager_ratings where task_id = $1', [current.id]))) {
      throw httpError(409, 'Rate this work before delivering it. You rate first, then the client.');
    }
    // A 'weekly' project's link waits up to a week for the digest email (D-88), so it gets a week more.
    const weekly = (await t.one('select client_emails from projects where id = $1', [current.project_id])).client_emails === 'weekly';
    const expiresAt = new Date(Date.now() + (ratingLinkDays + (weekly ? 7 : 0)) * DAY);
    const { link: newLink, project } = await createLink(t, req, current, expiresAt);
    const updated = await t.one(
      `update tasks set status = 'delivered', delivered_at = now(), rating_window_ends_at = $2
       where id = $1 returning *`,
      [current.id, expiresAt]
    );
    const detail = weekly ? `Rating link waits for the weekly email to ${project.client_email}` : `Rating link sent to ${project.client_email}`;
    await auditBy(req, { action: 'task.deliver', entity: 'Task', entityId: current.id, detail }, t);
    return { task: updated, link: newLink, weekly };
  });
  if (weekly) return { task: rows.task(task), emailSent: false, waitingForDigest: true };
  const emailSent = await emails.sendRatingLink(link.id, 'request');
  return { task: rows.task(task), emailSent };
}

// Sends a fresh link when the first one was lost or expired. Older links stop working.
// Allowed for the task's manager and HR, only while the client has not rated.
async function resendRatingLink(req, taskId) {
  const link = await db.tx(async (t) => {
    const task = await loadTaskForUpdate(t, req, taskId);
    if (req.user.role !== 'hr' && !sameId(task.manager_id, req.user.id)) throw httpError(403, 'This is not your task.');
    if (task.status !== 'delivered') throw httpError(409, 'Only delivered work has a rating link.');
    if (await exists(t, 'select 1 from client_ratings where task_id = $1', [task.id])) throw httpError(409, 'The client has already rated this work.');
    const { n } = await t.one('select count(*) as n from rating_links where task_id = $1', [task.id]);
    if (n >= maxLinksPerTask) throw httpError(409, `A rating link has already been sent ${maxLinksPerTask} times for this work.`);
    await t.query('update rating_links set revoked_at = now() where task_id = $1 and used_at is null and revoked_at is null', [task.id]);
    const expiresAt = new Date(Date.now() + ratingLinkDays * DAY);
    const { link: newLink, project } = await createLink(t, req, task, expiresAt);
    await t.query('update tasks set rating_window_ends_at = $2 where id = $1', [task.id, expiresAt]);
    await auditBy(req, { action: 'ratinglink.resend', entity: 'Task', entityId: task.id, detail: `New link sent to ${project.client_email}` }, t);
    return newLink;
  });
  const emailSent = await emails.sendRatingLink(link.id, 'request');
  return { emailSent };
}

// What the client sees when opening the link. Never reveals the manager's rating.
async function describeRatingLink(token) {
  const linkId = links.idFromToken(token);
  if (!linkId || !links.matches('rate', token)) throw httpError(404, 'This rating link is not valid.');
  const r = await db.one(
    `select l.*, o.name as org_name, p.name as project_name, t.title, t.description, t.submission,
            e.name as employee_name
     from rating_links l
     join organizations o on o.id = l.org_id
     join projects p on p.id = l.project_id
     join tasks t on t.id = l.task_id
     join users e on e.id = t.employee_id
     where l.id = $1`,
    [linkId]
  );
  if (!r) throw httpError(404, 'This rating link is not valid.');
  let state = 'ready';
  if (r.used_at) state = 'used';
  else if (r.revoked_at) state = 'replaced';
  else if (r.expires_at < new Date()) state = 'expired';
  return {
    state,
    orgName: r.org_name,
    projectName: r.project_name,
    taskTitle: r.title,
    taskDescription: r.description || null,
    submission: r.submission || null,
    employeeName: r.employee_name,
    clientName: r.client_name,
    expiresAt: r.expires_at,
  };
}

// 3. The client rates. Input is checked BEFORE the link is used up, so a typo never wastes a link.
async function submitClientRating(token, { score, comment }) {
  const linkId = links.idFromToken(token);
  if (!linkId || !links.matches('rate', token)) throw httpError(404, 'This rating link is not valid.');
  const rating = await db.tx(async (t) => {
    const link = await t.one('select * from rating_links where id = $1', [linkId]);
    if (!link) throw httpError(404, 'This rating link is not valid.');
    if (link.used_at) throw httpError(409, 'This work has already been rated. Thank you!');
    if (link.revoked_at) throw httpError(410, 'This link was replaced by a newer one. Please use the latest email.');
    if (link.expires_at < new Date()) throw httpError(410, 'This link has expired. Ask the team to send a new one.');
    // Claim the link: only one request can ever change used_at from empty to a time.
    const claimed = await t.one(
      'update rating_links set used_at = now() where id = $1 and used_at is null and revoked_at is null returning id',
      [link.id]
    );
    if (!claimed) throw httpError(409, 'This work has already been rated. Thank you!');
    const task = await t.one('select * from tasks where id = $1', [link.task_id]);
    const saved = await t.one(
      `insert into client_ratings (org_id, task_id, project_id, manager_id, employee_id, score, comment, client_name, client_email, link_id)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning *`,
      [task.org_id, task.id, task.project_id, task.manager_id, task.employee_id, score, comment || null,
        link.client_name, link.client_email, link.id]
    );
    await audit(
      { org: task.org_id, actorLabel: `client ${link.client_email}`, action: 'rating.client.create', entity: 'ClientRating', entityId: saved.id },
      t
    );
    return saved;
  });
  analysis.schedule(rating.org_id);
  return rows.rating(rating);
}

module.exports = { rateAsManager, deliverTask, resendRatingLink, describeRatingLink, submitClientRating };
