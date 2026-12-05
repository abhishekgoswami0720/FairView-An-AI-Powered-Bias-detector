// The weekly client digest run (D-88), from the command line:  npm run digest
// Online, Vercel Cron Jobs call GET /api/jobs/weekly-digest instead (routes/jobs.js).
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

module.exports = { run };

if (require.main === module) {
  run()
    .then((r) => console.log(`Weekly digest: ${r.created} new, ${r.sent} sent, ${r.pending} still to send.`))
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    })
    .finally(() => db.close());
}
