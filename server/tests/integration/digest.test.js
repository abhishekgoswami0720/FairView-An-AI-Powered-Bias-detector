// The weekly client digest (D-88): one email per client per week, every piece rated on one page.
const db = require('../helpers/db');
const { makeCompany, api, outbox, tokenFrom } = require('../helpers/fixtures');
const digests = require('../../src/services/digests');
const erasure = require('../../src/services/erasure');

let c;
beforeAll(async () => {
  await db.connect();
  c = await makeCompany('Digestco');
  await api.patch(c.rahul, `/api/projects/${c.project._id}/client-emails`, { clientEmails: 'weekly' }).expect(200);
});
afterAll(db.disconnect);

const emailsTo = (to) => outbox.filter((m) => m.to === to);

// Walks a piece of work to delivered on Rahul's (weekly) project.
async function deliver(title, employee = c.priya, project = c.project, manager = c.rahul) {
  const { body } = await api.post(manager, '/api/tasks', { projectId: String(project._id), employeeId: String(employee._id), title }).expect(201);
  await api.patch(employee, `/api/tasks/${body._id}/status`, { status: 'in_progress' }).expect(200);
  await api.patch(employee, `/api/tasks/${body._id}/status`, { status: 'submitted', submission: 'https://git.example/pr/9' }).expect(200);
  await api.post(manager, `/api/tasks/${body._id}/rating`, { score: 4 }).expect(201);
  const res = await api.post(manager, `/api/tasks/${body._id}/deliver`).expect(200);
  return { id: body._id, res: res.body };
}

describe('Weekly client digest', () => {
  test('a project chooses weekly emails; the change is logged and shown', async () => {
    const { body } = await api.get(c.rahul, `/api/projects/${c.project._id}`).expect(200);
    expect(body.project.clientEmails).toBe('weekly');
    const entry = await db.sqlOne(`select * from audit_log where action = 'project.client_emails' and entity_id = $1`, [c.project._id]);
    expect(entry.detail).toBe('each -> weekly');
  });

  test('another manager cannot change it, and only each or weekly are accepted', async () => {
    expect((await api.patch(c.sara, `/api/projects/${c.project._id}/client-emails`, { clientEmails: 'each' })).status).toBe(403);
    expect((await api.patch(c.rahul, `/api/projects/${c.project._id}/client-emails`, { clientEmails: 'daily' })).status).toBe(400);
  });

  test('delivering on a weekly project sends nothing yet, and the project shows what is waiting', async () => {
    const before = emailsTo(c.project.client.email).length;
    const a = await deliver('Weekly A');
    await deliver('Weekly B', c.aman);
    expect(a.res).toMatchObject({ emailSent: false, waitingForDigest: true });
    expect(emailsTo(c.project.client.email).length).toBe(before);
    const { body } = await api.get(c.rahul, `/api/projects/${c.project._id}`);
    expect(body.project.waitingForDigest).toBe(2);
    // The link has a week more to live, because it may wait a week for the email.
    const link = await db.sqlOne('select expires_at, created_at from rating_links where task_id = $1', [a.id]);
    const days = (new Date(link.expires_at) - new Date(link.created_at)) / 86400000;
    expect(Math.round(days)).toBe(21);
  });

  test('the weekly run sends ONE email listing every piece, and running it again sends nothing', async () => {
    const result = await digests.sendDueDigests({ orgId: c.org._id });
    expect(result).toEqual({ created: 1, sent: 1, pending: 0 });
    const mail = emailsTo(c.project.client.email)[0];
    expect(mail.subject).toMatch(/delivered 2 pieces of work this week/);
    // The designed version lists the same work and its button opens the same page (D-90).
    expect(mail.html).toContain('Weekly A');
    expect(mail.html).toContain('Rate all 2');
    expect(mail.html).toContain(`href="${mail.text.match(/https?:\/\/\S+\/digest\/\S+/)[0]}"`);
    expect(mail.text).toMatch(/Weekly A \(Checkout\), by DigestcoPriya/);
    expect(mail.text).toMatch(/Weekly B \(Checkout\), by DigestcoAman/);
    expect(await digests.sendDueDigests({ orgId: c.org._id })).toEqual({ created: 0, sent: 0, pending: 0 });
    const { body } = await api.get(c.rahul, `/api/projects/${c.project._id}`);
    expect(body.project.waitingForDigest).toBe(0);
  });

  test('the client rates each piece on the page; each rating is locked like any other', async () => {
    const token = tokenFrom(emailsTo(c.project.client.email)[0], 'digest');
    const page = await api.public.get(`/api/public/digest/${token}`).expect(200);
    expect(page.body.orgName).toBe('Digestco');
    expect(page.body.items.map((i) => [i.taskTitle, i.state])).toEqual([['Weekly A', 'ready'], ['Weekly B', 'ready']]);
    // Nothing on the page reveals the manager's rating.
    expect(JSON.stringify(page.body)).not.toMatch(/manager/i);

    const first = page.body.items[0];
    await api.public.post(`/api/public/rate/${first.token}`).send({ score: 2, comment: 'Late' }).expect(201);
    expect((await api.public.post(`/api/public/rate/${first.token}`).send({ score: 5 })).status).toBe(409);

    const after = await api.public.get(`/api/public/digest/${token}`).expect(200);
    expect(after.body.items[0]).toMatchObject({ state: 'rated', score: 2, token: null });
    expect(after.body.items[1].state).toBe('ready');
    const saved = await db.sqlOne(`select r.* from client_ratings r join tasks t on t.id = r.task_id where t.title = 'Weekly A'`);
    expect(saved).toMatchObject({ score: 2, client_email: c.project.client.email });
  });

  test('a forged or mistyped digest link shows nothing', async () => {
    const token = tokenFrom(emailsTo(c.project.client.email)[0], 'digest');
    expect((await api.public.get(`/api/public/digest/${token.slice(0, -2)}xx`)).status).toBe(404);
    // A rating token is not a digest token: purposes are signed separately.
    const page = await api.public.get(`/api/public/digest/${token}`);
    expect((await api.public.get(`/api/public/digest/${page.body.items[1].token}`)).status).toBe(404);
  });

  test("an 'each' project still emails at once, and its waiting work is never put in a digest", async () => {
    const before = emailsTo(c.saraProject.client.email).length;
    const { res } = await deliver('Right away', c.dev, c.saraProject, c.sara);
    expect(res.emailSent).toBe(true);
    expect(emailsTo(c.saraProject.client.email).length).toBe(before + 1);
    expect(await digests.sendDueDigests({ orgId: c.org._id })).toEqual({ created: 0, sent: 0, pending: 0 });
  });

  test('a failed email is retried by the next run', async () => {
    await deliver('Retry me');
    const mailer = require('../../src/services/mailer');
    const spy = jest.spyOn(mailer, 'sendMail').mockRejectedValueOnce(new Error('SMTP down'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(await digests.sendDueDigests({ orgId: c.org._id })).toEqual({ created: 1, sent: 0, pending: 1 });
    spy.mockRestore();
    console.error.mockRestore();
    expect(await digests.sendDueDigests({ orgId: c.org._id })).toEqual({ created: 0, sent: 1, pending: 0 });
  });

  test('two runs at the same moment send ONE email (D-89)', async () => {
    await deliver('Same moment');
    const mailer = require('../../src/services/mailer');
    let started;
    let finish;
    const sending = new Promise((r) => { started = r; });
    const spy = jest.spyOn(mailer, 'sendMail').mockImplementation(() => {
      started();
      return new Promise((r) => { finish = r; });
    });
    try {
      const first = digests.sendDueDigests({ orgId: c.org._id });
      await sending; // the first run is in the middle of its email
      expect(await digests.sendDueDigests({ orgId: c.org._id })).toEqual({ created: 0, sent: 0, pending: 0 });
      finish();
      expect(await first).toEqual({ created: 1, sent: 1, pending: 0 });
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });

  test('a digest whose run died while sending is taken over later, not lost (D-89)', async () => {
    await deliver('Run died');
    const mailer = require('../../src/services/mailer');
    const spy = jest.spyOn(mailer, 'sendMail').mockRejectedValueOnce(new Error('SMTP down'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await digests.sendDueDigests({ orgId: c.org._id });
    spy.mockRestore();
    console.error.mockRestore();
    const claim = (age) => db.sql(`update rating_digests set sending_at = now() - $2::interval where org_id = $1 and sent_at is null`, [c.org._id, age]);
    await claim('1 minute');
    expect(await digests.sendDueDigests({ orgId: c.org._id })).toEqual({ created: 0, sent: 0, pending: 0 });
    await claim('11 minutes');
    expect(await digests.sendDueDigests({ orgId: c.org._id })).toEqual({ created: 0, sent: 1, pending: 0 });
  });

  test('HR can send the weekly emails now; others cannot', async () => {
    await deliver('Send now');
    expect((await api.post(c.rahul, '/api/digests/send')).status).toBe(403);
    const res = await api.post(c.hr, '/api/digests/send').expect(200);
    expect(res.body).toEqual({ created: 1, sent: 1, pending: 0 });
    expect(await db.sqlOne(`select * from audit_log where action = 'digest.send_now'`)).toBeTruthy();
  });

  test('Vercel Cron Jobs start the weekly run with the secret; anyone else gets 404', async () => {
    await deliver('Cron run');
    expect((await api.public.get('/api/jobs/weekly-digest')).status).toBe(404);
    expect((await api.public.get('/api/jobs/weekly-digest').set('Authorization', 'Bearer wrong')).status).toBe(404);
    expect((await api.post(c.hr, '/api/jobs/weekly-digest')).status).toBe(404);
    const res = await api.public.get('/api/jobs/weekly-digest').set('Authorization', 'Bearer test-cron-secret-1234').expect(200);
    expect(res.body).toMatchObject({ created: 1, sent: 1, pending: 0 });
    const again = await api.public.get('/api/jobs/weekly-digest').set('Authorization', 'Bearer test-cron-secret-1234').expect(200);
    expect(again.body).toEqual({ created: 0, sent: 0, pending: 0 });
  });

  test("one company's run never touches another company's work", async () => {
    const other = await makeCompany('Elsewhere');
    await api.patch(other.rahul, `/api/projects/${other.project._id}/client-emails`, { clientEmails: 'weekly' }).expect(200);
    await deliver('Theirs', other.priya, other.project, other.rahul);
    expect(await digests.sendDueDigests({ orgId: c.org._id })).toEqual({ created: 0, sent: 0, pending: 0 });
    expect(await digests.sendDueDigests({ orgId: other.org._id })).toEqual({ created: 1, sent: 1, pending: 0 });
  });

  test('erasing a client also wipes their name and email from digests', async () => {
    await api.patch(c.rahul, `/api/projects/${c.project._id}/status`, { status: 'closed' }).expect(200);
    const req = { user: { org: c.org._id, id: c.hr._id, role: 'hr' } };
    await erasure.eraseClient(req, c.project.client.email);
    const left = await db.sqlOne('select count(*) as n from rating_digests where client_email = $1', [c.project.client.email]);
    expect(Number(left.n)).toBe(0);
  });
});
