// Gap analysis: collects every piece of work that has BOTH ratings, sends the pairs to
// the Python ML service, and turns its answer into Gap Cards for HR.
const db = require('../db');
const audit = require('../utils/audit');
const { mlUrl, mlApiKey, autoAnalysis, analysis: settings } = require('../config/env');

const ML_TIMEOUT_MS = 20000;
const DEBOUNCE_MS = 3000;

// One row per piece of work rated by both the manager and the client.
// Work the client never rated is left out: a missing rating never counts against anyone.
async function collectPairs(orgId) {
  const list = await db.query(
    `select c.task_id, c.manager_id, c.employee_id, m.score as manager_score, c.score as client_score, c.created_at
     from client_ratings c
     join manager_ratings m on m.task_id = c.task_id
     where c.org_id = $1`,
    [orgId]
  );
  return list.map((r) => ({
    taskId: r.task_id,
    managerId: r.manager_id,
    employeeId: r.employee_id,
    managerScore: r.manager_score,
    clientScore: r.client_score,
    ratedAt: r.created_at,
  }));
}

async function callMlService(pairs) {
  const res = await fetch(`${mlUrl}/analyze`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': mlApiKey },
    body: JSON.stringify({
      pairs: pairs.map(({ managerId, employeeId, managerScore, clientScore }) => ({ managerId, employeeId, managerScore, clientScore })),
      settings: { minPair: settings.minPair, minRest: settings.minRest, threshold: settings.threshold },
    }),
    signal: AbortSignal.timeout(ML_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`ML service answered ${res.status}`);
  const body = await res.json();
  if (!Array.isArray(body.pairs)) throw new Error('ML service sent an unexpected answer');
  return body.pairs;
}

const STAT_KEYS = ['n', 'managerAvg', 'clientAvg', 'meanGap', 'restN', 'restMeanGap', 'z', 'direction', 'patternScore'];
const statsOf = (r) => Object.fromEntries(STAT_KEYS.filter((k) => r[k] != null).map((k) => [k, r[k]]));

// Creates a card for each newly flagged pair and refreshes the numbers on open cards.
// A pair that HR has already reviewed is flagged again only after enough NEW ratings
// (settings.reflagAfter), so the same card doesn't come straight back.
async function applyResults(orgId, results) {
  let created = 0;
  for (const r of results) {
    if (!r.eligible) continue;
    const pair = [orgId, r.managerId, r.employeeId];
    const open = await db.one(
      `select id from gap_cards where org_id = $1 and manager_id = $2 and employee_id = $3 and status = 'open'`,
      pair
    );
    if (open) {
      await db.query('update gap_cards set latest = $2, latest_at = now() where id = $1', [open.id, statsOf(r)]);
      continue;
    }
    if (!r.flagged) continue;
    const last = await db.one(
      `select snapshot from gap_cards where org_id = $1 and manager_id = $2 and employee_id = $3
       order by created_at desc limit 1`,
      pair
    );
    if (last && r.n < last.snapshot.n + settings.reflagAfter) continue;
    // "on conflict do nothing": if another run created the same open card a moment ago, skip it.
    const card = await db.one(
      `insert into gap_cards (org_id, manager_id, employee_id, snapshot, latest, latest_at)
       values ($1, $2, $3, $4, $4, now())
       on conflict (org_id, manager_id, employee_id) where status = 'open' do nothing
       returning id`,
      [...pair, statsOf(r)]
    );
    if (!card) continue;
    created += 1;
    await audit({ org: orgId, actorLabel: 'FairView analysis', action: 'gapcard.create', entity: 'GapCard', entityId: card.id, detail: `z = ${r.z?.toFixed(2)} over ${r.n} pieces of work` });
  }
  return created;
}

async function runAnalysis(orgId) {
  const save = ({ lastStatus, lastError = null, pairsAnalysed = null }) =>
    db.query(
      `update organizations set analysis_last_run_at = now(), analysis_last_status = $2,
         analysis_last_error = $3, analysis_pairs_analysed = $4 where id = $1`,
      [orgId, lastStatus, lastError ? String(lastError).slice(0, 500) : null, pairsAnalysed]
    );
  if (!mlUrl) {
    await save({ lastStatus: 'disabled' });
    return { status: 'disabled' };
  }
  try {
    const pairs = await collectPairs(orgId);
    const results = await callMlService(pairs);
    const cardsCreated = await applyResults(orgId, results);
    await save({ lastStatus: 'ok', pairsAnalysed: pairs.length });
    return { status: 'ok', pairsAnalysed: pairs.length, cardsCreated };
  } catch (err) {
    const message = err.name === 'TimeoutError' ? 'The ML service did not answer in time.' : err.message;
    await save({ lastStatus: 'failed', lastError: message });
    console.error('Gap analysis failed:', message);
    return { status: 'failed', error: message };
  }
}

// After a client rating, run the analysis for that company a few seconds later.
// Several ratings in a row lead to a single run.
const timers = new Map();
function schedule(orgId) {
  if (!autoAnalysis || !mlUrl) return;
  const key = String(orgId);
  clearTimeout(timers.get(key));
  const timer = setTimeout(() => {
    timers.delete(key);
    runAnalysis(orgId).catch((err) => console.error('Gap analysis crashed:', err.message));
  }, DEBOUNCE_MS);
  timer.unref(); // never keeps the process alive on its own
  timers.set(key, timer);
}

module.exports = { collectPairs, runAnalysis, applyResults, schedule };
