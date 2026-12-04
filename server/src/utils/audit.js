const db = require('../db');

// Writes one line in the permanent audit log (the database refuses any later change to it).
// Pass the transaction `t` to write it inside the same transaction as the action itself:
// then the action and its audit line are saved together, or not at all.
async function audit({ org, actor, actorLabel, action, entity, entityId, outcome = 'allowed', detail }, t) {
  await (t || db).query(
    `insert into audit_log (org_id, actor_id, actor_label, action, entity, entity_id, outcome, detail)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [org || null, actor || null, actorLabel || null, action, entity, entityId ? String(entityId) : null, outcome,
      detail ? String(detail).slice(0, 500) : null]
  );
}

// Shortcut for the usual case: the logged-in user did something.
function auditBy(req, fields, t) {
  return audit({ org: req.user.org, actor: req.user.id, ...fields }, t);
}

module.exports = audit;
module.exports.auditBy = auditBy;
