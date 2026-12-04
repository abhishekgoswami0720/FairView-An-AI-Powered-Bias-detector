// Each test file gets its own empty database, with every migration applied, inside the
// shared test PostgreSQL. Tests can also run SQL directly with sql() to check what was saved.
const crypto = require('crypto');
const { Client } = require('pg');
const db = require('../../src/db');
const { migrate } = require('../../src/db/migrate');

let name;

async function admin(sqlText) {
  const client = new Client({ connectionString: process.env.PG_TEST_ADMIN_URL });
  await client.connect();
  try {
    await client.query(sqlText);
  } finally {
    await client.end();
  }
}

async function connect() {
  name = `fv_test_${crypto.randomBytes(4).toString('hex')}`;
  await admin(`create database ${name}`);
  db.connect(process.env.PG_TEST_ADMIN_URL.replace(/\/[^/]+$/, `/${name}`), { ssl: 'off', max: 5 });
  await migrate({ log: () => {} });
}

async function disconnect() {
  await db.close();
  await admin(`drop database if exists ${name} with (force)`);
}

const sql = (text, params) => db.query(text, params);
const sqlOne = (text, params) => db.one(text, params);

module.exports = { connect, disconnect, sql, sqlOne };
