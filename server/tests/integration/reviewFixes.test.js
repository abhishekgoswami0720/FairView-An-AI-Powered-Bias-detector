// D-89: the client flag survives a change of contact, and migration 006 repairs older data.
const fs = require('fs');
const path = require('path');
const db = require('../helpers/db');
const { DIR } = require('../../src/db/migrate');
const { makeCompany, makeUser, api, workTo } = require('../helpers/fixtures');

const MIGRATION = fs.readFileSync(path.join(DIR, '006_erasure_flags_digest.sql'), 'utf8');

let c;
let project;
let card;
beforeAll(async () => {
  await db.connect();
  c = await makeCompany('Review');
  project = (await api.post(c.rahul, '/api/projects', { name: 'Friendly', client: { name: 'Pal', email: 'pal@gmail.com' } })).body;
  await workTo('client_rated', { manager: c.rahul, employee: c.dev, project, managerScore: 5, clientScore: 5 });
  card = await db.sqlOne(
    `insert into gap_cards (org_id, manager_id, employee_id, snapshot) values ($1, $2, $3, '{"n": 1}') returning id`,
    [c.org._id, c.rahul._id, c.dev._id]
  );
});
afterAll(db.disconnect);

const cardDetail = async () => (await api.get(c.hr, `/api/gap-cards/${card.id}`).expect(200)).body;

test("replacing the client contact keeps the warning on the old contact's ratings, and adds none to the new one's", async () => {
  expect((await cardDetail()).current.doubtfulClientRatings).toBe(1);
  const changed = (await api.patch(c.hr, `/api/projects/${project._id}/client`, { name: 'Real', email: 'real.client@gmail.com' }).expect(200)).body;
  expect((await cardDetail()).current.doubtfulClientRatings).toBe(1);

  // Work delivered after the change goes to the contact HR chose.
  await workTo('client_rated', { manager: c.rahul, employee: c.dev, project: { ...project, client: changed.client } });
  const { current, ratings } = await cardDetail();
  expect(current.doubtfulClientRatings).toBe(1);
  expect(ratings.map((r) => r.clientCheck)).toEqual([
    { personal: true, addedByManager: true },
    { personal: true, addedByManager: false },
  ]);
});

test('migration 006 cleans earlier erasures, restores lost flags, and leaves everyone else alone', async () => {
  // An employee and a client erased by the old code: their details were left in the audit log.
  const leaver = await makeUser(c.org, 'employee', 'Leela');
  const { id: task } = await workTo('client_rated', { manager: c.sara, employee: leaver, project: c.saraProject });
  const { id: other } = await workTo('client_rated', { manager: c.rahul, employee: c.priya, project: c.project });
  await db.sql(`update users set name = 'Erased person', erased_at = now(), active = false where id = $1`, [leaver._id]);
  await db.sql(`do $$ begin
    perform set_config('fairview.erase', 'on', true);
    update client_ratings set client_name = 'Erased client', client_email = 'erased-0123456789abcdef@erased.invalid' where task_id = '${task}';
  end $$`);
  // Links made before the new column existed.
  await db.sql(`alter table rating_links disable trigger rating_links_fixed;
                update rating_links set client_added_by_role = null;
                alter table rating_links enable trigger rating_links_fixed`);
  expect((await cardDetail()).current.doubtfulClientRatings).toBe(0);

  await require('../../src/db').tx((t) => t.query(MIGRATION));

  const audit = async (taskId) => ({
    created: (await db.sqlOne(`select detail from audit_log where action = 'task.create' and entity_id = $1`, [taskId])).detail,
    ratedBy: (await db.sqlOne(`select a.actor_label from audit_log a join client_ratings r on r.id::text = a.entity_id where r.task_id = $1`, [taskId])).actor_label,
  });
  expect(await audit(task)).toEqual({ created: 'Assigned to Erased person', ratedBy: 'Erased client' });
  expect(await audit(other)).toEqual({ created: 'Assigned to ReviewPriya', ratedBy: `client ${c.project.client.email}` });
  expect((await cardDetail()).current.doubtfulClientRatings).toBe(1);

  // The locks are back on afterwards.
  await expect(db.sql(`update audit_log set actor_label = 'X'`)).rejects.toThrow(/locked/);
  await expect(db.sql(`update rating_links set client_added_by_role = 'hr'`)).rejects.toThrow(/cannot be changed/);
});
