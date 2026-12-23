// Who sees which rating, and the summary numbers for each role's screen.
//
// Visibility rules:
//   HR        sees every rating in the company.
//   Manager   sees his own rating, and the client's once it exists (which is always after his).
//   Employee  sees both ratings only once they are "revealed": the client has rated, or the
//             rating link has run out. Before that, she only sees whether each side has rated,
//             so nobody can lobby the client after seeing a low manager score.
const db = require('../db');
const rows = require('../db/rows');
const sameId = require('../utils/sameId');
const { isPersonal } = require('../utils/clientEmail');

const round = (x, d = 2) => (x == null || Number.isNaN(x) ? null : Math.round(x * 10 ** d) / 10 ** d);
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

function isRevealed(task, clientRating) {
  return Boolean(clientRating) || Boolean(task.ratingWindowEndsAt && new Date(task.ratingWindowEndsAt) < new Date());
}

// Adds a `ratings` object to each task (already mapped with rows.task), following the rules above.
async function withRatings(tasks, viewer) {
  const ids = tasks.map((t) => t._id);
  const [managerRatings, clientRatings] = ids.length
    ? await Promise.all([
        db.query('select * from manager_ratings where task_id = any($1::uuid[])', [ids]),
        db.query('select * from client_ratings where task_id = any($1::uuid[])', [ids]),
      ])
    : [[], []];
  const byTask = (list) => new Map(list.map((r) => [r.task_id, r]));
  const mByTask = byTask(managerRatings);
  const cByTask = byTask(clientRatings);

  return tasks.map((task) => {
    const m = mByTask.get(task._id);
    const c = cByTask.get(task._id);
    const revealed = isRevealed(task, c);
    const isHr = viewer.role === 'hr';
    const isManager = sameId(task.manager, viewer.id);
    const show = isHr || isManager || revealed;
    return {
      ...task,
      ratings: {
        managerDone: Boolean(m),
        clientDone: Boolean(c),
        revealed,
        manager: m && show ? { id: m.id, score: m.score, comment: m.comment || null, at: m.created_at } : null,
        client: c && show
          ? { id: c.id, score: c.score, comment: c.comment || null, at: c.created_at, clientName: c.client_name, ...(isHr ? { clientEmail: c.client_email } : {}) }
          : null,
      },
    };
  });
}

// Pairs of (manager stars, client stars) for the same work. One row per piece of work rated by both.
async function ratedPairs({ org, manager }) {
  const list = await db.query(
    `select c.task_id, c.manager_id, c.employee_id, m.score as manager_score, c.score as client_score, c.created_at
     from client_ratings c
     join manager_ratings m on m.task_id = c.task_id
     where c.org_id = $1 and ($2::uuid is null or c.manager_id = $2)`,
    [org, manager || null]
  );
  return list.map((r) => ({
    task: r.task_id, manager: r.manager_id, employee: r.employee_id,
    managerScore: r.manager_score, clientScore: r.client_score, at: r.created_at,
  }));
}

function summarise(pairs) {
  const managerAvg = avg(pairs.map((p) => p.managerScore));
  const clientAvg = avg(pairs.map((p) => p.clientScore));
  return {
    n: pairs.length,
    managerAvg: round(managerAvg),
    clientAvg: round(clientAvg),
    meanGap: round(managerAvg != null ? managerAvg - clientAvg : null),
  };
}

// Employee: her own record.
async function employeeRecord(viewer) {
  const tasks = (
    await db.query(
      `${rows.TASK_WITH_NAMES} where t.org_id = $1 and t.employee_id = $2 and t.status = 'delivered'
       order by t.delivered_at desc`,
      [viewer.org, viewer.id]
    )
  ).map(rows.task);
  const list = await withRatings(tasks, viewer);
  const revealed = list.filter((r) => r.ratings.revealed);
  return {
    summary: {
      delivered: list.length,
      clientRated: list.filter((r) => r.ratings.clientDone).length,
      clientAvg: round(avg(revealed.filter((r) => r.ratings.client).map((r) => r.ratings.client.score))),
      managerAvg: round(avg(revealed.filter((r) => r.ratings.manager).map((r) => r.ratings.manager.score))),
    },
    work: list,
  };
}

// Manager: how his ratings compare with clients' ratings, person by person.
// This lets a manager spot his own gap before HR ever needs to.
async function teamView(viewer) {
  const pairs = await ratedPairs({ org: viewer.org, manager: viewer.id });
  const people = await db.query(
    `select id, name, active from users
     where id in (select employee_id from tasks where org_id = $1 and manager_id = $2)
     order by name`,
    [viewer.org, viewer.id]
  );
  const { delivered } = await db.one(
    `select count(*) as delivered from tasks where org_id = $1 and manager_id = $2 and status = 'delivered'`,
    [viewer.org, viewer.id]
  );
  return {
    overall: { ...summarise(pairs), delivered, clientRated: pairs.length },
    people: people.map((u) => ({ id: u.id, name: u.name, active: u.active, ...summarise(pairs.filter((p) => p.employee === u.id)) })),
  };
}

// HR: the company at a glance.
async function overview(viewer) {
  const org = viewer.org;
  const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const [orgRow, roleCounts, recent, cards, pairs, managers] = await Promise.all([
    db.one('select * from organizations where id = $1', [org]),
    db.query('select role, count(*) as n from users where org_id = $1 and active group by role', [org]),
    db.one(
      `select (select count(*) from tasks where org_id = $1 and status = 'delivered' and delivered_at >= $2) as delivered,
              (select count(*) from client_ratings where org_id = $1 and created_at >= $2) as client_rated`,
      [org, since]
    ),
    db.one(
      `select count(*) filter (where status = 'open') as open, count(*) filter (where status = 'reviewed') as reviewed
       from gap_cards where org_id = $1`,
      [org]
    ),
    ratedPairs({ org }),
    db.query(`select id, name, active from users where org_id = $1 and role = 'manager' order by name`, [org]),
  ]);
  const people = Object.fromEntries(roleCounts.map((r) => [r.role, r.n]));
  return {
    orgName: orgRow.name,
    analysis: rows.organization(orgRow).analysis,
    people: { hr: people.hr || 0, manager: people.manager || 0, employee: people.employee || 0 },
    last90Days: {
      delivered: recent.delivered,
      clientRated: recent.client_rated,
      // The number that matters most: without client ratings there is nothing to compare.
      clientRatingRate: recent.delivered ? round(Math.min(1, recent.client_rated / recent.delivered), 3) : null,
    },
    gapCards: { open: cards.open, reviewed: cards.reviewed },
    managers: managers.map((m) => ({ id: m.id, name: m.name, active: m.active, ...summarise(pairs.filter((p) => p.manager === m.id)) })),
  };
}

// The tone check's verdict on one comment, or null if there is no comment or it is not judged yet.
function toneOf(comment, tone, confidence, disagrees) {
  if (!comment || !tone) return null;
  return { tone, confidence: round(confidence, 3), disagrees: disagrees === true };
}

// How many comments on this pair were judged, and in how many the words went against the stars.
function toneSummary(ratings) {
  const side = (key) => {
    const judged = ratings.filter((r) => r[key]);
    return { comments: judged.length, disagree: judged.filter((r) => r[key].disagrees).length };
  };
  return { manager: side('managerTone'), client: side('clientTone') };
}

// HR: one Gap Card with every rating behind it.
async function gapCardDetail(viewer, cardId) {
  const card = rows.gapCard(await db.one(`${rows.GAP_CARD_WITH_NAMES} where g.id = $1 and g.org_id = $2`, [cardId, viewer.org]));
  if (!card) return null;
  const managerId = card.manager._id;
  const employeeId = card.employee._id;
  const pairs = await ratedPairs({ org: viewer.org, manager: managerId });
  const mine = pairs.filter((p) => p.employee === employeeId);
  const rest = pairs.filter((p) => p.employee !== employeeId);
  const ratings = (
    await db.query(
      `select t.id as task_id, t.title, p.name as project, p.client_company,
              l.client_added_by_role,
              c.created_at as rated_at, m.score as manager_score, m.comment as manager_comment,
              c.score as client_score, c.comment as client_comment, c.client_name, c.client_email,
              mt.tone as manager_tone, mt.confidence as manager_tone_confidence, mt.disagrees as manager_tone_disagrees,
              ct.tone as client_tone, ct.confidence as client_tone_confidence, ct.disagrees as client_tone_disagrees
       from client_ratings c
       join manager_ratings m on m.task_id = c.task_id
       join tasks t on t.id = c.task_id
       join projects p on p.id = t.project_id
       left join rating_links l on l.id = c.link_id
       left join rating_tones mt on mt.task_id = c.task_id and mt.side = 'manager'
       left join rating_tones ct on ct.task_id = c.task_id and ct.side = 'client'
       where c.org_id = $1 and c.manager_id = $2 and c.employee_id = $3
       order by c.created_at`,
      [viewer.org, managerId, employeeId]
    )
  ).map((r) => ({
    taskId: r.task_id,
    title: r.title,
    project: r.project,
    clientCompany: r.client_company || null,
    ratedAt: r.rated_at,
    managerScore: r.manager_score,
    managerComment: r.manager_comment || null,
    clientScore: r.client_score,
    clientComment: r.client_comment || null,
    clientName: r.client_name,
    clientEmail: r.client_email,
    // D-85: a personal address, and whether the manager himself chose this contact. Read from the
    // rating link, so it stays true after HR changes the project's contact (D-89).
    clientCheck: {
      personal: isPersonal(r.client_email),
      addedByManager: r.client_added_by_role === 'manager',
    },
    managerTone: toneOf(r.manager_comment, r.manager_tone, r.manager_tone_confidence, r.manager_tone_disagrees),
    clientTone: toneOf(r.client_comment, r.client_tone, r.client_tone_confidence, r.client_tone_disagrees),
  }));
  return {
    card,
    current: {
      pair: summarise(mine),
      rest: summarise(rest),
      distinctClients: new Set(ratings.map((r) => r.clientEmail)).size,
      // Ratings from a personal address the manager chose himself: the clearest sign of a friend posing as the client.
      doubtfulClientRatings: ratings.filter((r) => r.clientCheck.personal && r.clientCheck.addedByManager).length,
      tone: toneSummary(ratings),
    },
    ratings,
  };
}

module.exports = { withRatings, employeeRecord, teamView, overview, gapCardDetail, isRevealed, ratedPairs };
