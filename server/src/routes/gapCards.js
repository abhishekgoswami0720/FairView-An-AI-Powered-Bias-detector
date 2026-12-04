const express = require('express');
const db = require('../db');
const rows = require('../db/rows');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditBy } = require('../utils/audit');
const httpError = require('../utils/httpError');
const v = require('../utils/validate');
const views = require('../services/views');
const analysis = require('../services/analysis');

const router = express.Router();
router.use(requireAuth, requireRole('hr'));

// GET /api/gap-cards?status=open  (HR)
router.get('/', async (req, res) => {
  const status = req.query.status ? v.oneOf(req.query.status, ['open', 'reviewed'], 'Status') : null;
  // Open cards first; then the most unusual first: by |z|, then by the Isolation Forest pattern score.
  const cards = await db.query(
    `${rows.GAP_CARD_WITH_NAMES}
     where g.org_id = $1 and ($2::text is null or g.status = $2)
     order by g.status = 'open' desc,
              abs(coalesce((g.latest ->> 'z')::numeric, 0)) desc,
              coalesce((g.latest ->> 'patternScore')::numeric, 0) desc,
              g.created_at desc
     limit 200`,
    [req.user.org, status]
  );
  res.json(cards.map(rows.gapCard));
});

// GET /api/gap-cards/:id  (HR) -> the card and every rating behind it.
router.get('/:id', async (req, res) => {
  const detail = await views.gapCardDetail(req.user, v.id(req.params.id));
  if (!detail) throw httpError(404, 'Gap Card not found.');
  res.json(detail);
});

// POST /api/gap-cards/:id/review  (HR) { outcome, note }
// HR records what they did. The card's numbers stay as they were.
router.post('/:id/review', async (req, res) => {
  const b = req.body || {};
  const id = v.id(req.params.id);
  const outcome = v.oneOf(b.outcome, ['no_issue', 'discussed_with_manager', 'escalated'], 'Outcome');
  const note = v.text(b.note, 'Note', { max: 2000 }) || null;
  const card = await db.one('select id, status from gap_cards where id = $1 and org_id = $2', [id, req.user.org]);
  if (!card) throw httpError(404, 'Gap Card not found.');
  if (card.status !== 'open') throw httpError(409, 'This card has already been reviewed.');
  const updated = await db.one(
    `update gap_cards set status = 'reviewed', review_by = $2, review_at = now(), review_outcome = $3, review_note = $4
     where id = $1 and status = 'open' returning id`,
    [id, req.user.id, outcome, note]
  );
  if (!updated) throw httpError(409, 'This card has already been reviewed.');
  await auditBy(req, { action: 'gapcard.review', entity: 'GapCard', entityId: id, detail: outcome });
  res.json(rows.gapCard(await db.one(`${rows.GAP_CARD_WITH_NAMES} where g.id = $1`, [id])));
});

// POST /api/gap-cards/analyse  (HR) -> run the gap analysis now.
router.post('/analyse', async (req, res) => {
  const result = await analysis.runAnalysis(req.user.org);
  await auditBy(req, { action: 'analysis.run', entity: 'Organization', entityId: req.user.org, detail: result.status });
  res.json(result);
});

module.exports = router;
