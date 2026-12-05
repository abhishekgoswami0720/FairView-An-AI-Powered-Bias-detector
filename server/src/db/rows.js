// Turns database rows (snake_case columns) into the JSON the API sends.
// The shapes are the same as before the move to Postgres (`_id`, nested `client`, references
// like `manager: { _id, name }`), so the web app did not have to change.
//
// A reference column such as manager_id becomes either the plain id, or, when the query also
// selected manager_name, an object { _id, name } (what Mongoose called "populate").

const { isPersonal } = require('../utils/clientEmail');

function ref(row, key, extra = {}) {
  const id = row[`${key}_id`];
  if (id == null) return null;
  const name = row[`${key}_name`];
  if (name === undefined) return id;
  const out = { _id: id, name };
  for (const [field, column] of Object.entries(extra)) {
    if (row[column] !== undefined) out[field] = row[column];
  }
  return out;
}

const stamps = (r) => ({ createdAt: r.created_at, ...(r.updated_at !== undefined ? { updatedAt: r.updated_at } : {}) });

function organization(r) {
  if (!r) return null;
  const analysis = r.analysis_last_run_at
    ? {
        lastRunAt: r.analysis_last_run_at,
        lastStatus: r.analysis_last_status,
        lastError: r.analysis_last_error ?? undefined,
        pairsAnalysed: r.analysis_pairs_analysed ?? undefined,
      }
    : null;
  return { _id: r.id, name: r.name, analysis, ...stamps(r) };
}

// Never includes password_hash or invite_nonce, even if the query selected them.
function user(r) {
  if (!r) return null;
  return {
    _id: r.id, org: r.org_id, name: r.name, email: r.email, role: r.role, active: r.active,
    inviteExpiresAt: r.invite_expires_at ?? undefined, ...stamps(r),
  };
}

// clientCheck (HR only, D-85): is the client's email a personal address, and who chose the contact.
function project(r, { hideClientEmail = false, clientCheck = false } = {}) {
  if (!r) return null;
  const client = { name: r.client_name, email: r.client_email, company: r.client_company ?? undefined };
  if (clientCheck) client.check = { personal: isPersonal(r.client_email), addedBy: r.client_added_by_role ?? null };
  if (hideClientEmail) delete client.email;
  return {
    _id: r.id, org: r.org_id, name: r.name, description: r.description ?? undefined,
    manager: ref(r, 'manager'), client, clientEmails: r.client_emails ?? 'each', status: r.status, ...stamps(r),
  };
}

function task(r) {
  if (!r) return null;
  let projectRef = r.project_id;
  if (r.project_name !== undefined) {
    projectRef = { _id: r.project_id, name: r.project_name, client: { company: r.project_client_company ?? undefined } };
    if (r.project_client_name !== undefined) projectRef.client.name = r.project_client_name;
  }
  return {
    _id: r.id, org: r.org_id, project: projectRef, manager: ref(r, 'manager'), employee: ref(r, 'employee'),
    title: r.title, description: r.description ?? undefined, status: r.status,
    submission: r.submission ?? undefined, submittedAt: r.submitted_at ?? undefined,
    deliveredAt: r.delivered_at ?? undefined, ratingWindowEndsAt: r.rating_window_ends_at ?? undefined,
    ...stamps(r),
  };
}

function rating(r) {
  if (!r) return null;
  const out = {
    _id: r.id, org: r.org_id, task: r.task_id, project: r.project_id, manager: r.manager_id,
    employee: r.employee_id, score: r.score, comment: r.comment ?? undefined, createdAt: r.created_at,
  };
  if (r.client_email !== undefined) Object.assign(out, { clientName: r.client_name, clientEmail: r.client_email, link: r.link_id });
  return out;
}

function gapCard(r) {
  if (!r) return null;
  return {
    _id: r.id, org: r.org_id, manager: ref(r, 'manager', { email: 'manager_email' }),
    employee: ref(r, 'employee', { email: 'employee_email' }), status: r.status,
    snapshot: r.snapshot, latest: r.latest ?? undefined, latestAt: r.latest_at ?? undefined,
    review: {
      by: r.review_by_name !== undefined && r.review_by ? { _id: r.review_by, name: r.review_by_name } : r.review_by ?? undefined,
      at: r.review_at ?? undefined, outcome: r.review_outcome ?? undefined, note: r.review_note ?? undefined,
    },
    ...stamps(r),
  };
}

function auditEntry(r) {
  return {
    _id: r.id, org: r.org_id,
    actor: r.actor_id ? (r.actor_name !== undefined ? { _id: r.actor_id, name: r.actor_name, role: r.actor_role } : r.actor_id) : null,
    actorLabel: r.actor_label ?? undefined, action: r.action, entity: r.entity, entityId: r.entity_id ?? undefined,
    outcome: r.outcome, detail: r.detail ?? undefined, createdAt: r.created_at,
  };
}

// SELECT ... for a task with its project, manager and employee names joined in.
const TASK_WITH_NAMES = `
  select t.*, p.name as project_name, p.client_company as project_client_company,
         p.client_name as project_client_name, m.name as manager_name, e.name as employee_name
  from tasks t
  join projects p on p.id = t.project_id
  join users m on m.id = t.manager_id
  join users e on e.id = t.employee_id`;

const GAP_CARD_WITH_NAMES = `
  select g.*, m.name as manager_name, m.email as manager_email, e.name as employee_name,
         e.email as employee_email, rb.name as review_by_name
  from gap_cards g
  join users m on m.id = g.manager_id
  join users e on e.id = g.employee_id
  left join users rb on rb.id = g.review_by`;

module.exports = { organization, user, project, task, rating, gapCard, auditEntry, TASK_WITH_NAMES, GAP_CARD_WITH_NAMES };
