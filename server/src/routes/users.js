const express = require('express');
const db = require('../db');
const { requireAuth, requireRole, requireVerified } = require('../middleware/auth');
const accounts = require('../services/accounts');

const { ROLES } = accounts;
const { auditBy } = require('../utils/audit');
const httpError = require('../utils/httpError');
const sameId = require('../utils/sameId');
const v = require('../utils/validate');

const router = express.Router();
router.use(requireAuth);

// POST /api/users  (HR) { name, email, role }  -> sends an invite email.
// There is no public "join a company" sign-up: only HR adds people, and HR gives the role.
router.post('/', requireRole('hr'), requireVerified, async (req, res) => {
  const b = req.body || {};
  const { user, emailSent } = await accounts.inviteUser(req, {
    name: v.text(b.name, 'Name', { required: true, max: 120 }),
    email: v.email(b.email),
    role: v.oneOf(b.role, ROLES, 'Role'),
  });
  res.status(201).json({ user, emailSent });
});

// POST /api/users/import  (HR) text/csv body or { csv }  -> invites everyone in the file.
router.post('/import', requireRole('hr'), requireVerified, express.text({ type: ['text/csv', 'text/plain'], limit: '1mb' }), async (req, res) => {
  const csv = typeof req.body === 'string' ? req.body : req.body?.csv;
  if (typeof csv !== 'string' || !csv.trim()) throw httpError(400, 'Send the CSV file contents.');
  res.status(201).json(await accounts.importUsers(req, csv));
});

// POST /api/users/:id/resend-invite  (HR)
router.post('/:id/resend-invite', requireRole('hr'), requireVerified, async (req, res) => {
  res.json(await accounts.resendInvite(req, v.id(req.params.id)));
});

// GET /api/users?role=employee  -> people in my company.
// HR also sees emails, status and whether the invite was accepted; others see names and roles only.
router.get('/', async (req, res) => {
  const role = req.query.role ? v.oneOf(req.query.role, ROLES, 'Role') : null;
  const isHr = req.user.role === 'hr';
  const users = await db.query(
    `select id, name, email, role, active, created_at, password_hash is not null as joined, erased_at is not null as erased from users
     where org_id = $1 and ($2::text is null or role = $2) and ($3 or active)
     order by name`,
    [req.user.org, role, isHr]
  );
  res.json(
    users.map((u) =>
      isHr
        ? { id: u.id, name: u.name, email: u.email, role: u.role, active: u.active, joined: u.joined, erased: u.erased, createdAt: u.created_at }
        : { id: u.id, name: u.name, role: u.role }
    )
  );
});

// PATCH /api/users/:id  (HR) { active?, role? }
// People are deactivated, never deleted, so their past ratings keep a name.
router.patch('/:id', requireRole('hr'), async (req, res) => {
  const id = v.id(req.params.id);
  const b = req.body || {};
  const user = await db.one('select * from users where id = $1 and org_id = $2', [id, req.user.org]);
  if (!user) throw httpError(404, 'Person not found.');
  const changes = [];
  let { active, role } = user;
  if (b.active !== undefined) {
    if (typeof b.active !== 'boolean') throw httpError(400, 'active must be true or false.');
    if (sameId(user.id, req.user.id) && b.active === false) throw httpError(409, 'You cannot deactivate your own account.');
    if (user.active !== b.active) changes.push(b.active ? 'reactivated' : 'deactivated');
    active = b.active;
  }
  if (b.role !== undefined) {
    role = v.oneOf(b.role, ROLES, 'Role');
    if (sameId(user.id, req.user.id) && role !== 'hr') throw httpError(409, 'You cannot remove your own HR role.');
    if (user.role !== role) changes.push(`role ${user.role} -> ${role}`);
  }
  const updated = await db.one('update users set active = $2, role = $3 where id = $1 returning *', [user.id, active, role]);
  if (changes.length) await auditBy(req, { action: 'user.update', entity: 'User', entityId: user.id, detail: changes.join(', ') });
  res.json({ id: updated.id, name: updated.name, email: updated.email, role: updated.role, active: updated.active });
});

module.exports = router;
