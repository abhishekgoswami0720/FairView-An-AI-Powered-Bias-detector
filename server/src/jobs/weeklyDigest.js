// The weekly client digest run (D-88). Vercel Schedules calls it every Monday morning through
// api/jobs/weekly-digest.mjs, a private function with no public URL. Locally, or with any other
// scheduler, run it with:  npm run digest
const { handleSchedule } = require('@vercel/schedules');
const db = require('../db');
const { migrate } = require('../db/migrate');
const { databaseUrl, databaseSsl } = require('../config/env');
const digests = require('../services/digests');

let ready = null;
function connectOnce() {
  if (!ready) {
    ready = (async () => {
      db.connect(databaseUrl, { ...databaseSsl, max: 2 });
      await migrate({ log: () => {} });
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

async function run() {
  await connectOnce();
  return digests.sendDueDigests();
}

// A run may be delivered more than once; sendDueDigests never sends the same work twice.
const handler = handleSchedule(async (metadata) => {
  const result = await run();
  console.log(`Weekly digest ${metadata.executionId}: ${result.created} new, ${result.sent} sent, ${result.pending} still to send.`);
});

module.exports = { run, handler };

if (require.main === module) {
  run()
    .then((r) => console.log(`Weekly digest: ${r.created} new, ${r.sent} sent, ${r.pending} still to send.`))
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    })
    .finally(() => db.close());
}
