// Erasing personal data on request (D-86; India's DPDP Act, 2023).
//
// The company using FairView decides what happens to its people's data. When someone asks to
// be erased, HR removes their NAME and EMAIL everywhere FairView keeps them. Their ratings stay,
// as numbers with no name attached, because the comparison of manager and client ratings is
// the record the company relies on, and a rating without a name identifies nobody.
//
// The locked tables (client ratings, the audit log) refuse every change, so erasure runs in a
// transaction that sets fairview.erase = 'on'. The database then lets ONLY the personal columns
// change (see 004_account_basics.sql); a score or a date still cannot.
const crypto = require('crypto');
const db = require('../db');
const { auditBy } = require('../utils/audit');
const httpError = require('../utils/httpError');
const sameId = require('../utils/sameId');

const ERASED_PERSON = 'Erased person';
const ERASED_CLIENT = 'Erased client';

// The same client email always becomes the same placeholder inside one company, so counts of
// distinct clients on a Gap Card stay right after an erasure.
const clientPlaceholder = (org, email) =>
  `erased-${crypto.createHash('sha256').update(`${org}:${email}`).digest('hex').slice(0, 16)}@erased.invalid`;
const personPlaceholder = (userId) => `erased-${userId}@erased.invalid`;

async function erasing(fn) {
  return db.tx(async (t) => {
    await t.query(`select set_config('fairview.erase', 'on', true)`);
    return fn(t);
  });
}

// Replaces every mention of the given words in the company's audit details.
async function scrubAudit(t, org, words, replacement) {
  let changed = 0;
  for (const word of words.filter(Boolean)) {
    const rows = await t.query(
      `update audit_log set detail = replace(detail, $2, $3)
       where org_id = $1 and detail is not null and strpos(detail, $2) > 0 returning id`,
      [org, word, replacement]
    );
    changed += rows.length;
  }
  return changed;
}

// HR erases a person who has left (deactivated first, so nobody is erased by accident).
async function erasePerson(req, userId) {
  const user = await db.one('select * from users where id = $1 and org_id = $2', [userId, req.user.org]);
  if (!user) throw httpError(404, 'Person not found.');
  if (sameId(user.id, req.user.id)) throw httpError(409, 'You cannot erase your own account.');
  if (user.erased_at) throw httpError(409, 'This person has already been erased.');
  if (user.active) throw httpError(409, 'Deactivate this person first. Erasure is for people who have left.');

  const result = await erasing(async (t) => {
    await t.query(
      `update users set name = $2, email = $3, password_hash = null, invite_nonce = null, invite_expires_at = null,
                        reset_nonce = null, reset_expires_at = null, verify_nonce = null, erased_at = now()
       where id = $1`,
      [user.id, ERASED_PERSON, personPlaceholder(user.id)]
    );
    const emails = await scrubAudit(t, req.user.org, [user.email], '[erased]');
    // "Assigned to <name>": only on this person's own tasks, because names are not unique.
    const names = await t.query(
      `update audit_log set detail = replace(detail, $3, $4)
       where org_id = $1 and action = 'task.create' and strpos(detail, $3) > 0
         and entity_id in (select id::text from tasks where org_id = $1 and employee_id = $2) returning id`,
      [req.user.org, user.id, user.name, ERASED_PERSON]
    );
    return { auditEntries: emails + names.length };
  });
  await auditBy(req, { action: 'privacy.erase.person', entity: 'User', entityId: user.id, detail: `audit entries cleaned: ${result.auditEntries}` });
  return { erased: true, ...result };
}

// What erasing a client email would touch, so HR can check before doing it.
async function previewClient(org, email) {
  const [projects, ratings, links] = await Promise.all([
    db.query('select id, name, status from projects where org_id = $1 and client_email = $2', [org, email]),
    db.one('select count(*) as n from client_ratings where org_id = $1 and client_email = $2', [org, email]),
    db.one('select count(*) as n from rating_links where org_id = $1 and client_email = $2', [org, email]),
  ]);
  return {
    email,
    projects: projects.map((p) => ({ id: p.id, name: p.name, status: p.status })),
    ratings: Number(ratings.n),
    links: Number(links.n),
  };
}

// HR erases a client contact. Active projects must get a new contact first: an active project
// cannot be left without anyone to rate its work.
async function eraseClient(req, email) {
  const found = await previewClient(req.user.org, email);
  if (found.projects.length === 0 && found.ratings === 0 && found.links === 0) {
    throw httpError(404, 'No client with this email in your company.');
  }
  const active = found.projects.filter((p) => p.status === 'active');
  if (active.length) {
    throw httpError(409, `This client is still the contact of ${active.map((p) => p.name).join(', ')}. Change the client contact or close the project first.`);
  }
  const placeholder = clientPlaceholder(req.user.org, email);
  const result = await erasing(async (t) => {
    const projects = await t.query(
      'update projects set client_name = $3, client_email = $4 where org_id = $1 and client_email = $2 returning id',
      [req.user.org, email, ERASED_CLIENT, placeholder]
    );
    const links = await t.query(
      `update rating_links set client_name = $3, client_email = $4,
              revoked_at = coalesce(revoked_at, case when used_at is null then now() end)
       where org_id = $1 and client_email = $2 returning id`,
      [req.user.org, email, ERASED_CLIENT, placeholder]
    );
    await t.query(
      'update rating_digests set client_name = $3, client_email = $4 where org_id = $1 and client_email = $2',
      [req.user.org, email, ERASED_CLIENT, placeholder]
    );
    const ratings = await t.query(
      'update client_ratings set client_name = $3, client_email = $4 where org_id = $1 and client_email = $2 returning id',
      [req.user.org, email, ERASED_CLIENT, placeholder]
    );
    const details = await scrubAudit(t, req.user.org, [email], '[erased]');
    // The client's own actions are logged under "client <email>" (workflow.submitClientRating).
    const labels = await t.query(
      'update audit_log set actor_label = $3 where org_id = $1 and actor_label = $2 returning id',
      [req.user.org, `client ${email}`, ERASED_CLIENT]
    );
    const auditEntries = details + labels.length;
    return { projects: projects.length, links: links.length, ratings: ratings.length, auditEntries };
  });
  // The audit entry itself names no one.
  await auditBy(req, {
    action: 'privacy.erase.client', entity: 'Client',
    detail: `projects ${result.projects}, ratings ${result.ratings}, links ${result.links}, audit entries ${result.auditEntries}`,
  });
  return { erased: true, ...result };
}

module.exports = { erasePerson, eraseClient, previewClient, clientPlaceholder, ERASED_PERSON, ERASED_CLIENT };
