// The connection to PostgreSQL (Supabase in production, a local Postgres in tests and the demo).
//
//   db.query(sql, params)   -> rows
//   db.one(sql, params)     -> first row or null
//   db.tx(async (t) => ...) -> runs everything inside one transaction: all of it is saved, or none.
//                              Inside, use t.query / t.one so each step joins the same transaction.
//
// Every value goes in as a $1, $2... parameter, never pasted into the SQL text, so input from a
// request can never change what a query does (no SQL injection).
const { Pool, types } = require('pg');

// count(*) and other bigint results arrive as text by default; FairView's counts are small.
types.setTypeParser(20, (value) => Number(value));
// numeric (used for averages) as a JavaScript number.
types.setTypeParser(1700, (value) => Number(value));

let pool = null;

// SSL: Supabase requires encrypted connections. DATABASE_SSL picks how strictly to check:
//   verify   encrypted, and the server's certificate is checked against DATABASE_CA (a file path)
//   require  encrypted, certificate not checked (the default for any non-local database)
//   off      plain connection (the default for localhost)
function sslOptions(url, mode, caPath) {
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const chosen = mode || (local ? 'off' : 'require');
  if (chosen === 'off') return false;
  if (chosen === 'verify') {
    if (!caPath) throw new Error('DATABASE_SSL=verify needs DATABASE_CA, the path to the database CA certificate.');
    return { ca: require('fs').readFileSync(caPath, 'utf8'), rejectUnauthorized: true };
  }
  return { rejectUnauthorized: false };
}

function connect(url, { ssl, ca, max = 10 } = {}) {
  if (!url) throw new Error('Missing DATABASE_URL in .env (see .env.example)');
  // The URL's own sslmode would override ours, so it is removed and SSL is set explicitly.
  const clean = url.replace(/([?&])sslmode=[^&]*&?/, '$1').replace(/[?&]$/, '');
  pool = new Pool({ connectionString: clean, ssl: sslOptions(clean, ssl, ca), max, connectionTimeoutMillis: 5000 });
  pool.on('error', (err) => console.error('Database connection error:', err.message));
  return pool;
}

function current() {
  if (!pool) throw new Error('The database is not connected yet.');
  return pool;
}

async function query(sql, params = [], client = null) {
  const result = await (client || current()).query(sql, params);
  return result.rows;
}

async function one(sql, params = [], client = null) {
  return (await query(sql, params, client))[0] || null;
}

// Runs fn inside a transaction. fn gets `t` with the same query/one functions.
async function tx(fn) {
  const client = await current().connect();
  const t = {
    query: (sql, params) => query(sql, params, client),
    one: (sql, params) => one(sql, params, client),
  };
  try {
    await client.query('begin');
    const result = await fn(t);
    await client.query('commit');
    return result;
  } catch (err) {
    await client.query('rollback').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function close() {
  if (pool) await pool.end();
  pool = null;
}

module.exports = { connect, query, one, tx, close, current };
