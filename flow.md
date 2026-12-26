# FairView: How the Code Runs

This file follows the code from the moment you type a command to the moment a reply comes back: where each part starts, what runs in what order, and which function calls which. The reasons behind each choice are in [Decision.md](Decision.md).

FairView has three parts that run separately:

| Part | Folder | Language | Job |
| --- | --- | --- | --- |
| Web app | `client/` | React | The screens for HR, managers, employees, and the client's rating page |
| API | `server/` | Node.js, Express | All rules, the database, emails |
| ML service | `ml/` | Python, FastAPI | The gap analysis (z-score and Isolation Forest) |

When a route, page, middleware or file is added or moved, update this file in the same commit.

**Reading the code for the first time?** Go in this order: `server/src/index.js` → `server/src/app.js` → `server/src/middleware/auth.js` → `server/src/services/workflow.js` → `server/db/migrations/001_init.sql` (the tables and the lock) → `ml/app/analysis.py` → `client/src/App.jsx`. These explain most of FairView.

## 1. The big picture

```mermaid
flowchart LR
  browser["Browser<br/>client/ (React)"] -->|"/api/... with login token"| api["API<br/>server/ (Express)"]
  phone["Client's phone<br/>/rate/:token page"] -->|"/api/public/rate/:token"| api
  api --> db[("PostgreSQL<br/>on Supabase")]
  api -->|"POST /analyze<br/>x-api-key"| ml["ML service<br/>ml/ (FastAPI)"]
  api -->|"SMTP, or console in development"| mail["Email: rating links,<br/>invites, reminders"]
  mail -.->|"client opens the link"| phone
```

In one line: **people use the React app, the app calls the API, the API checks every rule and saves to PostgreSQL (Supabase), emails the client a one-time link when work is delivered, and asks the ML service to compare the two ratings once the client has rated.**

## 2. Entry points

| Command (run in the folder shown) | First file that runs | What happens |
| --- | --- | --- |
| `server/`: `npm start` or `npm run dev` | `src/index.js` | Starts the API on port 5000 (`dev` restarts on every save) |
| `server/`: `npm run demo` | `src/scripts/demo.js` | Starts a throw-away PostgreSQL on this computer, creates the tables and the demo company, and starts the API. No Supabase needed; all data is deleted on stop (section 13) |
| `server/`: `npm run migrate` | `src/db/migrate.js` | Applies any SQL file in `db/migrations/` not yet applied to `DATABASE_URL`, then exits (the server also does this at start) |
| `server/`: `npm run seed` | `src/scripts/seed.js` | Creates the demo company, then exits (section 13) |
| `server/`: `npm run reminders` | `src/scripts/reminders.js` | Sends one reminder per unused rating link, then exits (section 13) |
| `server/`: `npm run digest` | `src/jobs/weeklyDigest.js` | Sends the weekly client emails now, then exits (section 13, D-88) |
| `server/`: `npm test` | Jest → `tests/setup/globalSetup.js` | Starts a throw-away PostgreSQL, runs the tests (section 14) |
| `ml/`: `uvicorn app.main:app --port 8000` | `app/main.py` | Starts the ML service on port 8000; builds or loads the tone model in the background |
| Vercel (online, D-80) | `api/index.js` | Every request to `/api/*` runs the Express app in a serverless function (connects and migrates once per instance); everything else is the built React app |
| Vercel Cron Job, Mondays 03:30 UTC = 9 am India time (online, D-88) | `vercel.json` `crons` → `GET /api/jobs/weekly-digest` (`api/index.js`) | With the `CRON_SECRET` Bearer token: `routes/jobs.js` → `digests.sendDueDigests()`; otherwise 404 |
| Vercel ML project (online, D-80) | `ml/api/index.py`, `ml/vercel.json` | The build trains the tone model into `ml/.cache`; every request runs the FastAPI app |
| `e2e/`: `npx playwright test` | `playwright.config.js` | Starts the ML service, `npm run demo` and the web app's dev server, then runs the browser tests (section 14) |
| `ml/`: `python -m pytest` | `tests/*.py` | ML tests |
| `ml/`: `python -m research.dataset` | `research/dataset.py` | Reads the real ISU files in `data/raw/`, joins them (`ratings_frame()`), averages each judge's grades per performance (`pieces_frame()`), runs `analyse()` from `app/analysis.py` on every judge-skater pair (`pairs_frame()`), writes `data/pieces.csv`, `data/pairs.csv`, `data/scores.csv` |
| `ml/`: `python -m research.evaluate` | `research/evaluate.py` | Builds the same frames, scores the z-score, naive rule and Isolation Forest against the same-country label, sweeps the threshold, compares element- vs performance-level pieces, writes `reports/evaluation.md` |
| `ml/`: `python -m research.train_models` | `research/train_models.py` | Builds the eligible pairs, splits them by judge, trains Logistic Regression and Random Forest, compares every method on unseen judges, writes `reports/model_comparison.md` |
| `ml/notebooks/eda.ipynb` (Jupyter) | the notebook | Calls `research/dataset.py` to build the frames, then draws the EDA charts with matplotlib |
| `ml/`: `python -m research.sentiment` | `research/sentiment.py` | Reads the labelled text in `data/raw/sentiment/`, trains VADER (nothing to train), Naive Bayes and the logistic regression from `app/tone.py` on the same data, tests them on SST, held-out CR and the unseen UCI sentences, sweeps the confidence threshold, writes `reports/sentiment_comparison.md` |
| `ml/notebooks/sentiment.ipynb` (Jupyter) | the notebook | EDA of the tone-check data: quality, label balance, lengths, why `n't` becomes `not`, tone words |
| `client/`: `npm run dev` | `index.html` → `src/main.jsx` | Starts the web app on port 5173; `/api` calls go to port 5000 |
| `client/`: `npm run build` | `vite.config.js` | Builds the web app into `client/dist/` |
| GitHub: every push to `main` and every pull request | `.github/workflows/ci.yml` | Runs three jobs side by side: `server/` `npm ci` + `npm test`, `ml/` `pip install` + `pytest`, `client/` `npm ci` + `npm run build` (section 14) |

`server/requests.http` is not an entry point. It is a list of requests you send to a running API.

## 3. Starting the API, step by step

1. Node runs `server/src/index.js`.
2. `require('./config/env')` runs `config/env.js`: `dotenv` copies `.env` into `process.env`, and the file works out every setting (port, token lifetime, allowed websites, `APP_URL`, email, ML service address, link lifetimes and the analysis rules) and exports them with `required()`.
3. `require('./db')` loads `src/db/index.js`, which only defines `connect()`, `query()`, `one()` and `tx()`; `require('./db/migrate')` defines `migrate()`.
4. `require('./app')` runs `src/app.js` top to bottom (section 4). When it finishes, every route, service and helper file is loaded.
5. `start()` runs:
   1. `required('JWT_SECRET')` stops with `Missing JWT_SECRET in .env` if it is empty.
   2. `db.connect(DATABASE_URL, { ssl })` creates a `pg` connection pool (5 s connection limit; SSL on for any non-local database). `select 1` checks the database answers.
   3. `migrate()` creates `schema_migrations` if needed and runs, in one transaction each, every file in `server/db/migrations/` that is not recorded there yet.
   4. It warns if `SMTP_URL` is empty (emails go to the console) or `ML_URL` is empty (no gap analysis).
   5. `app.listen(port)` prints `FairView API running on http://localhost:5000`.
6. If any step throws, `.catch()` prints `Could not start the server: <reason>` and exits with code 1.

Node loads each file only once and then reuses it, so `.env` is read once even though several files require `config/env.js`.

## 4. What `app.js` sets up, in order

Express checks these from top to bottom for every request.

| # | Code in `app.js` | What it does |
| --- | --- | --- |
| 1 | `app.set('trust proxy', ...)` | Only if `TRUST_PROXY` is set: reads the real client address behind a hosting proxy |
| 2 | `helmet()` | Adds standard security headers |
| 3 | `cors({ origin: corsOrigins })` | Lets only the listed websites call the API from a browser |
| 4 | `express.json({ limit: '100kb' })` | Turns a JSON body into `req.body` |
| 5 | `GET /api/health` | `{ "ok": true }`, no login |
| 6 | `/api/orgs` → `routes/orgs.js` | Company sign-up (public, rate limited) |
| 7 | `/api/auth` → `routes/auth.js` | Login (public, rate limited), "who am I", forgot/reset password, email confirmation (D-86) |
| 8 | `/api/public` → `routes/public.js` | Client rating link, weekly digest page (D-88) and invite link pages (no login, rate limited) |
| 9 | `/api/users` → `routes/users.js` | People, invites, CSV import |
| 10 | `/api/projects` → `routes/projects.js` | Projects, client contacts, rating-email setting, CSV import of work (D-87) |
| 11 | `/api/tasks` → `routes/tasks.js` | Work, status changes, manager rating, delivery, resend link |
| 12 | `/api/ratings` → `routes/ratings.js` | Only refuses edits and deletes (the lock) |
| 13 | `/api/gap-cards` → `routes/gapCards.js` | Gap Cards and "run analysis now" (HR only) |
| 14 | `/api/insights` → `routes/insights.js` | Employee record, manager team view, HR overview, audit log |
| 14a | `/api/privacy` → `routes/privacy.js` | HR erases a person's or a client's name and email (D-86) |
| 14b | `/api/digests` → `routes/digests.js` | HR sends the weekly client emails now (D-88) |
| 14c | `/api/jobs` → `routes/jobs.js` | The weekly run, for Vercel Cron Jobs only (`CRON_SECRET`; else 404) (D-88) |
| 15 | `/api/dev` → `routes/dev.js` | Only if `DEV_OUTBOX=true` and not production: the email outbox |
| 16 | 404 handler | `Not found.` |
| 17 | `errorHandler` | Every error from above ends here (section 10) |

There are no models: the tables, their rules and the lock live in the database (`server/db/migrations/001_init.sql`), and code reaches them through `src/db/index.js` with plain SQL.

## 5. Which file uses which (server)

| Layer | Files | Uses | Used by |
| --- | --- | --- | --- |
| Config | `config/env.js` | dotenv | almost everything |
| Database | `db/index.js` (`connect`, `query`, `one`, `tx`), `db/rows.js` (rows → API JSON), `db/migrate.js`, `db/local.js` (throw-away PostgreSQL) | pg, embedded-postgres (local only) | services, routes, middleware, scripts, tests |
| Middleware | `auth.js` (`requireAuth`, `requireRole`), `rateLimits.js`, `blockEdits.js`, `errorHandler.js` | jsonwebtoken, `db`, express-rate-limit, `utils/audit` | route files, `app.js` |
| Routes | `routes/*.js` | middleware, services, `db`, `db/rows`, `utils/*` | `app.js` |
| Services | `workflow.js` | `db` (transactions), `links`, `emails`, `analysis`, `utils/audit` | `routes/tasks.js`, `routes/public.js` |
| | `accounts.js` | `db`, bcryptjs, jsonwebtoken, csv-parse, `links`, `emails` | `routes/orgs.js`, `auth.js`, `users.js`, `public.js` |
| | `analysis.js` | `db`, `fetch` | `workflow.js`, `routes/gapCards.js`, `seed.js` |
| | `views.js` | `db`, `db/rows` | `routes/tasks.js`, `projects.js`, `insights.js`, `gapCards.js` |
| | `emails.js` → `mailer.js` | nodemailer (only with `SMTP_URL`), `links`, `emailLayout.js` (the HTML version of every email, D-90) | `workflow.js`, `accounts.js`, `reminders.js` |
| | `emailLayout.js` | `config/env` (`APP_URL` for the logo and Privacy link) | `emails.js`, `digests.js` |
| | `links.js` | Node `crypto`, `config/env` | `emails.js`, `workflow.js`, `accounts.js`, `seed.js` |
| Schema | `server/db/migrations/001_init.sql`: 9 tables, constraints, `lock_record` and `keep_fixed` triggers, row level security. `002_rating_tones.sql`: the tone check's results (D-77) | PostgreSQL | `db/migrate.js` |
| Utils | `audit.js`, `httpError.js`, `sameId.js`, `validate.js` | `db` (audit only) | routes, services, middleware |

## 6. The path of every request

```mermaid
flowchart TD
  req["Request arrives"] --> sec["helmet, cors, express.json"]
  sec --> path{"Which path?"}
  path -->|"/api/health"| health["{ ok: true }"]
  path -->|"/api/orgs, /api/auth/login,<br/>/api/public/..."| limit["rate limit"] --> handler
  path -->|"any other /api/... route"| auth["requireAuth: check token,<br/>load the person from the database"]
  path -->|"no match"| nf["404"]
  auth -->|"no token, bad token,<br/>deactivated"| e401["401"]
  auth -->|"ok"| role["requireRole(...)"]
  role -->|"wrong role"| e403["403"]
  role -->|"ok"| handler["Route handler: check input (validate.js),<br/>same company, ownership (sameId)"]
  handler --> svc["Service: workflow / accounts / views / analysis"]
  svc --> tx[("PostgreSQL, in a transaction<br/>when several records change")]
  svc --> reply["res.json(...)"]
  svc -.->|"after saving"| email["emails.js → mailer.js"]
  handler -.->|"throw httpError(...)"| eh["errorHandler"]
  svc -.->|"database errors:<br/>FV001 lock, FV002 fixed field,<br/>23505 duplicate..."| eh
```

- **`requireAuth`** reads `Authorization: Bearer <token>`, runs `jwt.verify(token, JWT_SECRET)`, then `select id, org_id, role, active, name from users where id = $1`. If the person is missing or deactivated: 401. Otherwise it sets `req.user = { id, org, role, name }`. Loading the person every time means a deactivation or role change works on the very next request.
- **Company filter:** every handler puts `org_id = <req.user.org>` into its SQL. A record from another company is simply not found (404).
- **`requireRole('hr')`** answers 403 for any other role. The routers for users, projects, tasks, ratings and insights start with `router.use(requireAuth)`; `gapCards.js` starts with `router.use(requireAuth, requireRole('hr'))`.
- **Handlers are `async`.** A thrown error goes straight to `errorHandler` (Express 5 does this), so routes have no `try/catch`.

## 7. The core loop

```mermaid
sequenceDiagram
  participant E as Employee (Priya)
  participant M as Manager (Rahul)
  participant API as API
  participant DB as PostgreSQL
  participant C as Client (Mark)
  participant ML as ML service
  M->>API: POST /api/tasks (one owner)
  E->>API: PATCH /api/tasks/:id/status in_progress, then submitted
  M->>API: POST /api/tasks/:id/rating (blind, 1-5)
  API->>DB: transaction: ManagerRating + audit
  M->>API: POST /api/tasks/:id/deliver
  API->>DB: transaction: task delivered + RatingLink + audit
  API-->>C: email with /rate/<id>.<signature>
  C->>API: GET /api/public/rate/:token (what to rate)
  C->>API: POST /api/public/rate/:token (stars)
  API->>DB: transaction: use up link + ClientRating + audit
  API-->>ML: 3 seconds later: POST /analyze (all pairs)
  ML-->>API: z-score and pattern score per pair
  API->>DB: create or refresh Gap Cards
```

In the web app, the manager's "Rate and send to client" button makes the rating call and then the delivery call.

## 8. Route by route: which function calls which

Left: what runs. Right: the reply if that step fails.

### Accounts

```
POST /api/orgs  (public)                         routes/orgs.js
→ validate: orgName, name, email, password       400
→ accounts.signupOrganization()
    acceptTerms !== true?                        400 (D-86)
    bcrypt.hash(password, 10)
    transaction: User.exists(email)?             409 email already used
                 insert organizations, insert users (role hr, email_verified_at null,
                 verify_nonce, terms_accepted_at, terms_version), audit 'org.create'
    emails.sendEmailCheck() → /verify/<signed link>
→ 201 { token, user (emailVerified false), emailSent }

Until the link is used, requireVerified refuses POST /api/users, /users/import,
/users/:id/resend-invite and POST /api/projects with 403. Everyone else is verified:
the column defaults to now(), and invited people prove their email with the invite link.

POST /api/auth/verify  { token }  (public)       links.matches('verify', token, verify_nonce)?  404
→ email_verified_at = now(), verify_nonce = null, audit 'user.email.verify'   (already verified: 200)
POST /api/auth/verify/resend  (logged in)        new verify_nonce (old link dies), email again

POST /api/auth/forgot  { email }  (public, 5 per 15 min)
→ active user with a password, not erased?       new reset_nonce, expires in 1 hour, audit, email /reset/<signed link>
→ 200, the same message whether or not the email exists (no account discovery)
GET  /api/auth/reset/:token                      404 bad/used · 410 expired · 403 deactivated → { email }
POST /api/auth/reset  { token, password }        same checks, then password_hash, password_changed_at = now(),
                                                 reset_nonce = null (update only if the nonce still matches: once)
→ 200 { token, user }. requireAuth now refuses any token with iat < password_changed_at (401):
  a reset logs out every other session.

POST /api/auth/login  (public)                   routes/auth.js
→ email and password are text?                   400
→ accounts.login()
    select * from users where email = $1
    bcrypt.compare(password, hash or DUMMY_HASH) (always runs, same timing)
    no user, no password yet, wrong password     401 Wrong email or password.
    deactivated                                  403
    jwt.sign({ sub }, JWT_SECRET, { expiresIn })
→ 200 { token, user }

GET  /api/auth/me                                requireAuth → User + Organization → 200

POST /api/users  (HR)                            routes/users.js
→ validate name, email, role                     400
→ accounts.inviteUser(): User.create with inviteNonce + expiry (7 days)
                                                 409 email already used
    audit 'user.invite', then emails.sendInvite() → links.inviteUrl(id, nonce)
→ 201 { user, emailSent }

POST /api/users/import  (HR, text/csv)           → accounts.importUsers(): csv-parse, then
                                                   inviteUser() per row; errors kept per line
→ 201 { created, errors }
POST /api/users/:id/resend-invite  (HR)          → accounts.resendInvite(): new nonce (old link dies), email
GET  /api/users?role=                            HR: emails, active, joined. Others: names and roles
PATCH /api/users/:id  (HR) { active?, role? }    not yourself → 409; audit 'user.update'

GET  /api/public/invite/:token                   → accounts.describeInvite() → findInvitedUser():
                                                   links.matches('invite', token, user.inviteNonce)
POST /api/public/invite/:token { password }      → accounts.acceptInvite(): set hash, remove nonce
                                                   (conditional update: works once) → { token, user }
```

### Projects and work

```
POST /api/projects  (manager, or HR with managerId)
→ checkClient(): name, email; email of a FairView user?   400
                on the company's own domain (a user's, personal domains aside)?   400 (D-85)
→ insert with client_added_by_role = the caller's role ('hr' | 'manager')
→ Project.create, audit 'project.create'                  → 201
GET  /api/projects                     HR all · manager his own · employee projects with her work
                                       (+ task counts; employees never see the client email)
GET  /api/projects/:id                 project + its tasks via views.withRatings()   403 / 404
                                       + waitingForDigest (manager and HR): digests.waitingCount()
PATCH /api/projects/:id/client  (HR)   checkClient(), audit with old -> new email, client_added_by_role = 'hr'
                                       HR (only) gets client.check { personal, addedBy } on every project reply (D-85)
PATCH /api/projects/:id/status         'active' | 'closed', project's manager or HR
PATCH /api/projects/:id/client-emails  'each' | 'weekly', project's manager or HR, audit 'project.client_emails' (D-88)
                                       (POST /api/projects also takes clientEmails; the API default is 'each',
                                        the web app's form starts on 'weekly')

POST /api/projects/:id/tasks/import  (the project's manager) text/csv    (D-87)
→ taskImport.importTasks()
    project in my company? mine? active?                 404 / 403 / 409
    readCsv(): csv-parse; findColumns() picks title|summary|task, assignee|employee|email|owner, description|details
               no title or assignee header / no rows / > 500 rows   400
    every line: title, assignee = active employee by email, or by full name if only one has it,
                not already on the project, not twice in the file
    any line wrong → 200 { created: [], errors: [{ line, error }] }  (nothing added)
    else one transaction: insert every task + audit 'task.create' "(CSV import)"  → 201 { created, errors: [] }

POST /api/tasks  (manager)                       routes/tasks.js
→ Project in my company? mine? active?           404 / 403 / 409
→ User is an active employee in my company?      400
→ Task.create, audit 'task.create'               → 201

GET  /api/tasks?status=&projectId=     employee her work · manager his · HR all
                                       → views.withRatings(tasks, req.user)
GET  /api/tasks/:id                    HR, its manager or its employee     403 / 404

PATCH /api/tasks/:id/status { status, submission }
  employee: assigned → in_progress → submitted (submission required)     409 / 400
  manager:  submitted → in_progress, only while ManagerRating doesn't exist  409
→ update tasks ... where id = $1 and status = <old status> (0 rows → someone changed it: 409), audit

POST /api/tasks/:id/rating  (manager) { score, comment }
→ validate.stars(score)                                   400
→ workflow.rateAsManager(): transaction
    loadOwnTask() (my company, my task)                   404 / 403
    status is 'submitted'?                                409
    ManagerRating.exists?                                 409 already rated
    ManagerRating.create, audit 'rating.manager.create'   → 201

POST /api/tasks/:id/deliver  (manager)
→ workflow.deliverTask(): transaction
    loadOwnTask(), status 'submitted'?                    409
    ManagerRating.exists?                                 409 Rate this work before delivering it.
    RatingLink.create (client from the project, expires in 14 days; 21 on a 'weekly' project)
    task: status 'delivered', deliveredAt, ratingWindowEndsAt
    audit 'task.deliver'
  'each' project, after saving: emails.sendRatingLink(link, 'request') → links.ratingUrl(linkId) → mailer.sendMail()
→ 200 { task, emailSent }
  'weekly' project: nothing is sent (sent_at stays empty)  → 200 { task, emailSent: false, waitingForDigest: true }

POST /api/tasks/:id/resend-link  (task's manager or HR)
→ workflow.resendRatingLink(): transaction
    delivered? client not rated yet? fewer than 3 links?  409
    revoke unused links, RatingLink.create, new ratingWindowEndsAt, audit
  after saving: email the new link
```

### The client's rating (no login)

```
GET  /api/public/rate/:token
→ workflow.describeRatingLink()
    links.idFromToken() + links.matches('rate', token)    404 not valid
    one query joining rating_links, organizations, projects, tasks, users
→ 200 { state: ready | used | replaced | expired, taskTitle, employeeName, ... }
  (never the manager's score)

POST /api/public/rate/:token { score, comment }
→ validate.stars(score), validate.text(comment)           400 (link NOT used up)
→ workflow.submitClientRating(): transaction
    token genuine?                                         404
    used? replaced? expired?                               409 / 410 / 410
    update rating_links set used_at = now() where id = $1 and used_at is null and revoked_at is null
      0 rows → someone was faster                         409
    insert client_ratings (manager and employee copied from the task)
    audit 'rating.client.create' by 'client <email>'
  after saving: analysis.schedule(org)
→ 201 { ok, score }
```

### The weekly client digest (D-88)

```
Vercel Cron Job (Mon 03:30 UTC) → GET /api/jobs/weekly-digest, Authorization: Bearer CRON_SECRET  (else 404)
POST /api/digests/send  (HR, own company only)                → same function, audit 'digest.send_now'
→ digests.sendDueDigests({ orgId? })
    collect(): rating_links waiting = not sent, no digest, unused, not revoked, not expired
               grouped by (company, client email); per group, one transaction:
                 insert rating_digests (expires = the latest link's)
                 update rating_links set digest_id ... where still waiting   (0 rows → another run took them: delete the digest)
                 audit 'digest.create' by 'weekly digest'
    every digest with sent_at empty (new, or failed before) → sendDigest():
        claim it: sending_at = now()   (another run has it → skipped, D-89)
        mailer.sendMail(digestEmail()): the list of work + links.digestUrl(id)
        ok → digest.sent_at and its links' sent_at = now()   (fails → stays empty, tried next run)
→ { created, sent, pending }

GET /api/public/digest/:token
→ digests.describeDigest(): links.matches('digest', token)?      404
    each link of the digest: state ready | rated | replaced | expired,
    token = links.sign('rate', linkId) only while 'ready', score only when 'rated'
→ the page (client/src/pages/Digest.jsx) rates each piece with POST /api/public/rate/:token (above)
```

### The lock

```
PUT | PATCH | DELETE  /api/ratings/client/:id  or  /api/ratings/manager/:id
→ requireAuth                                    401 if not logged in (nothing logged)
→ blockEdits('ClientRating' | 'ManagerRating'): audit outcome 'blocked'
→ 403 ... records are locked and cannot be changed or deleted.
```

### Insights and Gap Cards

```
GET /api/insights/record   (employee)  views.employeeRecord(): her delivered work + withRatings + averages
GET /api/insights/team     (manager)   views.teamView(): ratedPairs({ manager: me }) → summarise() per person
GET /api/insights/overview (HR)        views.overview(): people by role, last 90 days delivered vs
                                       client-rated, open/reviewed cards, analysis status, per manager
GET /api/insights/audit    (HR)        AuditLog newest first, ?outcome=blocked, ?entity=, ?before=

GET  /api/gap-cards?status=open|reviewed   (HR)  sorted by |z|, then pattern score
GET  /api/gap-cards/:id                    (HR)  views.gapCardDetail(): card + every rating behind it
                                                 + the manager's other employees for comparison
POST /api/gap-cards/:id/review             (HR)  outcome + note, once        409 if already reviewed
POST /api/gap-cards/analyse                (HR)  analysis.runAnalysis() now
```

### Erasure (D-86)

```
POST /api/privacy/erase-person { userId }  (HR)   routes/privacy.js → erasure.erasePerson()
→ not in my company 404 · myself 409 · already erased 409 · still active 409 (deactivate first)
→ transaction with set_config('fairview.erase', 'on', true):
    users: name 'Erased person', email erased-<id>@erased.invalid, password and every nonce null, erased_at
    audit_log: the old email replaced by [erased] in every detail of the company; the name in the
               'Assigned to ...' lines of this person's own tasks becomes 'Erased person' (D-89)
→ audit 'privacy.erase.person' (names no one)

POST /api/privacy/client/preview { email }        projects, ratings and links that carry this email
POST /api/privacy/erase-client { email }  (HR)    nothing found 404 · still the contact of an active project 409
→ same transaction flag: projects, rating_links (unused ones also revoked), client_ratings and audit_log get
  'Erased client' and one placeholder email per client (so distinct-client counts stay right);
  audit_log.actor_label 'client <email>' becomes 'Erased client' (D-89)
```

In the database (`004_account_basics.sql`, `006_erasure_flags_digest.sql`): `lock_record()` and `keep_fixed()` allow an UPDATE only while
`fairview.erase` is on, and then only of `erasable_columns(table)`: client_name, client_email (client_ratings,
rating_links), detail and actor_label (audit_log). A score, a comment, a date, any DELETE or TRUNCATE is still refused.

## 9. Who sees which rating (`views.withRatings`)

For each task it loads the `ManagerRating` and `ClientRating` and adds:

```
ratings: { managerDone, clientDone, revealed, manager: {...} | null, client: {...} | null }

revealed = the client has rated  OR  ratingWindowEndsAt has passed

HR                 → both, always (and the client's email)
the task's manager → both (the client's exists only after his own)
the employee       → both only if revealed; before that just managerDone / clientDone
```

## 10. Inside a database call, and how errors travel

**Creating a rating:** `t.one('insert into client_ratings ... returning *', [...])` inside `db.tx()` → PostgreSQL checks the score (`check (score between 1 and 5)`; `smallint` refuses 3.5), the references, and `unique (task_id)` (a second rating gives error 23505) → `rows.rating()` turns the row into the API's JSON.

**Changing a rating**, from anywhere (our code, a script, the Supabase SQL editor): any UPDATE, DELETE or TRUNCATE on `client_ratings`, `manager_ratings` or `audit_log` fires the `lock_record` trigger, which raises error **FV001**. Changing a fixed field (a task's employee, a project's manager, a Gap Card's snapshot...) fires `keep_fixed`, which raises **FV002**. No route does either; the API refuses edits earlier (`blockEdits`), and the triggers are the guarantee.

**Time limits (D-76):** the pool gives up opening a connection after 5 s and waiting for a query's answer after 15 s (`queryTimeout`; `npm run seed` and `npm run migrate` allow 120 s). It also drops connections unused for 30 s and turns on TCP keep-alive, so a connection that died quietly is noticed instead of hanging. In the browser, `api()` stops any request after 30 s and shows "The server took too long to answer."

**A transaction:** `db.tx(fn)` takes one connection from the pool, sends `begin`, runs `fn(t)`, then `commit`. If anything throws, it sends `rollback`, so none of the steps are saved, and passes the error on.

```
throw httpError(409, '...')   or a database error
      │  Express 5 catches it
      ▼
errorHandler(err)
  FV001 (locked record)  → 403        FV002 (fixed field) → 409
  23505 (duplicate)      → 409 (email: "An account with this email already exists.")
  23514 (check rule)     → 400        23503 (missing reference) → 400      22P02 (bad format) → 400
  bad JSON body          → 400        body too large → 413
  no answer in time      → 503 "The database did not answer in time. Please try again."
  err.status < 500       → that status and message (httpError)
  anything else          → 500 "Something went wrong on the server." (details only in the console)
```

## 11. Gap analysis: API → ML service → Gap Cards

```
analysis.schedule(org)          after each client rating; waits 3 s so a burst gives one run
  └─ runAnalysis(org)           also called by POST /api/gap-cards/analyse and the seed
       ├─ ML_URL empty?         save status 'disabled', stop
       ├─ collectPairs(org)     client_ratings joined with manager_ratings on the same task_id
       ├─ callMlService(pairs)  POST ML_URL/analyze, header x-api-key, 20 s timeout
       ├─ applyResults(org, results)
       │     for each eligible pair:
       │       open card exists?   → refresh card.latest
       │       flagged, no open card, and (never carded or ≥ 5 new ratings since the last card)
       │                           → insert gap_cards (snapshot = latest = stats)
       │                             on conflict (one open card per pair) do nothing; audit 'gapcard.create'
       ├─ update organizations set analysis_last_run_at, _status ok|failed, _pairs_analysed | _error
       └─ updateTones(org)      only after a successful run; never throws (D-77)
             commentsWithoutTone(org)   manager and client comments with no rating_tones row, oldest first, up to 2,000
             POST ML_URL/tone {comments: [{id: 'manager:<task id>', text, stars}]}
               503 (model still loading) → {status: 'loading'}, try on the next run
               other error              → {status: 'failed'}, logged; the gap analysis result stands
             insert rating_tones (tone, confidence, disagrees, model) from jsonb_to_recordset,
               on conflict (task_id, side) do nothing
```

On the ML side (`ml/app/main.py`), FastAPI's built-in telemetry is switched off: on Vercel it wrapped every request and crashed it with a 500 before our code ran (D-83). FastAPI is pinned to an exact version in `ml/requirements.txt`.

The tone check is shown only on the HR Gap Card: `views.gapCardDetail()` left-joins `rating_tones` for each rating (`managerTone`, `clientTone`) and counts them (`current.tone`); `GapCards.jsx` shows the count (`ToneSummary`) and a note after each disagreeing comment (`ToneNote`). No manager or employee view reads `rating_tones`.

Inside the ML service (`ml/app/`):

```
main.py   POST /analyze
  ├─ check_api_key()            if ML_API_KEY is set, x-api-key must match → else 401
  ├─ AnalyzeRequest (pydantic)  scores 1-5, no unknown fields → else 422
  └─ analysis.analyse(pairs, settings)
       ├─ group by (manager, employee); gap = manager stars - client stars
       ├─ _z_scores()
       │     _z_round(excluded = {})          z for every pair with ≥ minPair, vs the manager's
       │        └─ gap_z(own, rest)           other employees (≥ minRest); spread floor 0.5
       │     up to 3 rounds: leave out each manager's most extreme flagged pair, _z_round() again
       ├─ build one result per pair: n, averages, meanGap, restN, restMeanGap, z,
       │     eligible, flagged (|z| ≥ threshold, default 2.5), direction
       └─ _add_pattern_scores()               ≥ 6 pairs: IsolationForest on 6 features per pair,
                                              patternScore = -score_samples (0..1, ~0.5 ordinary)
```

```
main.py   start-up (lifespan) → tone.MODEL.start(): a background thread loads the model from
          ml/.cache/tone-<hash>.joblib, or trains it (~20 s) and saves it there. The hash covers
          the training files, tone.py and the scikit-learn version, so any change retrains.
main.py   GET /health → toneModel: loading | ready | failed
main.py   POST /tone
  ├─ check_api_key()
  ├─ ToneRequest (pydantic)     up to 5,000 comments, 1-1,000 characters, stars 1-5 → else 422
  ├─ model not ready?           503 "still loading" (or 500 if building it failed)
  └─ tone.MODEL.judge([(text, stars)])
       ├─ pipeline: normalise() (lower-case, n't → not, split punctuation)
       │            → TfidfVectorizer(words + word pairs) → LogisticRegression (3 classes)
       ├─ tone = most likely of negative / neutral / positive, with its probability
       └─ disagrees(stars, probabilities): stars ≥ 4 and negative ≥ 0.8, or stars ≤ 2 and positive ≥ 0.8
```

## 12. The web app (`client/`)

```
index.html → src/main.jsx
  └─ BrowserRouter → AuthProvider (lib/auth.jsx) → ToastProvider → App (src/App.jsx)

AuthProvider on start: token in localStorage? → api('/auth/me') → user, or log out
lib/api.js  api(path, options): fetch(VITE_API_URL + '/api' + path) with the token;
            a non-OK reply throws an Error with the API's own message; a 401 logs out
lib/useApi.js  useApi(path): { data, error, loading, reload } for each page
```

| Address | Who | Page file | API calls |
| --- | --- | --- | --- |
| `/` | anyone not logged in (logged in: sent to their own page) | `pages/Landing.jsx` (D-82); the logo and "Back to home" on `/login`, `/signup` and the invite page lead back here (D-84) | none |
| `/login`, `/signup` | anyone | `pages/Auth.jsx` | `POST /auth/login`, `POST /orgs` |
| `/invite/:token` | invited person | `pages/Auth.jsx` | `GET`, `POST /public/invite/:token` |
| `/rate/:token` | the client | `pages/Rate.jsx` | `GET`, `POST /public/rate/:token` |
| `/digest/:token` | the client (weekly email, D-88) | `pages/Digest.jsx` | `GET /public/digest/:token`, then `POST /public/rate/:token` per piece |
| `/dev/outbox` | development only | `pages/DevOutbox.jsx` | `GET /dev/outbox` |
| `/work` | employee | `pages/employee/MyWork.jsx` | `GET /tasks`, `PATCH /tasks/:id/status` |
| `/record` | employee | `pages/employee/MyRecord.jsx` | `GET /insights/record` |
| `/review` | manager | `pages/manager/Review.jsx` | `GET /tasks`, `POST /tasks/:id/rating` then `/deliver`, `PATCH .../status`, `POST .../resend-link` |
| `/team` | manager | `pages/manager/Team.jsx` | `GET /insights/team` |
| `/projects`, `/projects/:id` | manager, HR (employee: own) | `pages/Projects.jsx` | `GET/POST /projects`, `POST /tasks`, `PATCH /projects/:id/client`, `.../status`, `.../client-emails`, `POST /projects/:id/tasks/import`, HR: `POST /digests/send` |
| `/hr` | HR | `pages/hr/Overview.jsx` | `GET /insights/overview`, `POST /gap-cards/analyse` |
| `/hr/gap-cards`, `/hr/gap-cards/:id` | HR | `pages/hr/GapCards.jsx` (loaded on demand, has the chart) | `GET /gap-cards`, `GET /gap-cards/:id`, `POST .../review` |
| `/hr/people` | HR | `pages/hr/People.jsx` | `GET/POST /users`, `POST /users/import`, `PATCH /users/:id`, `POST .../resend-invite` |
| `/hr/audit` | HR | `pages/hr/Audit.jsx` | `GET /insights/audit` |
| `/hr/privacy` | HR | `pages/hr/Privacy.jsx` (D-86) | `GET /users`, `POST /privacy/erase-person`, `POST /privacy/client/preview`, `POST /privacy/erase-client` |
| `/forgot`, `/reset/:token`, `/verify/:token` | anyone | `pages/Auth.jsx` (D-86) | `POST /auth/forgot`, `GET`/`POST /auth/reset`, `POST /auth/verify` |
| `/privacy`, `/terms` | anyone | `pages/Legal.jsx` (D-86; version date = `TERMS_VERSION` on the server) | none |

`Private` in `App.jsx` sends people who are not logged in to `/login`, and people with the wrong role to their own home page (`homeFor(role)` in `lib/auth.jsx`). Shared pieces: `components/Layout.jsx` (menu by role, and `Logo`: the manager's square and the client's circle overlapping, D-81; `public/favicon.svg` is the same mark), `Pair.jsx` (the manager square and client ring on one 1-5 scale), `Stars.jsx` (star picker), `ui.jsx` (buttons, fields, rows, and a dialog that only reports a close when the `<dialog>` is really shut, so React's dev double-mount can't close it the moment it opens: D-75), `Toast.jsx`.

## 13. Scripts

```
npm run seed [-- --reset]                        src/scripts/seed.js  (main → seedDemo)
→ db.connect(DATABASE_URL) → migrate()
→ --reset: drop every FairView table (locked rows can't be deleted any other way), then migrate() again
→ demo company exists already? stop
→ create org, HR, 2 managers, 8 employees (1 still invited), 4 projects (ids made in code with randomUUID)
→ build 6 months of work with a fixed random seed (biases planted for Priya and Arjun)
→ insertMany(): multi-row inserts with the dates given explicitly, so the old dates stay
→ print logins and 3 open client rating links → runAnalysis() if ML_URL is set

npm run demo                                     src/scripts/demo.js
→ dotenv reads .env, then startLocalPostgres() (src/db/local.js) starts PostgreSQL 17 on a free port, in a temp folder
→ DATABASE_URL set to it (wins over .env); JWT_SECRET made up if missing; DEV_OUTBOX on
→ only now require db, migrate, seed.js (seedDemo), app.js and config/env, so they read those settings
→ db.connect → migrate() → seedDemo() → app.listen(port)
→ Ctrl+C: close the server and the pool, stop PostgreSQL, delete the temp folder (everything is gone)

npm run migrate                                  src/db/migrate.js
→ db.connect(DATABASE_URL) → migrate(): every new file in server/db/migrations, each in a transaction

npm run reminders                                src/scripts/reminders.js  (run once a day)
→ select rating_links: unused, not revoked, not reminded, not expired, sent > 3 days ago, not in a digest (D-88)
→ emails.sendRatingLink(link, 'reminder') for each → sets reminded_at

npm run digest                                   src/jobs/weeklyDigest.js  (D-88; online a Vercel Cron Job runs it)
→ db.connect(DATABASE_URL) → migrate() → digests.sendDueDigests() for every company → print counts
```

## 14. Tests

**API (`server/`, Jest):**

1. `tests/setup/globalSetup.js` starts one throw-away PostgreSQL (`src/db/local.js`) and puts its address in `PG_TEST_ADMIN_URL`.
2. Before each test file, `tests/setup/env.js` sets a test secret, turns off rate limits and automatic analysis, and empties `SMTP_URL` and `ML_URL`.
3. Each integration file calls `tests/helpers/db.js` `connect()`: `create database fv_test_<random>`, connect to it, `migrate()`. `disconnect()` drops it. `sql()` / `sqlOne()` let a test check what was saved.
4. `tests/helpers/fixtures.js` builds a company (`makeCompany`), signs tokens (`auth`), calls the real API through Supertest (`api.get/post/...`), reads links from the in-memory outbox (`lastEmailTo`, `tokenFrom`), and walks a piece of work to any stage (`workTo`).

| File | Checks |
| --- | --- |
| `integration/locks.test.js` | Inside PostgreSQL: update, delete and truncate on the 3 locked tables give FV001; fixed fields give FV002; scores outside 1-5, 3.5 stars and a second rating are refused |
| `unit/links.test.js`, `unit/validate.test.js` | Signed links and input checks |
| `unit/emailDesign.test.js` | Designed emails (D-90): typed text is escaped, each star opens the signed link with its score, the plain-text version stays, why-you-got-this footer |
| `integration/accounts.test.js` | Sign-up, login, tokens, invites, CSV import, deactivation |
| `integration/workflow.test.js` | The whole loop, blind rating, links (typos, two clicks, expiry, resend) and audit |
| `integration/visibility.test.js` | Who sees what, company isolation, the lock through the API and the database |
| `integration/analysis.test.js` | Gap Cards with a fake ML service, re-flag rule, failures, overview numbers |
| `integration/tones.test.js` | The tone check with a fake ML service: 503 and failures never break the gap analysis, each comment is judged once, HR sees tones on the Gap Card, managers and employees never do |
| `integration/timeouts.test.js` | A query slower than the time limit fails with 503 instead of hanging (D-76) |
| `integration/taskImport.test.js` | CSV import (D-87): our template and a Jira export, all-or-nothing with line numbers, same file twice, a shared name, missing headers, who may import |
| `integration/digest.test.js` | Weekly digest (D-88): nothing sent on delivery, one email per client, running twice sends nothing, rating each piece on the page, forged links, "each" projects untouched, a failed email retried, HR's send-now, the cron route (secret or 404), company isolation, erasure |
| `integration/loginLimit.test.js` | With rate limits on: 25 good logins pass, the 21st failed one is blocked (D-79) |

**ML (`ml/`, pytest):** `test_analysis.py` (the method on small hand-made teams), `test_api.py` (validation and API key), `test_real_data.py` (the real ISU files join cleanly, the client view is the other judges' average, one row per performance, FairView ranks same-country pairs higher, models are tested on unseen judges), `test_tone.py` (`n't` becomes `not`, the disagree rule, 503 while loading, the real model on clear praise and criticism, input limits).

**Browser (`e2e/`, Playwright, D-78):** `npx playwright test` reads `e2e/playwright.config.js`, which starts three servers in order and waits for each: the ML service (`/health`), `npm run demo` in `server/` (a throw-away PostgreSQL with the demo company; `SMTP_URL` empty so emails go to the dev outbox) and the Vite **dev** server (React StrictMode on, as in development). `tests/loop.spec.js` then runs 8 tests in order on one browser: dialogs stay open (D-75), manager creates a project and work, employee starts and submits, manager rates and sends (the rating link is read from `GET /api/dev/outbox`), client rates once, employee sees both ratings, HR's Gap Card shows the tone note (it presses "Run analysis now" until the ML service's tone model is ready), HR's dialogs and the audit log. `tests/pilot.spec.js` then runs 4 more (D-87, D-88): a weekly project and a CSV import (a bad file adds nothing, the fixed one adds both), two people submit and the manager delivers (nothing reaches the client yet), HR presses "Send weekly emails now" (exactly one email), and the client rates both pieces on the digest page on a phone-sized screen.

**On GitHub (`.github/workflows/ci.yml`):** the same commands run on every push to `main` and on every pull request, in four parallel jobs (API tests, ML tests, web app build, browser tests). `npm ci` installs PostgreSQL itself (the `embedded-postgres` package), so the API tests need no database service. A failing job turns the README's CI badge red.
