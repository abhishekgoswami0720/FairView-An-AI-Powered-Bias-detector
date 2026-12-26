// The weekly client digest (D-88): one email per client per week instead of one per piece of work.
//
// Delivering work on a 'weekly' project creates its one-time rating link as usual but sends
// nothing. Once a week sendDueDigests() collects every link that is still waiting, groups them
// by client, and sends each client one email. Its link opens a page listing the work; each
// rating on it still goes through that piece's own one-time link, so every lock and rule of a
// normal rating applies unchanged.
//
// Safe to run twice (a scheduler may repeat a run): a link joins a digest only while it has no
// digest and was never sent, and a digest is emailed only by the run that claims it (sending_at).
const db = require('../db');
const audit = require('../utils/audit');
const httpError = require('../utils/httpError');
const mailer = require('./mailer');
const links = require('./links');
const L = require('./emailLayout');

// A claim older than this belongs to a run that died before finishing, so another run may take
// it over. Well above the 60 s a run can last on Vercel.
const CLAIM_MINUTES = 10;

const day = (date) => new Date(date).toDateString();

// Links waiting for a digest. A link on an 'each' project whose email failed also waits here,
// so the weekly run doubles as a retry.
const WAITING = `l.sent_at is null and l.digest_id is null and l.used_at is null and l.revoked_at is null and l.expires_at > now()`;

async function collect(orgId) {
  const groups = await db.query(
    `select l.org_id, l.client_email, max(l.client_name) as client_name, array_agg(l.id) as ids, max(l.expires_at) as expires_at
     from rating_links l
     where ${WAITING} and ($1::uuid is null or l.org_id = $1)
     group by l.org_id, l.client_email`,
    [orgId || null]
  );
  const made = [];
  for (const g of groups) {
    const digest = await db.tx(async (t) => {
      const d = await t.one(
        `insert into rating_digests (org_id, client_name, client_email, expires_at) values ($1, $2, $3, $4) returning *`,
        [g.org_id, g.client_name, g.client_email, g.expires_at]
      );
      const joined = await t.query(
        `update rating_links l set digest_id = $2 where l.id = any($1) and ${WAITING} returning l.id`,
        [g.ids, d.id]
      );
      if (joined.length === 0) {
        await t.query('delete from rating_digests where id = $1', [d.id]); // another run took them first
        return null;
      }
      await audit({ org: g.org_id, actorLabel: 'weekly digest', action: 'digest.create', entity: 'RatingDigest', entityId: d.id, detail: `${joined.length} pieces of work for ${g.client_email}` }, t);
      return d;
    });
    if (digest) made.push(digest.id);
  }
  return made;
}

async function digestEmail(digestId) {
  const d = await db.one(
    `select d.*, o.name as org_name from rating_digests d join organizations o on o.id = d.org_id where d.id = $1`,
    [digestId]
  );
  const items = await db.query(
    `select t.title, p.name as project_name, e.name as employee_name
     from rating_links l join tasks t on t.id = l.task_id join projects p on p.id = l.project_id join users e on e.id = t.employee_id
     where l.digest_id = $1 order by p.name, t.delivered_at`,
    [digestId]
  );
  const n = items.length;
  return {
    to: d.client_email,
    subject: `${d.org_name} delivered ${n} piece${n === 1 ? '' : 's'} of work this week: rate ${n === 1 ? 'it' : 'them'} in a minute`,
    text: [
      `Hi ${d.client_name ? d.client_name.split(' ')[0] : 'there'},`,
      '',
      `This week ${d.org_name} delivered:`,
      ...items.map((i) => `  - ${i.title} (${i.project_name}), by ${i.employee_name}`),
      '',
      'How good was each one? Rate them all on one page, 1 to 5 stars each, no account needed:',
      links.digestUrl(d.id),
      '',
      'Each rating goes on that person\'s record and cannot be changed by anyone, including their manager.',
      `You can rate some now and the rest later. The page works until ${day(d.expires_at)}.`,
      '',
      'FairView',
    ].join('\n'),
    html: L.layout({
      preheader: `${n} piece${n === 1 ? '' : 's'} of work to rate, all on one page. About a minute, no account.`,
      kicker: `Your week with ${d.org_name}`,
      heading: `${n} piece${n === 1 ? '' : 's'} of work delivered this week`,
      body: [
        L.p(`Hi ${L.esc(d.client_name ? d.client_name.split(' ')[0] : 'there')},`),
        L.p(`This week ${L.esc(d.org_name)} delivered:`),
        L.workList(items.map((i) => ({ title: i.title, project: i.project_name, by: i.employee_name }))),
        L.p(`How good was each one? Rate ${n === 1 ? 'it' : 'them all'} on one page, 1 to 5 stars each. No account needed.`, 'margin-top:22px'),
        L.button(n === 1 ? 'Rate this work' : `Rate all ${n}`, links.digestUrl(d.id)),
        L.note('Each rating goes on that person\'s record and cannot be changed by anyone, including their manager.'),
        L.p(`You can rate some now and the rest later. The page works until ${L.esc(day(d.expires_at))}.`, `font-size:13px;color:${L.C.muted}`),
      ].join(''),
      footer: `You get one email a week because ${d.org_name} named you as the client for their work.`,
    }),
  };
}

// Emails one digest. Returns 'sent', 'failed' (sent_at stays empty and the next run retries),
// or 'taken' when another run is sending it at this moment (D-89).
async function sendDigest(digestId) {
  // Only one run can change sending_at from free to taken, so only one sends the email.
  const claimed = await db.one(
    `update rating_digests set sending_at = now()
     where id = $1 and sent_at is null and (sending_at is null or sending_at < now() - make_interval(mins => $2))
     returning id`,
    [digestId, CLAIM_MINUTES]
  );
  if (!claimed) return 'taken';
  try {
    await mailer.sendMail(await digestEmail(digestId));
    await db.tx(async (t) => {
      await t.query('update rating_digests set sent_at = now() where id = $1', [digestId]);
      await t.query('update rating_links set sent_at = now() where digest_id = $1 and sent_at is null', [digestId]);
    });
    return 'sent';
  } catch (err) {
    console.error(`Could not send digest ${digestId}:`, err.message);
    // Give it back, so the next run can retry at once. If this fails too, the claim runs out.
    await db.query('update rating_digests set sending_at = null where id = $1 and sent_at is null', [digestId]).catch(() => {});
    return 'failed';
  }
}

// The weekly run: build new digests, then send every digest not sent yet (new ones and earlier failures).
async function sendDueDigests({ orgId } = {}) {
  const created = await collect(orgId);
  const unsent = await db.query(
    `select id from rating_digests where sent_at is null and expires_at > now() and ($1::uuid is null or org_id = $1) order by created_at`,
    [orgId || null]
  );
  const count = { sent: 0, failed: 0, taken: 0 };
  for (const d of unsent) count[await sendDigest(d.id)] += 1;
  return { created: created.length, sent: count.sent, pending: count.failed };
}

// What the client sees on the digest page. Each item carries its own rating token.
async function describeDigest(token) {
  const digestId = links.idFromToken(token);
  if (!digestId || !links.matches('digest', token)) throw httpError(404, 'This link is not valid.');
  const d = await db.one(
    `select d.*, o.name as org_name from rating_digests d join organizations o on o.id = d.org_id where d.id = $1`,
    [digestId]
  );
  if (!d) throw httpError(404, 'This link is not valid.');
  const items = await db.query(
    `select l.id, l.used_at, l.revoked_at, l.expires_at, p.name as project_name, t.title, t.description, t.submission,
            e.name as employee_name, c.score
     from rating_links l
     join projects p on p.id = l.project_id
     join tasks t on t.id = l.task_id
     join users e on e.id = t.employee_id
     left join client_ratings c on c.link_id = l.id
     where l.digest_id = $1
     order by p.name, t.delivered_at`,
    [d.id]
  );
  const now = new Date();
  return {
    orgName: d.org_name,
    clientName: d.client_name,
    expiresAt: d.expires_at,
    items: items.map((i) => {
      let state = 'ready';
      if (i.used_at) state = 'rated';
      else if (i.revoked_at) state = 'replaced';
      else if (i.expires_at < now) state = 'expired';
      return {
        // The rating token is given only while it can still be used.
        token: state === 'ready' ? links.sign('rate', i.id) : null,
        state,
        score: state === 'rated' ? i.score : null,
        projectName: i.project_name,
        taskTitle: i.title,
        taskDescription: i.description || null,
        submission: i.submission || null,
        employeeName: i.employee_name,
      };
    }),
  };
}

// How many delivered pieces of a project are waiting for the next weekly email.
async function waitingCount(projectId) {
  const r = await db.one(`select count(*) as n from rating_links l where l.project_id = $1 and ${WAITING}`, [projectId]);
  return Number(r.n);
}

module.exports = { sendDueDigests, sendDigest, describeDigest, waitingCount, digestEmail };
