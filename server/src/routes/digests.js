const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditBy } = require('../utils/audit');
const digests = require('../services/digests');

const router = express.Router();
router.use(requireAuth);

// POST /api/digests/send  (HR) -> sends this company's weekly client emails now (D-88),
// instead of waiting for Monday's run. Safe to press twice: nothing is sent twice.
router.post('/send', requireRole('hr'), async (req, res) => {
  const result = await digests.sendDueDigests({ orgId: req.user.org });
  await auditBy(req, { action: 'digest.send_now', entity: 'Organization', entityId: req.user.org, detail: `${result.created} new, ${result.sent} sent` });
  res.json(result);
});

module.exports = router;
