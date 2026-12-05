// D-86: consent at sign-up, email verification, forgot password, and old sessions ending
// after a reset.
const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../../src/app');
const db = require('../helpers/db');
const { makeCompany, makeUser, api, lastEmailTo, tokenFrom, PASSWORD } = require('../helpers/fixtures');

let c;
beforeAll(async () => {
  await db.connect();
  c = await makeCompany('Basics');
});
afterAll(db.disconnect);

const signup = (body) => request(app).post('/api/orgs').send(body);
const login = (email, password = PASSWORD) => request(app).post('/api/auth/login').send({ email, password });
const bearer = (token) => ({ Authorization: `Bearer ${token}` });

describe('Sign-up needs consent and a confirmed email', () => {
  test('no company without accepting the terms', async () => {
    const res = await signup({ orgName: 'NoTerms', name: 'N', email: 'n@noterms.test', password: 'long-password' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Terms/);
    expect(await db.sqlOne(`select 1 from organizations where name = 'NoTerms'`)).toBeNull();
  });

  test('the new HR admin is unverified until the emailed link is used, and cannot add people or projects before that', async () => {
    const res = await signup({ orgName: 'Verify Co', name: 'Vera', email: 'vera@verify.test', password: 'long-password', acceptTerms: true });
    expect(res.status).toBe(201);
    expect(res.body.user.emailVerified).toBe(false);
    expect(res.body.emailSent).toBe(true);
    const row = await db.sqlOne(`select terms_version, terms_accepted_at from users where email = 'vera@verify.test'`);
    expect(row.terms_version).toBeTruthy();
    expect(row.terms_accepted_at).toBeTruthy();

    const h = bearer(res.body.token);
    expect((await request(app).post('/api/users').set(h).send({ name: 'M', email: 'm@verify.test', role: 'manager' })).status).toBe(403);
    expect((await request(app).post('/api/projects').set(h).send({ name: 'P', managerId: res.body.user.id, client: { name: 'C', email: 'c@client.example' } })).status).toBe(403);

    const token = tokenFrom(lastEmailTo('vera@verify.test'), 'verify');
    expect(token).toBeTruthy();
    const ok = await request(app).post('/api/auth/verify').send({ token });
    expect(ok.status).toBe(200);
    expect((await request(app).get('/api/auth/me').set(h)).body.emailVerified).toBe(true);
    expect((await request(app).post('/api/users').set(h).send({ name: 'M', email: 'm@verify.test', role: 'manager' })).status).toBe(201);
    // Using the link again is harmless.
    expect((await request(app).post('/api/auth/verify').send({ token })).status).toBe(200);
  });

  test('a new confirmation email can be sent, and it replaces the old link', async () => {
    const res = await signup({ orgName: 'Resend Co', name: 'Rex', email: 'rex@resend.test', password: 'long-password', acceptTerms: true });
    const first = tokenFrom(lastEmailTo('rex@resend.test'), 'verify');
    const again = await request(app).post('/api/auth/verify/resend').set(bearer(res.body.token));
    expect(again.body).toMatchObject({ alreadyVerified: false, emailSent: true });
    const second = tokenFrom(lastEmailTo('rex@resend.test'), 'verify');
    expect(second).not.toBe(first);
    expect((await request(app).post('/api/auth/verify').send({ token: first })).status).toBe(404);
    expect((await request(app).post('/api/auth/verify').send({ token: second })).status).toBe(200);
  });

  test('people HR adds, and existing accounts, count as verified', async () => {
    expect((await api.get(c.hr, '/api/auth/me')).body.emailVerified).toBe(true);
    expect((await api.get(c.priya, '/api/auth/me')).body.emailVerified).toBe(true);
  });
});

describe('Forgot password', () => {
  test('the same answer whether or not the email has an account, and an email only for a real one', async () => {
    const known = await request(app).post('/api/auth/forgot').send({ email: c.aman.email });
    const unknown = await request(app).post('/api/auth/forgot').send({ email: 'nobody@nowhere.test' });
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.body).toEqual(unknown.body);
    expect(tokenFrom(lastEmailTo(c.aman.email), 'reset')).toBeTruthy();
    expect(lastEmailTo('nobody@nowhere.test')).toBeUndefined();
  });

  test('the link sets a new password once, and every older login stops working', async () => {
    const oldToken = jwt.sign({ sub: String(c.dev._id), iat: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET, { expiresIn: '1h' });
    expect((await request(app).get('/api/tasks').set(bearer(oldToken))).status).toBe(200);

    await request(app).post('/api/auth/forgot').send({ email: c.dev.email }).expect(200);
    const token = tokenFrom(lastEmailTo(c.dev.email), 'reset');
    expect((await request(app).get(`/api/auth/reset/${token}`)).body.email).toBe(c.dev.email);
    expect((await request(app).post('/api/auth/reset').send({ token, password: 'short' })).status).toBe(400);
    const done = await request(app).post('/api/auth/reset').send({ token, password: 'a-brand-new-password' });
    expect(done.status).toBe(200);
    expect(done.body.token).toBeTruthy();

    expect((await login(c.dev.email)).status).toBe(401);
    expect((await login(c.dev.email, 'a-brand-new-password')).status).toBe(200);
    expect((await request(app).get('/api/tasks').set(bearer(oldToken))).status).toBe(401);
    expect((await request(app).get('/api/tasks').set(bearer(done.body.token))).status).toBe(200);
    // Once only.
    expect((await request(app).post('/api/auth/reset').send({ token, password: 'yet-another-password' })).status).toBe(404);
  });

  test('a new request kills the older link, and an expired link is refused', async () => {
    const u = await makeUser(c.org, 'employee', 'Expiry');
    await request(app).post('/api/auth/forgot').send({ email: u.email }).expect(200);
    const first = tokenFrom(lastEmailTo(u.email), 'reset');
    await request(app).post('/api/auth/forgot').send({ email: u.email }).expect(200);
    const second = tokenFrom(lastEmailTo(u.email), 'reset');
    expect((await request(app).post('/api/auth/reset').send({ token: first, password: 'long-password-1' })).status).toBe(404);
    await db.sql(`update users set reset_expires_at = now() - interval '1 minute' where id = $1`, [u._id]);
    expect((await request(app).post('/api/auth/reset').send({ token: second, password: 'long-password-1' })).status).toBe(410);
  });

  test('no reset email for a deactivated account or someone still invited', async () => {
    const gone = await makeUser(c.org, 'employee', 'Gone');
    await db.sql('update users set active = false where id = $1', [gone._id]);
    const invited = await makeUser(c.org, 'employee', 'Invited', { passwordHash: null });
    await request(app).post('/api/auth/forgot').send({ email: gone.email }).expect(200);
    await request(app).post('/api/auth/forgot').send({ email: invited.email }).expect(200);
    expect(lastEmailTo(gone.email)).toBeUndefined();
    expect(lastEmailTo(invited.email)).toBeUndefined();
  });
});
