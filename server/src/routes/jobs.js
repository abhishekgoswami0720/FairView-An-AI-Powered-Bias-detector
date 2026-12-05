const crypto = require('crypto');
const express = require('express');
const { cronSecret } = require('../config/env');
const digests = require('../services/digests');

// Jobs started by Vercel Cron Jobs (vercel.json "crons"), not by people.
// Vercel sends "Authorization: Bearer <CRON_SECRET>"; without CRON_SECRET set, these routes don't exist.
const router = express.Router();

function fromCron(req) {
  if (!cronSecret) return false;
  const given = Buffer.from(String(req.get('authorization') || ''));
  const expected = Buffer.from(`Bearer ${cronSecret}`);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

// GET /api/jobs/weekly-digest  -> every company's weekly client emails (D-88). Mondays 9 am India time.
// Safe if Vercel calls it twice: sendDueDigests never sends the same work twice.
router.get('/weekly-digest', async (req, res) => {
  if (!fromCron(req)) return res.status(404).json({ error: 'Not found.' });
  const result = await digests.sendDueDigests();
  console.log(`Weekly digest: ${result.created} new, ${result.sent} sent, ${result.pending} still to send.`);
  res.json(result);
});

module.exports = router;
