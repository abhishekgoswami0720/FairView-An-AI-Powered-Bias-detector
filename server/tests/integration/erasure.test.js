// D-86: erasing a person's or a client's personal data. Names and emails go; the ratings stay,
// and the database still refuses any other change to a locked record.
const db = require('../helpers/db');
const { makeCompany, makeUser, api, workTo } = require('../helpers/fixtures');

let c;
beforeAll(async () => {
  await db.connect();
  c = await makeCompany('Erase');
});
afterAll(db.disconnect);

describe('Erasing a person', () => {
  test('only someone deactivated, and never yourself; only HR', async () => {
    expect((await api.post(c.hr, '/api/privacy/erase-person', { userId: String(c.aman._id) })).status).toBe(409);
    expect((await api.post(c.hr, '/api/privacy/erase-person', { userId: String(c.hr._id) })).status).toBe(409);
    expect((await api.post(c.rahul, '/api/privacy/erase-person', { userId: String(c.aman._id) })).status).toBe(403);
  });

  test('name and email are gone everywhere, the ratings stay, and the person cannot log in', async () => {
    const leaver = await makeUser(c.org, 'employee', 'Leaver', { email: 'leaver@fv.test' });
    await api.post(c.hr, '/api/users', { name: 'Dummy', email: 'dummy@fv.test', role: 'employee' }); // an audit line
    const { id } = await workTo('client_rated', { manager: c.rahul, employee: leaver, project: c.project, managerScore: 3, clientScore: 5 });
    await db.sql(`insert into audit_log (org_id, action, entity, outcome, detail) values ($1, 'test.note', 'User', 'allowed', 'leaver@fv.test as employee')`, [c.org._id]);
    expect((await api.patch(c.hr, `/api/users/${leaver._id}`, { active: false })).status).toBe(200);

    const res = await api.post(c.hr, '/api/privacy/erase-person', { userId: String(leaver._id) });
    expect(res.status).toBe(200);
    const row = await db.sqlOne('select name, email, password_hash, erased_at from users where id = $1', [leaver._id]);
    expect(row.name).toBe('Erased person');
    expect(row.email).not.toMatch(/leaver/);
    expect(row.password_hash).toBeNull();
    expect(row.erased_at).toBeTruthy();
    expect((await db.sqlOne(`select count(*) as n from audit_log where detail like '%leaver@fv.test%'`)).n).toBe(0);
    const rating = await db.sqlOne('select score from client_ratings where task_id = $1', [id]);
    expect(rating.score).toBe(5);
    expect((await api.post(c.hr, '/api/privacy/erase-person', { userId: String(leaver._id) })).status).toBe(409);
  });
});

describe('Erasing a client', () => {
  test('refused while an active project still uses the contact', async () => {
    const res = await api.post(c.hr, '/api/privacy/erase-client', { email: c.project.client.email });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/Change the client contact or close the project/);
  });

  test('after the project is closed: name and email replaced in ratings, links, project and audit; scores unchanged', async () => {
    const project = (await api.post(c.hr, '/api/projects', { name: 'Ending', managerId: String(c.sara._id), client: { name: 'Olga Client', email: 'olga@oldclient.example' } })).body;
    const { id } = await workTo('client_rated', { manager: c.sara, employee: c.priya, project, managerScore: 2, clientScore: 4 });
    expect((await api.patch(c.hr, `/api/projects/${project._id}/status`, { status: 'closed' })).status).toBe(200);

    const preview = await api.post(c.hr, '/api/privacy/client/preview', { email: 'olga@oldclient.example' });
    expect(preview.body).toMatchObject({ ratings: 1, links: 1 });
    expect(preview.body.projects).toHaveLength(1);

    const res = await api.post(c.hr, '/api/privacy/erase-client', { email: 'olga@oldclient.example' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ projects: 1, ratings: 1, links: 1 });
    const rating = await db.sqlOne('select score, client_name, client_email from client_ratings where task_id = $1', [id]);
    expect(rating).toMatchObject({ score: 4, client_name: 'Erased client' });
    expect(rating.client_email).toMatch(/@erased\.invalid$/);
    expect((await db.sqlOne(`select count(*) as n from audit_log where detail like '%olga@oldclient.example%'`)).n).toBe(0);
    expect((await db.sqlOne(`select count(*) as n from rating_links where client_email = 'olga@oldclient.example'`)).n).toBe(0);
    expect((await api.post(c.hr, '/api/privacy/erase-client', { email: 'olga@oldclient.example' })).status).toBe(404);
  });
});

describe('The locks still hold', () => {
  test('outside an erasure, nothing in a locked record can change', async () => {
    await expect(db.sql(`update client_ratings set client_name = 'X' where org_id = $1`, [c.org._id])).rejects.toThrow(/locked/);
    await expect(db.sql(`update audit_log set detail = 'X' where org_id = $1`, [c.org._id])).rejects.toThrow(/locked/);
  });

  test('even during an erasure, a score, a comment or a date cannot change, and nothing can be deleted', async () => {
    const tryInErasure = (sql) => db.sql(`do $$ begin perform set_config('fairview.erase', 'on', true); ${sql}; end $$`);
    await expect(tryInErasure(`update client_ratings set score = 1`)).rejects.toThrow(/locked/);
    await expect(tryInErasure(`update client_ratings set comment = 'changed'`)).rejects.toThrow(/locked/);
    await expect(tryInErasure(`update manager_ratings set comment = 'changed'`)).rejects.toThrow(/locked/);
    await expect(tryInErasure(`delete from client_ratings`)).rejects.toThrow(/locked/);
    await expect(tryInErasure(`update audit_log set action = 'x'`)).rejects.toThrow(/locked/);
  });
});
