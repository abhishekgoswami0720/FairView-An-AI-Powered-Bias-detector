// Companies, people and logins.
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { parse } = require('csv-parse/sync');
const db = require('../db');
const rows = require('../db/rows');
const audit = require('../utils/audit');
const { auditBy } = require('../utils/audit');
const httpError = require('../utils/httpError');
const v = require('../utils/validate');
const { required, jwtExpiresIn, inviteDays } = require('../config/env');
const links = require('./links');
const emails = require('./emails');

const ROLES = ['hr', 'manager', 'employee'];
const BCRYPT_COST = 10;
const MAX_IMPORT_ROWS = 500;

// `user` is a users row (snake_case).
function loginToken(user) {
  return jwt.sign({ sub: String(user.id) }, required('JWT_SECRET'), { expiresIn: jwtExpiresIn });
}

function publicUser(user, orgName) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, org: user.org_id, orgName };
}

const orgName = async (orgId) => (await db.one('select name from organizations where id = $1', [orgId])).name;

// A new company signs up. This is the only public way to create an account, and it can
// only create a brand-new company with its first HR admin: nobody can join an existing
// company or choose a role this way.
async function signupOrganization({ orgName: name, name: personName, email, password }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const { org, user } = await db.tx(async (t) => {
    if (await t.one('select 1 from users where email = $1', [email])) throw httpError(409, 'An account with this email already exists.');
    const newOrg = await t.one('insert into organizations (name) values ($1) returning *', [name]);
    const newUser = await t.one(
      `insert into users (org_id, name, email, password_hash, role) values ($1, $2, $3, $4, 'hr') returning *`,
      [newOrg.id, personName, email, passwordHash]
    );
    await audit({ org: newOrg.id, actor: newUser.id, action: 'org.create', entity: 'Organization', entityId: newOrg.id }, t);
    return { org: newOrg, user: newUser };
  });
  return { token: loginToken(user), user: publicUser(user, org.name) };
}

function newInvite() {
  return {
    inviteNonce: crypto.randomBytes(16).toString('hex'),
    inviteExpiresAt: new Date(Date.now() + inviteDays * 24 * 60 * 60 * 1000),
  };
}

// HR adds a person. They get an email with a link to choose their own password,
// so HR never knows anyone's password.
async function inviteUser(req, { name, email, role }) {
  const invite = newInvite();
  const user = await db.one(
    `insert into users (org_id, name, email, role, invite_nonce, invite_expires_at)
     values ($1, $2, $3, $4, $5, $6) returning *`,
    [req.user.org, name, email, role, invite.inviteNonce, invite.inviteExpiresAt]
  );
  await auditBy(req, { action: 'user.invite', entity: 'User', entityId: user.id, detail: `${email} as ${role}` });
  const emailSent = await emails.sendInvite(user.id, invite.inviteNonce, req.user.name);
  return { user: rows.user(user), emailSent };
}

async function resendInvite(req, userId) {
  const user = await db.one('select id, password_hash from users where id = $1 and org_id = $2', [userId, req.user.org]);
  if (!user) throw httpError(404, 'Person not found.');
  if (user.password_hash) throw httpError(409, 'This person has already set their password.');
  const invite = newInvite(); // the new nonce makes every older invite link stop working
  await db.query('update users set invite_nonce = $2, invite_expires_at = $3 where id = $1', [user.id, invite.inviteNonce, invite.inviteExpiresAt]);
  await auditBy(req, { action: 'user.invite.resend', entity: 'User', entityId: user.id });
  return { emailSent: await emails.sendInvite(user.id, invite.inviteNonce, req.user.name) };
}

// CSV with the columns name, email, role (header row required). Each row is added on its
// own: one bad row does not stop the others, and every problem is reported back by row number.
async function importUsers(req, csvText) {
  let rows;
  try {
    rows = parse(csvText, { columns: (h) => h.map((c) => String(c).trim().toLowerCase()), skip_empty_lines: true, trim: true, bom: true });
  } catch (err) {
    throw httpError(400, `This file is not a valid CSV: ${err.message}`);
  }
  if (rows.length === 0) throw httpError(400, 'The file has no rows.');
  if (rows.length > MAX_IMPORT_ROWS) throw httpError(400, `At most ${MAX_IMPORT_ROWS} people per file.`);
  if (!('name' in rows[0] && 'email' in rows[0] && 'role' in rows[0])) {
    throw httpError(400, 'The first row must be the headers: name, email, role');
  }
  const created = [];
  const errors = [];
  for (const [i, row] of rows.entries()) {
    const line = i + 2; // +1 for the header, +1 because people count from 1
    try {
      const name = v.text(row.name, 'Name', { required: true, max: 120 });
      const email = v.email(row.email);
      const role = v.oneOf(String(row.role).toLowerCase(), ROLES, 'Role');
      const { user, emailSent } = await inviteUser(req, { name, email, role });
      created.push({ line, id: user._id, name, email, role, emailSent });
    } catch (err) {
      errors.push({ line, error: err.code === '23505' ? 'This email already has an account.' : err.message });
    }
  }
  return { created, errors };
}

async function describeInvite(token) {
  const user = await findInvitedUser(token);
  return { name: user.name, email: user.email, role: user.role, orgName: await orgName(user.org_id) };
}

async function findInvitedUser(token) {
  const userId = links.idFromToken(token);
  const user = userId && (await db.one('select * from users where id = $1', [userId]));
  if (!user || !user.invite_nonce || !links.matches('invite', token, user.invite_nonce)) {
    throw httpError(404, 'This invite link is not valid or has already been used.');
  }
  if (user.invite_expires_at < new Date()) throw httpError(410, 'This invite has expired. Ask your HR team to send a new one.');
  if (!user.active) throw httpError(403, 'This account has been deactivated.');
  return user;
}

async function acceptInvite(token, password) {
  const user = await findInvitedUser(token);
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  // Only succeeds if the nonce is still the one in the link, so the link works exactly once.
  const updated = await db.one(
    `update users set password_hash = $3, invite_nonce = null, invite_expires_at = null
     where id = $1 and invite_nonce = $2 returning *`,
    [user.id, user.invite_nonce, passwordHash]
  );
  if (!updated) throw httpError(409, 'This invite link has already been used.');
  await audit({ org: user.org_id, actor: user.id, action: 'user.invite.accept', entity: 'User', entityId: user.id });
  return { token: loginToken(updated), user: publicUser(updated, await orgName(user.org_id)) };
}

// Runs a bcrypt check even when the email is unknown, so both cases take the same time
// and nobody can find out which emails have accounts by timing the reply.
const DUMMY_HASH = bcrypt.hashSync('fairview-timing-guard', BCRYPT_COST);

async function login(email, password) {
  const user = await db.one('select * from users where email = $1', [email]);
  const ok = await bcrypt.compare(password, user?.password_hash || DUMMY_HASH);
  if (!user || !user.password_hash || !ok) throw httpError(401, 'Wrong email or password.');
  if (!user.active) throw httpError(403, 'This account has been deactivated. Contact your HR team.');
  return { token: loginToken(user), user: publicUser(user, await orgName(user.org_id)) };
}

module.exports = {
  signupOrganization, inviteUser, resendInvite, importUsers, describeInvite, acceptInvite, login, publicUser, orgName, ROLES,
};
