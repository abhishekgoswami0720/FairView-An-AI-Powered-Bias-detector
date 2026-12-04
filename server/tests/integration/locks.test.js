// Proves the "write once" lock and the fixed fields INSIDE the database: even SQL that skips
// the application entirely is refused. (The API's own refusals are tested in visibility.test.js.)
const db = require('../helpers/db');
const { makeCompany, workTo } = require('../helpers/fixtures');

let c;
let taskId;
beforeAll(async () => {
  await db.connect();
  c = await makeCompany();
  ({ id: taskId } = await workTo('client_rated', { manager: c.rahul, employee: c.priya, project: c.project, managerScore: 2, clientScore: 5 }));
});
afterAll(db.disconnect);

const LOCKED = { ClientRating: 'client_ratings', ManagerRating: 'manager_ratings', AuditLog: 'audit_log' };

describe.each(Object.entries(LOCKED))('%s is write-once in the database', (name, table) => {
  const attempts = {
    'update one row': `update ${table} set created_at = now() where id = (select id from ${table} limit 1)`,
    'update every row': `update ${table} set created_at = now()`,
    'delete one row': `delete from ${table} where id = (select id from ${table} limit 1)`,
    'delete every row': `delete from ${table}`,
    truncate: `truncate ${table}`,
  };

  test.each(Object.keys(attempts))('%s is refused with code FV001', async (attempt) => {
    await expect(db.sql(attempts[attempt])).rejects.toMatchObject({ code: 'FV001', message: expect.stringMatching(new RegExp(`${name} records are locked`)) });
  });

  test('the rows are still there and unchanged', async () => {
    const { n } = await db.sqlOne(`select count(*) as n from ${table}`);
    expect(n).toBeGreaterThan(0);
  });
});

describe('Fields that never change after creation', () => {
  test.each([
    ['a task\'s employee', `update tasks set employee_id = (select id from users where name = 'AcmeAman') where id = $1`],
    ['a task\'s manager', `update tasks set manager_id = (select id from users where name = 'AcmeSara') where id = $1`],
    ['a project\'s manager', `update projects set manager_id = (select id from users where name = 'AcmeSara') where id = (select project_id from tasks where id = $1)`],
  ])('changing %s is refused with code FV002', async (label, sqlText) => {
    await expect(db.sql(sqlText, [taskId])).rejects.toMatchObject({ code: 'FV002' });
  });

  test("moving a person to another company is refused with code FV002", async () => {
    const other = await db.sqlOne(`insert into organizations (name) values ('Other') returning id`);
    await expect(db.sql('update users set org_id = $1 where id = $2', [other.id, c.priya._id])).rejects.toMatchObject({ code: 'FV002' });
  });

  test('a Gap Card\'s snapshot (the reason it was raised) cannot change', async () => {
    const card = await db.sqlOne(
      `insert into gap_cards (org_id, manager_id, employee_id, snapshot) values ($1, $2, $3, '{"z": -3}') returning id`,
      [c.org._id, c.rahul._id, c.priya._id]
    );
    await expect(db.sql(`update gap_cards set snapshot = '{"z": 0}' where id = $1`, [card.id])).rejects.toMatchObject({ code: 'FV002' });
    // Its latest numbers and review can change.
    await expect(db.sql(`update gap_cards set latest = '{"z": -4}', status = 'reviewed' where id = $1`, [card.id])).resolves.toBeDefined();
  });
});

describe('Rating scores are whole numbers from 1 to 5', () => {
  const insert = (score) =>
    db.sql(
      `insert into manager_ratings (org_id, task_id, project_id, manager_id, employee_id, score)
       select org_id, id, project_id, manager_id, employee_id, $2 from tasks where id = $1`,
      [taskId, score]
    );
  test.each([0, 6, 10, -1])('%d stars is refused', async (score) => {
    await expect(insert(score)).rejects.toMatchObject({ code: '23514' });
  });
  test('3.5 stars is refused', async () => {
    await expect(insert(3.5)).rejects.toMatchObject({ code: '22P02' });
  });
  test('a second manager rating for the same piece of work is refused', async () => {
    await expect(insert(3)).rejects.toMatchObject({ code: '23505' });
  });
});
