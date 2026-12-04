const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const limits = require('../middleware/rateLimits');
const accounts = require('../services/accounts');
const httpError = require('../utils/httpError');

const router = express.Router();

// POST /api/auth/login  { email, password }
// Same message for "no such user" and "wrong password", so nobody can find out which emails exist.
router.post('/login', limits.login, async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    throw httpError(400, 'Email and password are required.');
  }
  res.json(await accounts.login(email.trim().toLowerCase(), password));
});

// GET /api/auth/me  -> who am I?
router.get('/me', requireAuth, async (req, res) => {
  const user = await db.one('select * from users where id = $1', [req.user.id]);
  res.json(accounts.publicUser(user, await accounts.orgName(user.org_id)));
});

module.exports = router;
