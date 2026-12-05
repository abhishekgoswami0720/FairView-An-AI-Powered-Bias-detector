const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const limits = require('../middleware/rateLimits');
const accounts = require('../services/accounts');
const httpError = require('../utils/httpError');
const v = require('../utils/validate');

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

// ---- Forgot password (D-86) ----

// POST /api/auth/forgot  { email }  -> always the same answer, whether the account exists or not.
router.post('/forgot', limits.accountEmails, async (req, res) => {
  res.json(await accounts.requestPasswordReset(v.email(req.body?.email)));
});

// GET /api/auth/reset/:token  -> which account the link is for (so the page can show it).
router.get('/reset/:token', limits.publicLinks, async (req, res) => {
  res.json(await accounts.describeReset(req.params.token));
});

// POST /api/auth/reset  { token, password }  -> new password, logged in, other sessions ended.
router.post('/reset', limits.publicLinks, async (req, res) => {
  res.json(await accounts.resetPassword(req.body?.token, v.password(req.body?.password)));
});

// ---- Email verification (D-86) ----

// POST /api/auth/verify  { token }
router.post('/verify', limits.publicLinks, async (req, res) => {
  res.json(await accounts.verifyEmail(req.body?.token));
});

// POST /api/auth/verify/resend  (logged in)
router.post('/verify/resend', requireAuth, limits.accountEmails, async (req, res) => {
  res.json(await accounts.resendEmailCheck(req.user.id));
});

module.exports = router;
