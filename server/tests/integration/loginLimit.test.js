// The login limit counts failed attempts only: switching accounts many times is fine,
// guessing passwords is not. (Other test files switch limits off; this one turns them on.)
process.env.RATE_LIMIT = 'on';
const db = require('../helpers/db');
let fx;
let c;

beforeAll(async () => {
  fx = require('../helpers/fixtures');
  await db.connect();
  c = await fx.makeCompany();
});
afterAll(() => db.disconnect());

const login = (email, password) => fx.api.public.post('/api/auth/login').send({ email, password });

test('25 good logins in a row are never blocked', async () => {
  for (let i = 0; i < 25; i++) {
    const res = await login(c.rahul.email, fx.PASSWORD);
    expect(res.status).toBe(200);
  }
});

test('the 21st wrong password in 15 minutes is blocked, and so is a good one after it', async () => {
  for (let i = 0; i < 20; i++) expect((await login(c.priya.email, 'wrong-password')).status).toBe(401);
  const blocked = await login(c.priya.email, 'wrong-password');
  expect(blocked.status).toBe(429);
  expect(blocked.body.error).toMatch(/Too many failed login attempts/);
  expect((await login(c.rahul.email, fx.PASSWORD)).status).toBe(429);
});
