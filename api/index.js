// Entry point for hosting the API on Vercel as one serverless function. Locally the same
// Express app runs with `npm run dev` (server/src/index.js); see Decision.md D-80.
const app = require('../server/src/app');
const db = require('../server/src/db');
const { migrate } = require('../server/src/db/migrate');
const { databaseUrl, databaseSsl } = require('../server/src/config/env');

let ready = null;

// Once per function instance: open a small pool (many instances may run at once) and make
// sure the tables are up to date.
function connectOnce() {
  if (!ready) {
    ready = (async () => {
      db.connect(databaseUrl, { ...databaseSsl, max: 3 });
      await migrate();
    })().catch((err) => {
      ready = null; // try again on the next request
      throw err;
    });
  }
  return ready;
}

module.exports = async (req, res) => {
  try {
    await connectOnce();
  } catch (err) {
    console.error('Could not reach the database:', err.message);
    res.statusCode = 503;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ error: 'The database could not be reached. Please try again in a minute.' }));
    return;
  }
  return app(req, res);
};
