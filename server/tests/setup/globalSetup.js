// Starts one throw-away PostgreSQL for the whole test run (see src/db/local.js).
// Each test file then makes its own empty database in it (helpers/db.js).
const { startLocalPostgres } = require('../../src/db/local');

module.exports = async () => {
  const local = await startLocalPostgres({ database: 'postgres_admin' });
  globalThis.__FAIRVIEW_PG__ = local;
  process.env.PG_TEST_ADMIN_URL = local.url;
};
