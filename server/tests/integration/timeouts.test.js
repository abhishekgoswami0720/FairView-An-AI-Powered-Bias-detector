// A query that gets no answer must fail with a clear message, not leave the request hanging.
const db = require('../../src/db');
const errorHandler = require('../../src/middleware/errorHandler');

afterAll(() => db.close());

function reply(err) {
  const out = {};
  const res = { status(c) { out.status = c; return this; }, json(b) { out.body = b; return this; } };
  const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
  errorHandler(err, {}, res, () => {});
  spy.mockRestore();
  return out;
}

test('a query slower than queryTimeout fails instead of waiting', async () => {
  db.connect(process.env.PG_TEST_ADMIN_URL, { ssl: 'off', max: 2, queryTimeout: 300 });
  const started = Date.now();
  const err = await db.query('select pg_sleep(3)').catch((e) => e);
  expect(err).toBeInstanceOf(Error);
  expect(err.message).toBe('Query read timeout');
  expect(Date.now() - started).toBeLessThan(2500);
  expect(reply(err)).toEqual({ status: 503, body: { error: 'The database did not answer in time. Please try again.' } });
  // The pool still works afterwards.
  expect(await db.one('select 1 as ok')).toEqual({ ok: 1 });
});

test('other server errors still answer 500', () => {
  expect(reply(new Error('boom')).status).toBe(500);
});
