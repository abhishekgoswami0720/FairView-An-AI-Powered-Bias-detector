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
// The version of the Terms and Privacy Policy a person accepts (shown on /terms and /privacy).
const TERMS_VERSION = '2026-12-05';
const RESET_MINUTES = 60;
const BCRYPT_COST = 10;
const MAX_IMPORT_ROWS = 500;

// `user` is a users row (snake_case).
function loginToken(user) {
  return jwt.sign({ sub: String(user.id) }, required('JWT_SECRET'), { expiresIn: jwtExpiresIn });
}

function publicUser(user, orgName) {
  return {
    id: user.id, name: user.name, email: user.email, role: user.role, org: user.org_id, orgName,
    emailVerified: Boolean(user.email_verified_at),
  };
}

const orgName = async (orgId) => (await db.one('select name from organizations where id = $1', [orgId])).name;

// A new company signs up. This is the only public way to create an account, and it can
// only create a brand-new company with its first HR admin: nobody can join an existing
// company or choose a role this way.
// The new HR admin must accept the terms, and confirms their email with a link before they
// can add people or projects (D-86).
async function signupOrganization({ orgName: name, name: personName, email, password, acceptTerms }) {
  if (acceptTerms !== true) throw httpError(400, 'Please accept the Terms and the Privacy Policy to create a company.');
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const verifyNonce = crypto.randomBytes(16).toString('hex');
  const { org, user } = await db.tx(async (t) => {
    if (await t.one('select 1 from users where email = $1', [email])) throw httpError(409, 'An account with this email already exists.');
    const newOrg = await t.one('insert into organizations (name) values ($1) returning *', [name]);
    const newUser = await t.one(
      `insert into users (org_id, name, email, password_hash, role, email_verified_at, verify_nonce, terms_accepted_at, terms_version)
       values ($1, $2, $3, $4, 'hr', null, $5, now(), $6) returning *`,
      [newOrg.id, personName, email, passwordHash, verifyNonce, TERMS_VERSION]
    );
    await audit({ org: newOrg.id, actor: newUser.id, action: 'org.create', entity: 'Organization', entityId: newOrg.id }, t);
    return { org: newOrg, user: newUser };
  });
  const emailSent = await emails.sendEmailCheck(user, verifyNonce);
  return { token: loginToken(user), user: publicUser(user, org.name), emailSent };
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
    `update users set password_hash = $3, invite_nonce = null, invite_expires_at = null,
                     password_changed_at = now(), terms_accepted_at = now(), terms_version = $4
     where id = $1 and invite_nonce = $2 returning *`,
    [user.id, user.invite_nonce, passwordHash, TERMS_VERSION]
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

// ---- Forgot password (D-86) ----

// Always answers the same way, whether or not the email has an account, so the form cannot
// be used to find out who uses FairView. A reset is sent only to an active account that has
// a password (someone still invited uses their invite link instead).
async function requestPasswordReset(email) {
  const user = await db.one('select * from users where email = $1', [email]);
  if (user && user.active && user.password_hash && !user.erased_at) {
    const nonce = crypto.randomBytes(16).toString('hex');
    await db.query('update users set reset_nonce = $2, reset_expires_at = $3 where id = $1', [
      user.id, nonce, new Date(Date.now() + RESET_MINUTES * 60 * 1000),
    ]);
    await audit({ org: user.org_id, actor: user.id, action: 'user.password.reset.request', entity: 'User', entityId: user.id });
    await emails.sendPasswordReset(user, nonce);
  }
  return { message: 'If an account uses this email, we have sent it a link to reset the password.' };
}

async function findResetUser(token) {
  const userId = links.idFromToken(token);
  const user = userId && (await db.one('select * from users where id = $1', [userId]));
  if (!user || !user.reset_nonce || !links.matches('reset', token, user.reset_nonce)) {
    throw httpError(404, 'This reset link is not valid or has already been used.');
  }
  if (user.reset_expires_at < new Date()) throw httpError(410, 'This reset link has expired. Ask for a new one.');
  if (!user.active) throw httpError(403, 'This account has been deactivated.');
  return user;
}

async function describeReset(token) {
  const user = await findResetUser(token);
  return { email: user.email };
}

// Sets the new password, ends the link, and logs out every other session: a login token
// issued before this moment stops working (requireAuth compares it with password_changed_at).
async function resetPassword(token, password) {
  const user = await findResetUser(token);
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const updated = await db.one(
    `update users set password_hash = $3, reset_nonce = null, reset_expires_at = null, password_changed_at = now()
     where id = $1 and reset_nonce = $2 returning *`,
    [user.id, user.reset_nonce, passwordHash]
  );
  if (!updated) throw httpError(409, 'This reset link has already been used.');
  await audit({ org: user.org_id, actor: user.id, action: 'user.password.reset', entity: 'User', entityId: user.id });
  return { token: loginToken(updated), user: publicUser(updated, await orgName(user.org_id)) };
}

// ---- Email verification (D-86) ----

async function verifyEmail(token) {
  const userId = links.idFromToken(token);
  const user = userId && (await db.one('select * from users where id = $1', [userId]));
  if (!user || !user.verify_nonce || !links.matches('verify', token, user.verify_nonce)) {
    // Already verified (the link was used before) is not an error worth alarming anyone over.
    if (user?.email_verified_at && links.idFromToken(token)) return { verified: true, email: user.email };
    throw httpError(404, 'This confirmation link is not valid.');
  }
  await db.query('update users set email_verified_at = now(), verify_nonce = null where id = $1', [user.id]);
  await audit({ org: user.org_id, actor: user.id, action: 'user.email.verify', entity: 'User', entityId: user.id });
  return { verified: true, email: user.email };
}

async function resendEmailCheck(userId) {
  const user = await db.one('select * from users where id = $1', [userId]);
  if (user.email_verified_at) return { alreadyVerified: true, emailSent: false };
  const nonce = crypto.randomBytes(16).toString('hex');
  await db.query('update users set verify_nonce = $2 where id = $1', [user.id, nonce]);
  return { alreadyVerified: false, emailSent: await emails.sendEmailCheck(user, nonce) };
}

module.exports = {
  requestPasswordReset, describeReset, resetPassword, verifyEmail, resendEmailCheck, TERMS_VERSION,
  signupOrganization, inviteUser, resendInvite, importUsers, describeInvite, acceptInvite, login, publicUser, orgName, ROLES,
};
