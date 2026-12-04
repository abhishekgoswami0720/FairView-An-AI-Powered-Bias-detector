// Starts the real server: connect to the database, bring its tables up to date, then listen.
const { required, port, isProduction, smtpUrl, mlUrl, databaseUrl, databaseSsl } = require('./config/env');
const db = require('./db');
const { migrate } = require('./db/migrate');
const app = require('./app');

async function start() {
  required('JWT_SECRET'); // fail fast if the secret is missing
  db.connect(databaseUrl, databaseSsl);
  await db.query('select 1'); // fail fast with a clear message if the database can't be reached
  await migrate();
  console.log('Connected to PostgreSQL');
  if (!smtpUrl) console.warn(isProduction ? 'WARNING: SMTP_URL is not set, so no email will reach clients.' : 'No SMTP_URL: emails are printed here instead of being sent.');
  if (!mlUrl) console.warn('No ML_URL: the gap analysis is switched off.');
  app.listen(port, () => console.log(`FairView API running on http://localhost:${port}`));
}

start().catch((err) => {
  console.error('Could not start the server:', err.message);
  process.exit(1);
});
