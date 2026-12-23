// npm run demo
// Runs FairView with a temporary PostgreSQL on this computer: no Supabase account, no
// connection string, no setup. The demo company is created on every start, and everything is
// thrown away when you stop it (Ctrl+C).
//
// Use it for demos. For real data, set DATABASE_URL (Supabase) and use "npm run dev".
const crypto = require('crypto');
require('dotenv').config({ quiet: true });

async function main() {
  console.log('Starting a temporary PostgreSQL database...');
  const { startLocalPostgres } = require('../db/local');
  const local = await startLocalPostgres();

  // Settings for the demo. These win over .env, so your real database is never touched.
  process.env.DATABASE_URL = local.url;
  process.env.DATABASE_SSL = 'off';
  process.env.JWT_SECRET ||= crypto.randomBytes(32).toString('hex');
  process.env.DEV_OUTBOX ??= 'true';
  process.env.SMTP_URL = ''; // never send real email: it goes to the dev outbox (/dev/outbox)

  // Loaded only now, so they read the settings above.
  const db = require('../db');
  const { migrate } = require('../db/migrate');
  const { seedDemo } = require('./seed');
  const app = require('../app');
  const { port, mlUrl } = require('../config/env');

  db.connect(local.url, { ssl: 'off' });
  await migrate({ log: () => {} });
  await seedDemo();
  const server = app.listen(port, () => {
    console.log(`\nFairView demo API running on http://localhost:${port}`);
    console.log('Now start the web app (cd client, npm run dev) and open http://localhost:5173');
    if (!mlUrl) console.log('Tip: start the ML service and set ML_URL in .env to see Gap Cards.');
    console.log('Press Ctrl+C to stop. All demo data is deleted when you stop.');
  });

  const stop = async () => {
    server.close();
    await db.close();
    await local.stop();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main().catch((err) => {
  console.error('Could not start the demo:', err.message);
  process.exit(1);
});
