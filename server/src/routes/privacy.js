const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const erasure = require('../services/erasure');
const v = require('../utils/validate');

// Data requests (D-86). HR only: the company decides what happens to its people's data.
const router = express.Router();
router.use(requireAuth, requireRole('hr'));

// POST /api/privacy/erase-person  { userId }  -> name and email removed; ratings stay, nameless.
router.post('/erase-person', async (req, res) => {
  res.json(await erasure.erasePerson(req, v.id(req.body?.userId, 'person')));
});

// POST /api/privacy/client/preview  { email }  -> what an erasure would touch.
router.post('/client/preview', async (req, res) => {
  res.json(await erasure.previewClient(req.user.org, v.email(req.body?.email)));
});

// POST /api/privacy/erase-client  { email }
router.post('/erase-client', async (req, res) => {
  res.json(await erasure.eraseClient(req, v.email(req.body?.email)));
});

module.exports = router;
