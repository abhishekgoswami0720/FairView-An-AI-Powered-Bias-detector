// Applies the SQL files in server/db/migrations, in name order, each exactly once.
// Run with `npm run migrate` (uses DATABASE_URL). Tests and the demo call migrate() themselves.
const fs = require('fs');
const path = require('path');
const db = require('./index');

const DIR = path.join(__dirname, '..', '..', 'db', 'migrations');

async function migrate({ log = console.log } = {}) {
  await db.query(`
    create table if not exists schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    );
    alter table schema_migrations enable row level security;
  `);
  const done = new Set((await db.query('select name from schema_migrations')).map((r) => r.name));
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = fs.readFileSync(path.join(DIR, file), 'utf8');
    await db.tx(async (t) => {
      await t.query(sql);
      await t.query('insert into schema_migrations (name) values ($1)', [file]);
    });
    log(`Applied ${file}`);
  }
}

module.exports = { migrate, DIR };

if (require.main === module) {
  const env = require('../config/env');
  db.connect(env.databaseUrl, { ...env.databaseSsl, queryTimeout: 120000 });
  migrate()
    .then(() => console.log('Database is up to date.'))
    .catch((err) => {
      console.error('Migration failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => db.close());
}
