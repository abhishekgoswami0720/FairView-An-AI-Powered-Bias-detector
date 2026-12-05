// Importing a project's work from a CSV file (D-87).
const request = require('supertest');
const app = require('../../src/app');
const db = require('../helpers/db');
const { makeCompany, makeUser, auth } = require('../helpers/fixtures');

let c;
beforeAll(async () => {
  await db.connect();
  c = await makeCompany('Importco');
});
afterAll(db.disconnect);

const upload = (user, projectId, csv) =>
  request(app).post(`/api/projects/${projectId}/tasks/import`).set('Authorization', auth(user)).set('Content-Type', 'text/csv').send(csv);
const countTasks = async (projectId) => Number((await db.sqlOne('select count(*) as n from tasks where project_id = $1', [projectId])).n);

describe('Importing work from a CSV file', () => {
  test('our template: every line becomes a piece of work for the right person', async () => {
    const csv = `title,assignee,description\nLogin page,${c.priya.email},Email and password\nSearch bar,${c.aman.email},\n`;
    const res = await upload(c.rahul, c.project._id, csv);
    expect(res.status).toBe(201);
    expect(res.body.errors).toEqual([]);
    expect(res.body.created.map((t) => [t.title, t.employeeName])).toEqual([['Login page', c.priya.name], ['Search bar', c.aman.name]]);
    const task = await db.sqlOne(`select * from tasks where title = 'Login page' and project_id = $1`, [c.project._id]);
    expect(task.employee_id).toBe(String(c.priya._id));
    expect(task.manager_id).toBe(String(c.rahul._id));
    expect(task.status).toBe('assigned');
    expect(task.description).toBe('Email and password');
    const logged = await db.sqlOne(`select * from audit_log where action = 'task.create' and entity_id = $1`, [task.id]);
    expect(logged.detail).toMatch(/CSV import/);
  });

  test('a Jira export works: Summary, Assignee by full name, extra columns ignored', async () => {
    const csv = `Issue key,Summary,Assignee,Status,Description\nSHOP-1,Cart badge,${c.dev.name},To Do,"Shows the count, live"\n`;
    const res = await upload(c.rahul, c.project._id, csv);
    expect(res.status).toBe(201);
    expect(res.body.created[0]).toMatchObject({ title: 'Cart badge', employeeName: c.dev.name });
    expect((await db.sqlOne(`select description from tasks where title = 'Cart badge'`)).description).toBe('Shows the count, live');
  });

  test('one wrong line means nothing is added, and every problem is listed with its line', async () => {
    const before = await countTasks(c.project._id);
    const csv = [
      'title,assignee',
      `Good line,${c.priya.email}`,
      `No such person,ghost@fv.test`,
      `,${c.aman.email}`,
      `Manager is not an employee,${c.rahul.email}`,
    ].join('\n');
    const res = await upload(c.rahul, c.project._id, csv);
    expect(res.status).toBe(200);
    expect(res.body.created).toEqual([]);
    expect(res.body.errors.map((e) => e.line)).toEqual([3, 4, 5]);
    expect(res.body.errors[0].error).toMatch(/not an active employee/);
    expect(res.body.errors[1].error).toMatch(/Title is required/);
    expect(await countTasks(c.project._id)).toBe(before);
  });

  test('uploading the same file twice adds nothing the second time', async () => {
    const csv = `title,assignee\nInvoice export,${c.priya.email}\n`;
    expect((await upload(c.rahul, c.project._id, csv)).status).toBe(201);
    const again = await upload(c.rahul, c.project._id, csv);
    expect(again.body.created).toEqual([]);
    expect(again.body.errors[0].error).toMatch(/already on this project/);
  });

  test('the same line twice in one file is refused', async () => {
    const res = await upload(c.rahul, c.project._id, `title,assignee\nDup,${c.aman.email}\nDup,${c.aman.email}\n`);
    expect(res.body.errors).toEqual([{ line: 3, error: expect.stringMatching(/in the file twice/) }]);
  });

  test('a name shared by two employees must be written as an email', async () => {
    const org = { _id: c.org._id };
    await makeUser(org, 'employee', 'Twin', { email: 'twin.one@fv.test' });
    await makeUser(org, 'employee', 'Twin', { email: 'twin.two@fv.test' });
    const res = await upload(c.rahul, c.project._id, 'title,assignee\nX,Twin\n');
    expect(res.body.errors[0].error).toMatch(/Two employees are called/);
    expect((await upload(c.rahul, c.project._id, 'title,assignee\nX,twin.two@fv.test\n')).status).toBe(201);
  });

  test('a file without the needed headers is refused with a clear message', async () => {
    const res = await upload(c.rahul, c.project._id, `name,email\nA,${c.priya.email}\n`);
    expect(res.status).toBe(400);
    expect(res.body.message || res.body.error).toMatch(/title, assignee/);
  });

  test('only the project\'s own manager can import, and only into an open project', async () => {
    const csv = `title,assignee\nNope,${c.priya.email}\n`;
    expect((await upload(c.sara, c.project._id, csv)).status).toBe(403);
    expect((await upload(c.hr, c.project._id, csv)).status).toBe(403);
    expect((await upload(c.priya, c.project._id, csv)).status).toBe(403);
    await db.sql(`update projects set status = 'closed' where id = $1`, [c.saraProject._id]);
    expect((await upload(c.sara, c.saraProject._id, csv)).status).toBe(409);
  });

  test("another company's project is not found", async () => {
    const other = await makeCompany('Otherco');
    expect((await upload(c.rahul, other.project._id, `title,assignee\nX,${c.priya.email}\n`)).status).toBe(404);
  });
});
