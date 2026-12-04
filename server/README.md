# FairView API

Express API for FairView: companies and people, projects and work, the blind manager rating, one-time client rating links, locked ratings, the audit log, and Gap Cards from the ML service.

## Setup

Requires Node.js 20+ (22 recommended) and a PostgreSQL database. FairView uses **Supabase** (hosted PostgreSQL); any PostgreSQL 15+ works.

```bash
cd server
npm install
cp .env.example .env        # Windows: copy .env.example .env
```

Fill in `.env` (each setting is explained in `.env.example`). The two you must set:

- `DATABASE_URL`: in the Supabase dashboard, open your project, press **Connect**, choose **Session pooler**, copy the URI and put your database password in place of `[YOUR-PASSWORD]`. (Use the Session pooler, not "Direct connection": the direct one needs IPv6, which many home and college networks don't have.) Forgot the password? **Project Settings → Database → Reset database password**.
- `JWT_SECRET`: a long random string: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

```bash
npm run migrate             # creates the tables (the server also does this when it starts)
npm run seed                # adds the demo company, if it isn't there yet
npm run dev                 # API at http://localhost:5000, health check at /api/health
```

`npm run seed -- --reset` **deletes every FairView table and its data** first, then rebuilds them and adds the demo company. (Ratings can't be deleted row by row, by design, so a reset drops the tables.)

**No database at all?** `npm run demo` starts a throw-away PostgreSQL on your computer, creates the tables, adds the demo company and starts the API on port 5000. It ignores `DATABASE_URL`, needs nothing in `.env`, and deletes everything when you stop it (Ctrl+C). PostgreSQL comes inside the `embedded-postgres` npm package, so there is nothing to install. Handy for demos and when you're offline.

### Database

- **Schema:** `db/migrations/*.sql`, applied in name order by `npm run migrate` and at server start, each once (recorded in `schema_migrations`). To change the schema, add a new numbered file; never edit one that has run.
- **Code:** `src/db/index.js` has `query()`, `one()` and `tx()` (a transaction). Every value is passed as a `$1` parameter. `src/db/rows.js` turns rows into the API's JSON.
- **Supabase security:** Supabase publishes the `public` schema through its Data API. FairView doesn't use that API, so every table has row level security on with no policies, and the API roles have no rights: only the server (which connects as the table owner) can read or write.
- **SSL:** on by default for any non-local database. Set `DATABASE_SSL=verify` and `DATABASE_CA=<path>` (Supabase: **Project Settings → Database → SSL**, download the certificate) to also check the server's certificate.
- **Free plan:** Supabase pauses a free project after a week without use. Restore it from the dashboard if the API can't connect.

### Email

Without `SMTP_URL`, emails (client rating links, invites, reminders) are printed in the terminal. With `DEV_OUTBOX=true` they also appear at `/api/dev/outbox` and on the web app's `/dev/outbox` page, so you can open the client's rating page without real email. Never set `DEV_OUTBOX` on a real server; it is ignored when `NODE_ENV=production`.

To send real email, set `SMTP_URL` to any SMTP service, for example Gmail with an app password: `smtps://you%40gmail.com:app-password@smtp.gmail.com:465`.

### Reminders

`npm run reminders` sends one reminder for each rating link that is still unused after `REMINDER_AFTER_DAYS` (default 3). Run it once a day with a scheduler (cron, Render cron job, GitHub Actions).

## Tests

```bash
npm test
```

125 tests. They start a throw-away PostgreSQL on your computer (the same one as `npm run demo`) and give each test file its own empty database, so you need no database of your own. They cover sign-up, login and invites, the full work loop, the rating links (typos, two clicks at once, expiry, resend), who can see what, company isolation, the lock through the API and inside the database, and Gap Cards with a fake ML service.

`requests.http` walks the whole loop by hand with the VS Code REST Client extension.

## API

All routes start with `/api`. "Public" routes need no login; all others need `Authorization: Bearer <token>`.

| Method and route | Who | Purpose |
| --- | --- | --- |
| POST /orgs | public | A new company signs up; creates its first HR admin |
| POST /auth/login | public | Log in |
| GET /auth/me | logged in | Who am I |
| GET, POST /public/invite/:token | public | Read an invite; choose a password |
| GET, POST /public/rate/:token | public | What the client is rating; give the rating (1-5) |
| POST /users | HR | Invite a person |
| POST /users/import | HR | Invite everyone in a CSV (`name,email,role`) |
| POST /users/:id/resend-invite | HR | New invite link |
| GET /users?role= | logged in | People in my company (HR also sees emails and status) |
| PATCH /users/:id | HR | Deactivate, reactivate, change role |
| GET, POST /projects | logged in; create: manager, HR | Projects with their client contact |
| GET /projects/:id | HR, its manager, its employees | Project and its work |
| PATCH /projects/:id/client | HR | Change the client contact (logged) |
| PATCH /projects/:id/status | its manager, HR | Close or reopen |
| GET, POST /tasks | logged in; create: manager | Work (one owner each) |
| GET /tasks/:id | HR, its manager, its employee | One piece of work with the ratings you may see |
| PATCH /tasks/:id/status | employee, manager | Start, submit, send back for rework |
| POST /tasks/:id/rating | manager | The blind rating (before delivery) |
| POST /tasks/:id/deliver | manager | Deliver; emails the client a one-time link |
| POST /tasks/:id/resend-link | manager, HR | New link; the old one stops working |
| PUT, PATCH, DELETE /ratings/client/:id, /ratings/manager/:id | nobody | Always 403, logged as blocked |
| GET /insights/record | employee | My delivered work and ratings |
| GET /insights/team | manager | My ratings vs clients', person by person |
| GET /insights/overview | HR | Client rating rate, Gap Cards, analysis status, managers |
| GET /insights/audit | HR | Audit log |
| GET /gap-cards, /gap-cards/:id | HR | Gap Cards and every rating behind one |
| POST /gap-cards/:id/review | HR | Record what HR found |
| POST /gap-cards/analyse | HR | Run the gap analysis now |
| GET /dev/outbox | development only | Emails that would have been sent |

## The rating lock

Ratings are protected twice:

1. **API:** edit and delete routes always answer 403 and write a "blocked" line to the audit log.
2. **Database:** triggers on `client_ratings`, `manager_ratings` and `audit_log` refuse every UPDATE, DELETE and TRUNCATE (error FV001), whoever sends it: our code, a script, or SQL typed into the Supabase dashboard. Other triggers refuse changes to fields that must never change, such as a task's employee or a project's manager (error FV002).

The table owner can still drop a trigger or a whole table. Only tamper-evident hashing or an outside copy would catch that.

## Folder structure

```
src/
  index.js        start: settings, database, migrations, listen
  app.js          the Express app: middleware and routes in order
  config/         settings (.env)
  db/             connection and transactions (index.js), rows -> JSON (rows.js),
                  migrations runner (migrate.js), throw-away local PostgreSQL (local.js)
  middleware/     login and role checks, rate limits, edit blocker, error handler
  routes/         one file per group of routes
  services/       workflow (rate, deliver, client rating), accounts, links, emails,
                  analysis (ML service and Gap Cards), views (who sees what)
  utils/          audit log, errors, id compare, input checks
  scripts/        seed (demo company), demo, reminders
db/
  migrations/     the schema as SQL: tables, rules, the lock triggers
tests/
  setup/          throw-away PostgreSQL for the test run
  helpers/        one database per test file, and a fake company
  unit/           no database
  integration/    the real API and SQL against the test database
```

How a request moves through these files: [../flow.md](../flow.md). Why the code is built this way: [../Decision.md](../Decision.md).
