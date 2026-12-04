// Starts a throw-away PostgreSQL on this computer, for the tests and `npm run demo`.
// It is a real PostgreSQL 17 (the same major version Supabase runs), shipped as an npm
// package, so nothing needs installing and no account is needed. Its data lives in a
// temporary folder that is deleted when it stops.
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const crypto = require('crypto');

// Asks the operating system for a free port.
function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function startLocalPostgres({ database = 'fairview' } = {}) {
  const { default: EmbeddedPostgres } = await import('embedded-postgres');
  const port = await freePort();
  const password = crypto.randomBytes(12).toString('hex');
  const databaseDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fairview-pg-'));
  fs.rmSync(databaseDir, { recursive: true, force: true }); // initdb wants to create it itself
  const pg = new EmbeddedPostgres({
    databaseDir,
    user: 'postgres',
    password,
    port,
    persistent: false,
    // PostgreSQL refuses to run as root (some containers and CI machines); then it gets its own user.
    createPostgresUser: typeof process.getuid === 'function' && process.getuid() === 0,
    onLog: () => {},
    onError: () => {},
  });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase(database);
  return {
    url: `postgres://postgres:${password}@127.0.0.1:${port}/${database}`,
    stop: async () => {
      await pg.stop();
      fs.rmSync(databaseDir, { recursive: true, force: true });
    },
  };
}

module.exports = { startLocalPostgres };
