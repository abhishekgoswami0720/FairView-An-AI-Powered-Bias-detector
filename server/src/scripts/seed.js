// Creates a demo company with six months of realistic work and ratings, so every screen
// has something to show. One manager quietly under-rates one employee and another
// over-rates one, so the gap analysis has real patterns to find.
//
//   npm run seed             add the demo company (stops if it already exists)
//   npm run seed -- --reset  DELETE ALL FAIRVIEW TABLES first, then add the demo company
//   npm run demo             no database needed: see demo.js
//
// All demo passwords are "password123". Use this only on a local or test database.
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { mlUrl, databaseUrl, databaseSsl } = require('../config/env');
const db = require('../db');
const { migrate } = require('../db/migrate');
const links = require('../services/links');
const analysis = require('../services/analysis');

const TABLES = ['audit_log', 'rating_tones', 'gap_cards', 'client_ratings', 'rating_links', 'manager_ratings', 'tasks', 'projects', 'users', 'organizations', 'schema_migrations'];
const newId = () => crypto.randomUUID();

// Inserts many rows in one statement. `list` is an array of objects with the same keys (column names).
async function insertMany(table, list) {
  if (!list.length) return;
  const cols = Object.keys(list[0]);
  for (let i = 0; i < list.length; i += 500) {
    const chunk = list.slice(i, i + 500);
    const params = [];
    const values = chunk.map((row) => `(${cols.map((c) => { params.push(row[c] ?? null); return `$${params.length}`; }).join(', ')})`);
    await db.query(`insert into ${table} (${cols.join(', ')}) values ${values.join(', ')}`, params);
  }
}

const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();
const daysAgo = (d) => new Date(now - d * DAY);

// Same random numbers on every run, so the demo always looks the same.
function randomGenerator(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = randomGenerator(20261117);
const normal = (sd) => sd * Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand());
const stars = (x) => Math.max(1, Math.min(5, Math.round(x)));
const pick = (list) => list[Math.floor(rand() * list.length)];

const PEOPLE = {
  hr: { name: 'Neha Kapoor', email: 'hr@fairview.test' },
  managers: [
    { key: 'rahul', name: 'Rahul Verma', email: 'rahul@fairview.test', harshness: -0.2 },
    { key: 'sara', name: 'Sara Thomas', email: 'sara@fairview.test', harshness: 0.1 },
  ],
  // quality = how good the work really is (what clients see, on average)
  // bias    = extra stars the manager adds (+) or removes (-) for this one person
  employees: [
    { key: 'priya', name: 'Priya Sharma', manager: 'rahul', quality: 4.4, bias: -1.5, pieces: 15 },
    { key: 'aman', name: 'Aman Gupta', manager: 'rahul', quality: 3.6, bias: 0, pieces: 13 },
    { key: 'kabir', name: 'Kabir Singh', manager: 'rahul', quality: 3.9, bias: 0, pieces: 12 },
    { key: 'isha', name: 'Isha Rao', manager: 'rahul', quality: 3.3, bias: 0, pieces: 12 },
    { key: 'dev', name: 'Dev Patel', manager: 'sara', quality: 3.8, bias: 0, pieces: 13 },
    { key: 'meera', name: 'Meera Nair', manager: 'sara', quality: 4.1, bias: 0, pieces: 12 },
    { key: 'arjun', name: 'Arjun Mehta', manager: 'sara', quality: 3.2, bias: 1.3, pieces: 14 },
  ],
};

const PROJECTS = [
  {
    manager: 'rahul', name: 'Checkout revamp', description: 'New cart and payment flow for the web store.',
    client: { name: 'Mark Ellis', email: 'mark@shopwave.example', company: 'ShopWave' }, clientHarshness: 0,
    titles: ['Cart page speed fixes', 'Payment retry flow', 'Coupon code validation', 'Address autocomplete', 'Order summary redesign', 'Saved cards', 'Guest checkout', 'Checkout error messages', 'Tax calculation API', 'Mobile checkout layout', 'Abandoned cart email hook', 'Delivery slot picker'],
  },
  {
    manager: 'rahul', name: 'Partner portal', description: 'Portal for logistics partners to track shipments.',
    client: { name: 'Lisa Grant', email: 'lisa@freightline.example', company: 'Freightline' }, clientHarshness: -0.2,
    titles: ['Shipment search', 'Partner login with SSO', 'Bulk CSV upload', 'Delay alerts', 'Invoice download', 'Tracking map', 'Role-based access', 'Audit trail export', 'Dashboard filters', 'Rate card editor', 'Proof of delivery upload', 'Notification settings'],
  },
  {
    manager: 'sara', name: 'Data platform migration', description: 'Move reporting from on-premise SQL to the cloud.',
    client: { name: 'Tom Reid', email: 'tom@medicore.example', company: 'Medicore' }, clientHarshness: 0.1,
    titles: ['Patient visits pipeline', 'Nightly load job', 'Data quality checks', 'Billing report rebuild', 'Access controls on datasets', 'Backfill 2024 data', 'Pipeline monitoring', 'Cost dashboard', 'Schema documentation', 'Lab results feed', 'Retention policy job', 'Query performance tuning'],
  },
  {
    manager: 'sara', name: 'Mobile banking app', description: 'Android and iOS app for retail customers.',
    client: { name: 'Anita Shah', email: 'anita@paynest.example', company: 'PayNest' }, clientHarshness: 0,
    titles: ['UPI payment screen', 'Biometric login', 'Statement download', 'Card freeze toggle', 'Push notifications', 'Bill reminders', 'Spending insights', 'Beneficiary management', 'Dark mode', 'Crash fixes for Android 15', 'Offline balance view', 'Onboarding KYC flow'],
  },
];

const CLIENT_COMMENTS = {
  high: ['Exactly what we needed.', 'Clean work and on time.', 'Great attention to detail.', 'Our users noticed the difference.', 'Smooth handover, no surprises.'],
  mid: ['Works, a few rough edges.', 'Fine overall.', 'Needed one round of fixes.', 'OK, documentation could be better.'],
  low: ['Several bugs on first try.', 'Missed part of the brief.', 'Late and needed rework.'],
};
const MANAGER_COMMENTS = {
  high: ['Solid delivery.', 'Good work.', 'Excellent work, well tested.'],
  mid: ['Acceptable.', 'Needs more ownership.', 'Could communicate more.'],
  low: ['Below expectations.', 'Needed a lot of follow-up.', 'Quality issues.'],
};
const commentFor = (bank, score) => (rand() < 0.55 ? pick(score >= 4 ? bank.high : score === 3 ? bank.mid : bank.low) : undefined);

// Fills the database that db is already connected to. Used by this script and by demo.js.
async function seedDemo({ reset = false } = {}) {
  if (reset) {
    // Dropping the tables is the only way to remove locked rows; the migration then rebuilds them.
    console.log('Deleting all FairView tables...');
    await db.query(`drop table if exists ${TABLES.join(', ')} cascade`);
    await migrate();
  }

  if (await db.one('select 1 from users where email = $1', [PEOPLE.hr.email])) {
    console.log('The demo company already exists. Run "npm run seed -- --reset" to delete all FairView data and start again.');
    return;
  }

  const passwordHash = await bcrypt.hash('password123', 10);
  const org = { id: newId(), name: 'Bluepeak Digital' };
  await insertMany('organizations', [org]);
  const person = (role, name, email, extra = {}) => ({ id: newId(), org_id: org.id, role, name, email, password_hash: passwordHash, invite_nonce: null, invite_expires_at: null, ...extra });
  const hr = person('hr', PEOPLE.hr.name, PEOPLE.hr.email);
  const managers = Object.fromEntries(PEOPLE.managers.map((m) => [m.key, person('manager', m.name, m.email)]));
  const employees = Object.fromEntries(PEOPLE.employees.map((e) => [e.key, person('employee', e.name, `${e.key}@fairview.test`)]));
  // Someone HR has invited who has not joined yet.
  const rohan = person('employee', 'Rohan Das', 'rohan@fairview.test', { password_hash: null, invite_nonce: 'demo-not-joined', invite_expires_at: new Date(now + 5 * DAY) });
  await insertMany('users', [hr, ...Object.values(managers), ...Object.values(employees), rohan]);

  const projects = PROJECTS.map((p) => ({
    ...p,
    row: {
      id: newId(), org_id: org.id, name: p.name, description: p.description, manager_id: managers[p.manager].id,
      client_name: p.client.name, client_email: p.client.email, client_company: p.client.company, created_at: daysAgo(200),
    },
    used: 0,
  }));
  await insertMany('projects', projects.map((p) => p.row));
  const nextTitle = (project) => {
    const title = project.titles[project.used % project.titles.length];
    const round = Math.floor(project.used / project.titles.length);
    project.used += 1;
    return round ? `${title} (phase ${round + 1})` : title;
  };

  const tasks = [];
  const managerRatings = [];
  const clientRatings = [];
  const ratingLinks = [];
  const pendingLinks = [];
  const TASK = { submission: null, submitted_at: null, delivered_at: null, rating_window_ends_at: null };
  const LINK = { used_at: null };

  for (const e of PEOPLE.employees) {
    const employee = employees[e.key];
    const managerInfo = PEOPLE.managers.find((m) => m.key === e.manager);
    const manager = managers[e.manager];
    const myProjects = projects.filter((p) => p.manager === e.manager);

    // Delivered work with both ratings, spread over the last six months.
    for (let i = 0; i < e.pieces; i++) {
      const project = myProjects[i % myProjects.length];
      const day = 175 - Math.floor((i * 165) / e.pieces) - Math.floor(rand() * 5);
      const clientScore = stars(e.quality + project.clientHarshness + normal(0.55));
      const managerScore = stars(e.quality + managerInfo.harshness + e.bias + normal(0.55));
      const taskId = newId();
      const linkId = newId();
      const base = { org_id: org.id, task_id: taskId, project_id: project.row.id, manager_id: manager.id, employee_id: employee.id };
      tasks.push({
        ...TASK, id: taskId, org_id: org.id, project_id: project.row.id, manager_id: manager.id, employee_id: employee.id,
        title: nextTitle(project), status: 'delivered', submission: `https://git.bluepeak.example/${project.row.id.slice(0, 8)}/pr/${100 + tasks.length}`,
        created_at: daysAgo(day + 9), updated_at: daysAgo(day + 1), submitted_at: daysAgo(day + 3), delivered_at: daysAgo(day + 1), rating_window_ends_at: daysAgo(day - 13),
      });
      // A biased manager's words follow the work, his stars follow the bias: the pattern the tone check shows HR.
      const wordsFor = e.bias ? stars(e.quality + managerInfo.harshness) : managerScore;
      managerRatings.push({ ...base, score: managerScore, comment: commentFor(MANAGER_COMMENTS, wordsFor), created_at: daysAgo(day + 2) });
      ratingLinks.push({ ...LINK, id: linkId, org_id: org.id, task_id: taskId, project_id: project.row.id, client_name: project.client.name, client_email: project.client.email, expires_at: daysAgo(day - 13), sent_at: daysAgo(day + 1), used_at: daysAgo(day), created_at: daysAgo(day + 1), updated_at: daysAgo(day) });
      clientRatings.push({ id: newId(), ...base, score: clientScore, comment: commentFor(CLIENT_COMMENTS, clientScore), client_name: project.client.name, client_email: project.client.email, link_id: linkId, created_at: daysAgo(day) });
    }

    // Work in other states, so every screen has something to act on.
    const project = myProjects[0];
    const open = (status, extra = {}) => tasks.push({
      ...TASK, id: newId(), org_id: org.id, project_id: project.row.id, manager_id: manager.id, employee_id: employee.id,
      title: nextTitle(project), status, created_at: daysAgo(6), updated_at: daysAgo(2), ...extra,
    });
    open('assigned');
    if (['priya', 'aman', 'dev', 'arjun'].includes(e.key)) open('in_progress');
    if (['priya', 'kabir', 'meera'].includes(e.key)) open('submitted', { submission: 'https://git.bluepeak.example/pr/review-me', submitted_at: daysAgo(1) });
    if (['priya', 'isha', 'dev'].includes(e.key)) {
      // Delivered and rated by the manager, waiting for the client.
      const taskId = newId();
      const linkId = newId();
      const expiresAt = new Date(now + 12 * DAY);
      tasks.push({
        ...TASK, id: taskId, org_id: org.id, project_id: project.row.id, manager_id: manager.id, employee_id: employee.id,
        title: nextTitle(project), status: 'delivered', submission: 'https://git.bluepeak.example/pr/awaiting-client',
        created_at: daysAgo(8), updated_at: daysAgo(2), submitted_at: daysAgo(3), delivered_at: daysAgo(2), rating_window_ends_at: expiresAt,
      });
      const score = stars(e.quality + managerInfo.harshness + e.bias + normal(0.4));
      managerRatings.push({ org_id: org.id, task_id: taskId, project_id: project.row.id, manager_id: manager.id, employee_id: employee.id, score, comment: null, created_at: daysAgo(2) });
      ratingLinks.push({ ...LINK, id: linkId, org_id: org.id, task_id: taskId, project_id: project.row.id, client_name: project.client.name, client_email: project.client.email, expires_at: expiresAt, sent_at: daysAgo(2), created_at: daysAgo(2), updated_at: daysAgo(2) });
      pendingLinks.push({ employee: e.name, url: links.ratingUrl(linkId) });
    }
  }

  // Dates are given explicitly, so the history looks real.
  await insertMany('tasks', tasks);
  await insertMany('manager_ratings', managerRatings);
  await insertMany('rating_links', ratingLinks);
  await insertMany('client_ratings', clientRatings);
  await insertMany('audit_log', [
    { org_id: org.id, actor_id: hr.id, action: 'org.create', entity: 'Organization', entity_id: org.id, outcome: 'allowed', detail: 'Demo company created by the seed script' },
    { org_id: org.id, actor_id: managers.rahul.id, action: 'ClientRating.patch', entity: 'ClientRating', entity_id: clientRatings[0].id, outcome: 'blocked', detail: 'Tried to PATCH a locked ClientRating' },
  ]);

  console.log(`\nCreated "${org.name}": ${Object.keys(employees).length} employees, ${tasks.length} pieces of work, ${clientRatings.length} rated by both sides.`);
  console.log('\nLog in with password "password123":');
  console.log(`  HR        ${PEOPLE.hr.email}`);
  for (const m of PEOPLE.managers) console.log(`  Manager   ${m.email}`);
  for (const e of PEOPLE.employees) console.log(`  Employee  ${e.key}@fairview.test`);
  console.log('\nClient rating links waiting to be used (open one to see the client\'s page):');
  for (const l of pendingLinks) console.log(`  ${l.employee.padEnd(13)} ${l.url}`);

  if (mlUrl) {
    const result = await analysis.runAnalysis(org.id);
    console.log(`\nGap analysis: ${result.status}${result.status === 'ok' ? `, ${result.cardsCreated} Gap Card(s) raised` : result.error ? ` (${result.error})` : ''}`);
    const t = result.tones;
    if (t?.status === 'ok') console.log(`Tone check: ${t.judged} comments read.`);
    else if (t?.status === 'loading') console.log('Tone check: the ML service is still building its tone model; press "Run analysis" on the HR overview in a minute.');
    else if (t) console.log(`Tone check failed: ${t.error}`);
  } else {
    console.log('\nML_URL is not set, so no gap analysis was run. Start the ML service, set ML_URL, and press "Run analysis" on the HR overview.');
  }
}

async function main() {
  db.connect(databaseUrl, { ...databaseSsl, queryTimeout: 120000 });
  await migrate();
  await seedDemo({ reset: process.argv.includes('--reset') });
}

// Run only when started with "npm run seed", not when demo.js loads this file.
if (require.main === module) {
  main()
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    })
    .finally(() => db.close());
}

module.exports = { seedDemo };
