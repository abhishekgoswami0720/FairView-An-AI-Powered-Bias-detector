const express = require('express');
const db = require('../db');
const rows = require('../db/rows');
const { requireAuth, requireRole } = require('../middleware/auth');
const views = require('../services/views');
const v = require('../utils/validate');

const router = express.Router();
router.use(requireAuth);

// GET /api/insights/record  (employee) -> my delivered work and what clients said.
router.get('/record', requireRole('employee'), async (req, res) => {
  res.json(await views.employeeRecord(req.user));
});

// GET /api/insights/team  (manager) -> my ratings vs clients' ratings, person by person.
router.get('/team', requireRole('manager'), async (req, res) => {
  res.json(await views.teamView(req.user));
});

// GET /api/insights/overview  (HR) -> the company at a glance.
router.get('/overview', requireRole('hr'), async (req, res) => {
  res.json(await views.overview(req.user));
});

// GET /api/insights/audit?entity=ClientRating&outcome=blocked&before=<date>  (HR)
router.get('/audit', requireRole('hr'), async (req, res) => {
  const entity = req.query.entity ? v.text(req.query.entity, 'entity', { max: 50 }) : null;
  const outcome = req.query.outcome ? v.oneOf(req.query.outcome, ['allowed', 'blocked'], 'outcome') : null;
  let before = null;
  if (req.query.before) {
    const date = new Date(String(req.query.before));
    if (!Number.isNaN(date.getTime())) before = date;
  }
  const entries = await db.query(
    `select a.*, u.name as actor_name, u.role as actor_role
     from audit_log a left join users u on u.id = a.actor_id
     where a.org_id = $1 and ($2::text is null or a.entity = $2) and ($3::text is null or a.outcome = $3)
       and ($4::timestamptz is null or a.created_at < $4)
     order by a.created_at desc limit 100`,
    [req.user.org, entity, outcome, before]
  );
  res.json(entries.map(rows.auditEntry));
});

module.exports = router;
