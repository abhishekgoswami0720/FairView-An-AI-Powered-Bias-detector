# FairView: Decision Log

This file records every meaningful decision made while writing FairView's code: what was chosen, why, what else was possible, and what we gave up. The synopsis promises that "each decision and its reason will be recorded and shared with the mentor". This file is that record.

**Rules for this file**

1. Every code change that involves a real choice (a library, a rule, a trade-off) gets an entry here in the same commit.
2. Old entries are never deleted. If a decision changes, mark the old entry **Replaced by D-xx** and add a new one.
3. Entries D-01 to D-33 were written on 17 Nov 2026, after the first backend was built (22 Oct 2026). They were rebuilt from the code, its comments, the synopsis and our design notes. Entries from D-34 on were written at the time of the change.

**Status:** Done = in the code · Planned = agreed in the synopsis, not built yet · Proposed = suggested, waiting for a yes · Replaced = no longer true

How code moves between files is explained in [flow.md](flow.md).

## Index

| ID | Decision | Status |
| --- | --- | --- |
| D-01 | Node.js + Express 5 for the API | Done |
| D-02 | MongoDB with Mongoose | Replaced by D-72 |
| D-03 | JWT login tokens, not sessions | Done (trade-off fixed by D-40) |
| D-04 | bcryptjs for password hashing | Done |
| D-05 | Settings in `.env`, loaded by dotenv | Done |
| D-06 | CORS: one allowed website | Done |
| D-07 | Jest + Supertest for tests, nodemon for development | Done |
| D-08 | Folder layout by kind of code | Done |
| D-09 | `app.js` builds the app, `index.js` starts it | Done |
| D-10 | One error handler and an `httpError` helper | Done |
| D-11 | `sameId` helper to compare ids | Done |
| D-12 | Ratings and the audit log are write-once | Done |
| D-13 | The lock lives in two layers: API and model | Replaced by D-73 |
| D-14 | `lockRecord` blocks every update and delete operation | Replaced by D-73 |
| D-15 | Lock check also runs at `validate`, not only `save` | Replaced by D-73 |
| D-16 | Blocked edit attempts are written to the audit log | Done |
| D-17 | Blind manager rating: rate every task before delivery | Replaced by D-37 |
| D-18 | Status flows that only move forward | Replaced by D-38 |
| D-19 | Work share is fixed at creation and capped at 100% | Replaced by D-36 |
| D-20 | Who owns a project or task can never change | Done |
| D-21 | Client rates the whole project, manager rates each task | Replaced by D-34 |
| D-22 | Unique indexes stop double rating | Done |
| D-23 | No public sign-up; only HR creates accounts | Replaced by D-44 |
| D-24 | Role check on every route, ownership check inside it | Done |
| D-25 | Same error for unknown email and wrong password | Done (timing gap fixed by D-43) |
| D-26 | Who can see which rating | Replaced by D-45 |
| D-27 | Every important action goes into the audit log | Done (now in the same transaction, D-39) |
| D-28 | No database transactions | Replaced by D-39 |
| D-29 | Fail fast at startup | Done |
| D-30 | Demo accounts from a seed script | Replaced by D-50 |
| D-31 | Tests run without a database | Replaced by D-49 |
| D-32 | `validate()` instead of `validateSync()` in tests | Done |
| D-33 | `requests.http` passes tokens and ids along by itself | Done (rewritten for version 2) |
| D-34 | Client rates each piece of work; 1 to 5 stars on both sides | Done |
| D-35 | ManagerAssessment renamed ManagerRating | Done |
| D-36 | One owner per piece of work; work share removed | Done |
| D-37 | Blind rating per piece: rate, deliver, then the client rates | Done |
| D-38 | New status flows; "rated" is never stored | Done |
| D-39 | Transactions for multi-step writes; replica set required | Replaced by D-72 |
| D-40 | The person is loaded from the database on every request | Done |
| D-41 | Many companies from day one | Done |
| D-42 | Clients rate through a signed one-time link | Done |
| D-43 | Login timing guard, rate limits and security headers | Done |
| D-44 | Company sign-up and invites | Done |
| D-45 | Ratings shown to the employee only when both are in | Done |
| D-46 | Rules for the client contact | Done |
| D-47 | Email through any SMTP service, console otherwise | Done |
| D-48 | Input checks instead of Mongoose's sanitizeFilter | Replaced by D-72 |
| D-49 | Tests against a real MongoDB replica set | Replaced by D-74 |
| D-50 | Demo company with planted biases | Done |
| D-51 | How the gap analysis runs | Done |
| D-52 | z-score method and threshold 2.5 | Done |
| D-53 | Isolation Forest only ranks cards | Done |
| D-54 | ML service contract and API key | Done |
| D-55 | Synthetic evaluation of the detector | Replaced by D-70 |
| D-56 | Managers see their own comparison | Done |
| D-57 | How HR reviews a Gap Card | Done |
| D-58 | Client rating rate is HR's headline number | Done |
| D-59 | People are deactivated, never deleted | Done |
| D-60 | List limits instead of paging | Done |
| D-61 | Frontend stack and visual system | Done |
| D-62 | Login token kept in localStorage | Done |
| D-63 | "Rate and send to client" in one step | Done |
| D-64 | The client's page is built for 10 seconds on a phone | Done |
| D-65 | `npm run demo`: a temporary database, no Atlas needed | Replaced by D-74 |
| D-66 | Every test runs on GitHub Actions on every push | Done |
| D-67 | The synthetic dataset is saved as two documented CSV files | Replaced by D-70 |
| D-68 | An EDA notebook, committed with its outputs | Done (rebuilt on real data, D-70) |
| D-69 | Supervised models are trained as a benchmark, not shipped | Done (rebuilt on real data, D-70) |
| D-70 | Real judging data replaces the synthetic data | Done |
| D-71 | One piece of work is one independent judgement | Done |
| D-72 | PostgreSQL on Supabase replaces MongoDB | Done |
| D-73 | The database itself refuses changes to locked records and fixed fields | Done |
| D-74 | Tests and the demo run on a throw-away real PostgreSQL | Done |
| D-75 | Dialogs ignore the late close event from React's dev double-mount | Done |
| D-76 | Time limits on database queries and browser requests | Done |
| D-77 | Tone check: do a comment's words match its stars? Evidence for HR only | Done |
| D-78 | Browser tests of the whole loop, on the dev servers, in CI | Done |
| D-79 | The login limit counts failed attempts only | Done |
| D-80 | Hosted on Vercel: web app and API in one project, ML service in another | Done |
| D-81 | New logo: the square and the circle overlap | Done |
| D-82 | A public front page at `/` that says what FairView is | Done |
| D-83 | ML service: FastAPI telemetry off, FastAPI pinned | Done |
| D-84 | Login and sign-up pages link back to the front page | Done |
| D-85 | The client must be a real outsider: own domain refused, personal email flagged | Done |
| D-86 | Account and legal basics: password reset, email check, consent, privacy pages, erasure | Done |
| D-87 | Import a project's work from a CSV file (our template or a Jira export), all or nothing | Done |
| D-88 | Weekly client digest: one email a week, every piece rated on one page | Done |
| D-89 | Review fixes: complete erasure, lasting client flags, no double weekly email | Done |
| D-90 | Designed emails: every email has an HTML version, with tappable stars in the rating email | Done |
| PL-01 to PL-04 | Frontend, ML service, z-score, Isolation Forest | Done (D-51 to D-61) |
| PL-05 | Sentiment check | Done as the tone check (D-77) |
| P-01 to P-04 | Changes from the Problem and USP doc | P-01 to P-03 accepted, P-04 replaced by D-36 |

---

## 1. Tech stack and libraries

### D-01 · Node.js + Express 5 for the API
- **Status:** Done · **Date:** 2026-10-22 · **Files:** `server/package.json`, `server/src/app.js`
- **Decision:** Write the backend in Node.js with Express 5.
- **Why:** Express is the most widely used Node framework and is part of the MERN stack named in the synopsis, so help for any problem is easy to find. Express 5 sends errors from `async` route code to the error handler by itself, so the routes need no `try/catch` and no extra package.
- **Instead of:** Express 4 (needs `express-async-errors` or a wrapper on every route). NestJS (a lot of structure for six route files). Fastify (faster, but speed doesn't matter at our size, and it is less familiar).
- **Trade-off accepted:** Express gives no structure of its own, so we chose our own folder layout (D-08).

### D-02 · MongoDB with Mongoose
- **Status:** Replaced by D-72 · **Date:** 2026-10-22 · **Files:** `server/src/config/db.js`, `server/src/models/*`
- **Decision:** Store data in MongoDB (free Atlas cluster or local install) through Mongoose 9.
- **Why:** Atlas is free to host. There are no table migrations to manage while the design is still changing. Mongoose gives schemas, validation and hooks, and hooks are what make the rating lock possible (D-14).
- **Instead of:** PostgreSQL (real foreign keys and easy transactions, but needs migrations and separate hosting). The plain MongoDB driver (no schemas, no validation, no hooks).
- **Trade-off accepted:** MongoDB does not check that a linked record exists. The route code checks it instead, for example that `managerId` belongs to a real manager. We also don't use transactions (D-28).

### D-03 · JWT login tokens, not sessions
- **Status:** Done (trade-off fixed by D-40) · **Date:** 2026-10-22 · **Files:** `server/src/routes/auth.js`, `server/src/middleware/auth.js`
- **Decision:** After login, the server returns a signed token (JWT) holding the user's id (`sub`) and role. The frontend sends it with every request in `Authorization: Bearer <token>`.
- **Why:** The server stores nothing about who is logged in. This works the same for a React frontend on a different port and for the Python ML service later. No session store is needed.
- **Instead of:** Server sessions with cookies (need a session store and are harder to use across ports).
- **Trade-off accepted:** A token can't be cancelled before it expires. If HR changes someone's role, the old role keeps working until the token runs out. That's why the expiry is short: 2 hours by default (`JWT_EXPIRES_IN`).

### D-04 · bcryptjs for password hashing
- **Status:** Done · **Date:** 2026-10-22 · **Files:** `server/src/routes/users.js`, `server/src/routes/auth.js`, `server/src/scripts/seed.js`
- **Decision:** Store passwords only as bcrypt hashes made with `bcryptjs`, cost factor 10.
- **Why:** bcrypt is slow on purpose, so stolen hashes are hard to crack. `bcryptjs` is plain JavaScript, so `npm install` works on any laptop. The native `bcrypt` package needs C++ build tools, which often fail on Windows.
- **Instead of:** Native `bcrypt` (faster, but install problems). `argon2` (newer and stronger, but also a native build).
- **Trade-off accepted:** `bcryptjs` is slower than the native version. With a handful of users, this doesn't matter.

### D-05 · Settings in `.env`, loaded by dotenv
- **Status:** Done · **Date:** 2026-10-22 · **Files:** `server/src/config/env.js`, `server/.env.example`, `.gitignore`
- **Decision:** Keep the database address, JWT secret, port, token expiry and allowed website in a `.env` file. `.env.example` shows what is needed, and `.env` is in `.gitignore`. dotenv runs with `quiet: true` so it doesn't print a line on every start.
- **Why:** The database password and JWT secret must never reach GitHub. One `env.js` file loads them for the server, the seed script and anything else that needs them.
- **Instead of:** Node's built-in `--env-file` flag (works too, but has to be added to every npm script).
- **Trade-off accepted:** One more dependency.

### D-06 · CORS: one allowed website
- **Status:** Done · **Date:** 2026-10-22 · **Files:** `server/src/app.js`, `server/src/config/env.js`
- **Decision:** Allow browser requests only from `CORS_ORIGIN`. The default is `http://localhost:5173`, the port Vite uses for the React app.
- **Why:** The frontend and the API run on different ports, and browsers block that unless the API allows it. Allowing only one website stops other sites from calling the API from a user's browser.
- **Trade-off accepted:** The value must be changed in `.env` when the frontend is put online.

### D-07 · Jest + Supertest for tests, nodemon for development
- **Status:** Done · **Date:** 2026-10-22 · **Files:** `server/package.json`, `server/tests/*`
- **Decision:** Jest runs the tests. Supertest sends HTTP requests straight to the Express app. nodemon restarts the server whenever a file is saved (`npm run dev`).
- **Why:** Jest has the test runner, the checks (`expect`) and mocking in one package. Supertest calls the app without starting a real server or opening a port (D-09).
- **Instead of:** Mocha + Chai + Sinon (three packages for the same job). Vitest (a better fit for Vite frontends; Jest is more common for Node APIs). `node --watch` could replace nodemon.
- **Trade-off accepted:** Jest is heavier than this project strictly needs.

## 2. Code structure

### D-08 · Folder layout by kind of code
- **Status:** Done · **Date:** 2026-10-22 · **Files:** `server/src/`
- **Decision:** One folder per kind of code: `config/`, `models/`, `middleware/`, `routes/`, `utils/`, `scripts/`.
- **Why:** Each file has one job, which makes things easy to find and test. It is the most common Express layout, so an examiner will recognise it.
- **Instead of:** One big file (hard to read and test). Folders per feature such as `projects/` and `ratings/` (good for big apps, too much for this size).
- **Trade-off accepted:** Some files are tiny; `sameId.js` is 6 lines.

### D-09 · `app.js` builds the app, `index.js` starts it
- **Status:** Done · **Date:** 2026-10-22 · **Files:** `server/src/app.js`, `server/src/index.js`
- **Decision:** `app.js` creates and exports the Express app without connecting to the database or opening a port. `index.js` connects and listens.
- **Why:** Tests import `app.js` and send requests to it with no database and no open port.
- **Trade-off accepted:** None.

### D-10 · One error handler and an `httpError` helper
- **Status:** Done · **Date:** 2026-10-22 · **Files:** `server/src/middleware/errorHandler.js`, `server/src/utils/httpError.js`
- **Decision:** Route code throws `httpError(status, message)`. `errorHandler.js` is the only place that turns errors into replies:

  | Error | Reply |
  | --- | --- |
  | Mongoose `ValidationError` | 400 with the validation messages |
  | Mongoose `CastError` (badly formed id) | 400 `Invalid <field>.` |
  | Duplicate key (code `11000`) | 409 `This already exists.` |
  | Any error with a `status` (our `httpError`, `LockedRecordError`) | That status and message |
  | Anything else | 500 with a general message; the details go to the server console only |

- **Why:** Every error reply has the same shape, `{ "error": "..." }`, so the frontend handles them in one way. Routes stay short. Internal details are never sent to the user.
- **Trade-off accepted:** The error handler has to know Mongoose's error names.

### D-11 · `sameId` helper to compare ids
- **Status:** Done · **Date:** 2026-10-22 · **Files:** `server/src/utils/sameId.js`
- **Decision:** Every "is this yours?" check uses `sameId(a, b)`, which compares the two ids as text and returns false if either is missing.
- **Why:** Ids from the database are ObjectId objects, but the id in the token is text. `===` between them is always false, which would refuse the real owner.
- **Trade-off accepted:** None.

## 3. The rating lock (the core of FairView)

### D-12 · Ratings and the audit log are write-once
- **Status:** Done (ManagerAssessment is now ManagerRating, D-35) · **Date:** 2026-10-22 · **Files:** `server/src/models/ClientRating.js`, `ManagerAssessment.js`, `AuditLog.js`
- **Decision:** Client ratings, manager ratings and audit entries can be created, but never changed or deleted, by anyone, HR included.
- **Why:** FairView only works if the client's rating is an outside check that the manager can't touch. If ratings could be edited, comparing them would prove nothing. The manager's rating is locked too, so he can't change it after he sees the client's score.
- **Trade-off accepted:** A rating given by mistake can't be fixed. This is on purpose: anything that allows fixing also allows tampering. If corrections are ever needed, they should be a new record shown next to the original, never a change to it.

### D-13 · The lock lives in two layers: API and model
- **Status:** Replaced by D-73 · **Date:** 2026-10-22 · **Files:** `server/src/middleware/blockEdits.js`, `server/src/models/lockRecord.js`
- **Decision:** (1) Every edit or delete route for ratings always answers 403 (`blockEdits`). (2) The Mongoose plugin `lockRecord` refuses every update or delete on the locked models before the request reaches the database.
- **Why:** The API layer alone is not enough. One careless route written later could change a rating. The model layer catches that.
- **Trade-off accepted:** The lock is enforced by our code, not by MongoDB. Someone with direct database access (the Atlas admin, or raw driver calls through `Model.collection`) can still change data. Stopping that needs database permissions or a chain of hashes, which is beyond a mini project. This is also written in `server/README.md`.

### D-14 · `lockRecord` blocks every update and delete operation
- **Status:** Replaced by D-73 · **Date:** 2026-10-22 · **Files:** `server/src/models/lockRecord.js`, `server/tests/locks.test.js`
- **Decision:** Hook every Mongoose operation that can change or delete existing records: `updateOne`, `updateMany`, `replaceOne`, `findOneAndUpdate`, `findOneAndReplace`, `findOneAndDelete`, `deleteOne`, `deleteMany`, `bulkWrite`, and `save()` on a record that is not new. Each hook is an `async` function that throws a `LockedRecordError`, which carries status 403.
- **Why:** Listing every operation by name means none is forgotten. Shortcuts such as `findByIdAndUpdate` and `findByIdAndDelete` run through these operations, so they are blocked too. `locks.test.js` checks all of them on all three models.
- **Trade-off accepted:** If a future Mongoose version adds a new kind of write, it has to be added to the list by hand.

### D-15 · Lock check also runs at `validate`, not only `save`
- **Status:** Replaced by D-73 · **Date:** 2026-10-22 · **Files:** `server/src/models/lockRecord.js`
- **Decision:** The "is this an edit?" check runs at `pre('validate')` as well as `pre('save')`.
- **Why:** Mongoose validates a record before its save hooks run. With only the save hook, an edit with bad data was refused by validation (400) instead of the lock (403). Now the lock always answers first. We found this while writing the tests.
- **Trade-off accepted:** None.

### D-16 · Blocked edit attempts are written to the audit log
- **Status:** Done · **Date:** 2026-10-22 · **Files:** `server/src/middleware/blockEdits.js`, `server/src/routes/ratings.js`, `server/src/routes/assessments.js`
- **Decision:** `PUT`, `PATCH` and `DELETE` routes exist for ratings only to refuse. Each writes an audit entry with outcome `blocked`, then answers 403.
- **Why:** HR can see who tried to change a rating. Without these routes the request would just get a 404, and the attempt would leave no trace.
- **Trade-off accepted:** A logged-in user could fill the audit log by sending blocked requests over and over. There is no rate limit yet (see Known gaps).

## 4. Workflow rules

### D-17 · Blind manager rating: rate every task before delivery
- **Status:** Replaced by D-37 · **Date:** 2026-10-22 · **Files:** `server/src/routes/projects.js` (deliver), `server/src/routes/assessments.js`
- **Decision:** A project can be delivered only when every task is submitted and rated by the manager. Once it is delivered, the manager can't rate any more.
- **Why:** The client can rate only after delivery. So the manager always rates before the client's score exists, and he can't copy it or shift his own rating towards it. Two places enforce this: `deliver` counts manager ratings against tasks, and the assessments route refuses if the project is no longer `open`.
- **Trade-off accepted:** The manager can't change his view after seeing how the work turned out for the client. That is the point.

### D-18 · Status flows that only move forward
- **Status:** Replaced by D-38 · **Date:** 2026-10-22 · **Files:** `server/src/models/Project.js`, `server/src/models/Task.js`, `server/src/routes/tasks.js`
- **Decision:** Project: `open → delivered → rated`. Task: `assigned → in_progress → submitted`. An employee can only take the next step. A manager can only send `submitted` work back to `in_progress` for rework, and only before he has rated it.
- **Why:** Fixed steps are what make the other rules enforceable: no rating before submission, no delivery before rating. Rework is allowed because real work gets sent back. It is blocked after rating so that a rated piece of work can't be swapped for different work.
- **Trade-off accepted:** There is no way to reopen a delivered project or cancel a task.

### D-19 · Work share is fixed at creation and capped at 100%
- **Status:** Replaced by D-36 · **Date:** 2026-10-22 · **Files:** `server/src/models/Task.js`, `server/src/routes/tasks.js`
- **Decision:** Each task has a `workShare` between 0.01 and 1. It is `immutable`, and all shares in one project must add up to 1 or less, with a tiny tolerance `EPSILON = 1e-9`.
- **Why:** The client rates the whole project, and work share is how that score is split between people (synopsis section 11.2). If shares could change after the client's rating, a manager could shrink a good employee's part of a good score. The tolerance is needed because computers store decimals inexactly: shares of 0.2, 0.4 and 0.3 plus a last 0.1 add up to `1.0000000000000002` in JavaScript, which would wrongly refuse the last 10%.
- **Trade-off accepted:** Work share is the manager's own estimate, so bias can still hide in it. Fixing it early limits this but doesn't check it. A wrong share can't be corrected. Mongoose also ignores a change to an `immutable` field without raising an error, so a mistake gives no warning.

### D-20 · Who owns a project or task can never change
- **Status:** Done · **Date:** 2026-10-22 · **Files:** `server/src/models/Project.js`, `server/src/models/Task.js`
- **Decision:** `Project.client`, `Project.manager`, `Task.project`, `Task.manager` and `Task.employee` are `immutable`.
- **Why:** Swapping the manager or employee after ratings exist would attach ratings to the wrong person.
- **Trade-off accepted:** If a manager leaves in the middle of a project, there is no handover. That needs a proper "reassign" feature, recorded in the audit log.

### D-21 · Client rates the whole project, manager rates each task
- **Status:** Replaced by D-34 · **Date:** 2026-10-22 · **Files:** `server/src/models/ClientRating.js`, `server/src/models/ManagerAssessment.js`
- **Decision:** One client rating per project, one manager rating per task. Both are whole numbers from 1 to 10.
- **Why:** In the first design the client sees only the finished product, not who built which part. Both sides use the same 1 to 10 scale planned in the synopsis, so the two ratings can be compared directly.
- **Trade-off accepted:** This is the biggest weakness of the current build. One project score can't tell team members apart, so comparing per person depends on work share and is only an estimate. P-01 fixes this.

### D-22 · Unique indexes stop double rating
- **Status:** Done · **Date:** 2026-10-22 · **Files:** `server/src/models/ClientRating.js`, `server/src/models/ManagerAssessment.js`
- **Decision:** `ClientRating.project` and `ManagerAssessment.task` are `unique`.
- **Why:** The routes check the status first, which catches the normal case. If two requests arrive at the same moment, the database refuses the second one (409 through the error handler).
- **Trade-off accepted:** The tests use mocks (D-31), so this protection is not tested.

## 5. Security and access

### D-23 · No public sign-up; only HR creates accounts
- **Status:** Replaced by D-44 · **Date:** 2026-10-22 · **Files:** `server/src/routes/users.js`
- **Decision:** `POST /api/users` is for HR only. There is no register route.
- **Why:** With open sign-up, anyone could register as `hr` or `manager` and read or rate everything. In a company, roles are given, not chosen.
- **Trade-off accepted:** HR creates every account by hand. A spreadsheet import is planned.

### D-24 · Role check on every route, ownership check inside it
- **Status:** Done · **Date:** 2026-10-22 · **Files:** `server/src/middleware/auth.js`, all route files
- **Decision:** Requests pass `requireAuth` (valid token?) and then `requireRole(...)` (right role?). Inside the handler, `sameId` checks that the record belongs to this user.
- **Why:** Role alone is not enough. A manager must not touch another manager's project.
- **Trade-off accepted:** Each handler does its own ownership check, so a new route has to remember it. The tests cover the existing routes.

### D-25 · Same error for unknown email and wrong password
- **Status:** Done (timing gap fixed by D-43) · **Date:** 2026-10-22 · **Files:** `server/src/routes/auth.js`, `server/src/models/User.js`
- **Decision:** Login answers `Wrong email or password.` in both cases. `passwordHash` has `select: false`, so it is never read unless the code asks for it, which only login does (`.select('+passwordHash')`).
- **Why:** An attacker can't use the login form to find out which emails exist. The hash can't leak into an API reply by accident.
- **Trade-off accepted:** For an unknown email the reply comes back slightly faster, because no bcrypt check runs. A careful attacker could measure that difference (see Known gaps).

### D-26 · Who can see which rating
- **Status:** Replaced by D-45 · **Date:** 2026-10-22 · **Files:** `server/src/routes/ratings.js`, `server/src/routes/assessments.js`, `server/src/routes/users.js`
- **Decision:**

  | Record | Who can see it |
  | --- | --- |
  | Client rating | The client who gave it, that project's manager, employees with a task on the project, HR |
  | Manager rating | The manager who gave it, the employee it is about, HR |
  | List of users | Any logged-in user, names and roles only (no emails) |

- **Why:** The employee needs to see the client's rating, because it is her evidence. The manager can see it only after he can no longer rate (D-17). The user list is needed so a client can pick a manager and a manager can pick employees.
- **Trade-off accepted:** Any logged-in user, a client included, can see the names and roles of everyone in the system. Fine for a demo; a real company would limit this.

### D-27 · Every important action goes into the audit log
- **Status:** Done (now saved in the same transaction, D-39) · **Date:** 2026-10-22 · **Files:** `server/src/utils/audit.js`, all route files
- **Decision:** After each important action, `audit()` writes one entry: `user.create`, `project.create`, `project.deliver`, `task.create`, `task.<status>`, `assessment.create`, `rating.create`, and every blocked edit. Request bodies are also capped at 100 KB (`express.json({ limit: '100kb' })`).
- **Why:** HR gets a timeline of who did what and when, which is the proof needed if a rating is questioned later.
- **Trade-off accepted:** Logins are not logged. The audit entry is written after the action, not together with it, so if the audit write fails the action is saved but the user sees a 500 error.

### D-28 · No database transactions
- **Status:** Replaced by D-39 · **Date:** 2026-10-22 · **Files:** `server/src/routes/ratings.js`, `server/src/routes/tasks.js`, `server/src/routes/projects.js`
- **Decision:** Writes that take several steps run one after another, without a transaction.
- **Why:** Transactions need MongoDB running as a replica set. Atlas does, but a plain local install doesn't, and the code would get harder to read. With one manager per project, two clashing requests at the same instant are very unlikely.
- **Trade-off accepted:** Two edge cases. (1) `POST /api/ratings` saves the rating and then marks the project `rated`. If the second step fails, the rating exists but the project still says `delivered`; the unique index still stops a second rating. (2) `POST /api/tasks` reads the used work share and then creates the task, so two requests at the same moment could both pass the check and go over 100%. Fix later with transactions on Atlas.

## 6. Startup and developer experience

### D-29 · Fail fast at startup
- **Status:** Done · **Date:** 2026-10-22 · **Files:** `server/src/config/env.js`, `server/src/index.js`, `server/src/config/db.js`
- **Decision:** `required()` throws `Missing X in .env` straight away. `index.js` checks `JWT_SECRET` before connecting. `db.js` gives up after 5 seconds (`serverSelectionTimeoutMS: 5000`) instead of Mongoose's default 30.
- **Why:** A broken `.env` was the most common setup problem (we hit `Missing MONGODB_URI` ourselves). A clear message at once is better than a server that starts and fails on the first request, or hangs for 30 seconds.
- **Trade-off accepted:** On a very slow network, 5 seconds may be too short for Atlas. Raise it if needed. `seed.js` doesn't use this limit yet (see Known gaps).

### D-30 · Demo accounts from a seed script
- **Status:** Replaced by D-50 · **Date:** 2026-10-22 · **Files:** `server/src/scripts/seed.js`
- **Decision:** `npm run seed` creates five users (HR, client, manager, Priya, Aman) with the password `password123`, and skips any email that already exists.
- **Why:** Anyone can log in and try the full flow at once. Running the script twice is safe.
- **Trade-off accepted:** The password is public. Use it only on a local or test database, never a real one.

### D-31 · Tests run without a database
- **Status:** Replaced by D-49 · **Date:** 2026-10-22 · **Files:** `server/tests/*`
- **Decision:** Route tests replace the models with `jest.mock` fakes. `locks.test.js` uses the real models, because the lock hooks throw before any database call. `tests/setup.js` sets a test `JWT_SECRET` and turns off Mongoose's command buffering, so an accidental database call fails at once instead of hanging.
- **Why:** All 88 tests run in a few seconds on any laptop, with no MongoDB and no internet. The alternative, `mongodb-memory-server`, downloads a full MongoDB program, which is slow on college Wi-Fi and unreliable on Windows.
- **Trade-off accepted:** The tests don't prove real database behaviour: unique indexes, the real query filters and Mongoose's actual talk with MongoDB are not tested. Bugs there would show only against a real database. A few integration tests against a test database would close this gap.

### D-32 · `validate()` instead of `validateSync()` in tests
- **Status:** Done · **Date:** 2026-10-22 · **Files:** `server/tests/locks.test.js`
- **Decision:** Tests check schema rules with `await doc.validate()`.
- **Why:** `validateSync()` printed Mongoose deprecation warnings in every test run, which hid real problems in the output.
- **Trade-off accepted:** None.

### D-33 · `requests.http` passes tokens and ids along by itself
- **Status:** Done · **Date:** 2026-10-22 · **Files:** `server/requests.http`
- **Decision:** Each request is named (`# @name clientLogin`), and later requests read values from earlier replies, such as `{{clientLogin.response.body.$.token}}`.
- **Why:** Copying tokens by hand caused 401 errors during setup. Now all 14 steps run top to bottom with nothing to copy.
- **Trade-off accepted:** It only works in VS Code with the REST Client extension, and the steps must be run in order.

---

## 7. Version 2: the product rebuild (17 Nov 2026)

Abhishek asked for FairView to be built as a future market product, not only a college project. These decisions came with that rebuild. Each was written when the change was made.

### D-34 · Client rates each piece of work; 1 to 5 stars on both sides
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/models/ClientRating.js`, `server/src/models/ManagerRating.js` · Replaces D-21, accepts P-01 and P-02
- **Decision:** One client rating per piece of work (not per project). Manager and client both give whole stars from 1 to 5.
- **Why:** Each rating is now about one person's work, so no splitting or guessing is needed. Five stars is a scale every client already knows, and using the same scale on both sides lets the two ratings be compared directly.
- **Instead of:** Keeping one rating per project with work shares (the biggest weakness in version 1).
- **Trade-off accepted:** The client is asked more often, about 10 seconds each time. A 5-step scale holds less detail than 10 steps; the evaluation (D-55) shows the detector still works with it.

### D-35 · ManagerAssessment renamed ManagerRating
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/models/ManagerRating.js`
- **Decision:** The manager's record is now called ManagerRating, next to ClientRating.
- **Why:** Two names that match make the code and the screens easier to follow.
- **Trade-off accepted:** Data from version 1 does not fit version 2. The demo database has to be reset (`npm run seed -- --reset`).

### D-36 · One owner per piece of work; work share removed
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/models/Task.js`, `server/src/routes/tasks.js` · Replaces D-19 and P-04
- **Decision:** Every piece of work has exactly one employee, like a Jira ticket's assignee. Work share no longer exists.
- **Why:** With one rating per piece of work (D-34) there is nothing to split. P-04 (work share only for shared work) would have kept two ways of linking ratings to people for a rare case.
- **Trade-off accepted:** Work done by two people is credited to one. Teams should split such work into two pieces.

### D-37 · Blind rating per piece: rate, deliver, then the client rates
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/services/workflow.js`, `server/src/routes/tasks.js` · Replaces D-17
- **Decision:** A piece of work can be delivered only after the manager has rated it. Delivery creates the client's rating link. Once delivered, the manager can no longer rate it.
- **Why:** Same idea as D-17, now per piece: the client's score cannot exist when the manager rates, so he cannot copy it or lean towards it.
- **Trade-off accepted:** The manager cannot wait to see how the client reacts. That is the point.

### D-38 · New status flows; "rated" is never stored
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/models/Task.js`, `server/src/models/Project.js`, `server/src/services/views.js` · Replaces D-18
- **Decision:** Work: `assigned → in_progress → submitted → delivered`. The manager can send submitted work back until he rates it. Projects are `active` or `closed`. Whether a piece of work is rated is worked out from the rating records, never saved as a status.
- **Why:** If "rated" were saved in two places, the two could disagree after a failure. The rating record is the only truth.
- **Trade-off accepted:** Lists need one extra lookup to find the ratings.

### D-39 · Transactions for multi-step writes; replica set required
- **Status:** Replaced by D-72 · **Date:** 2026-11-17 · **Files:** `server/src/services/workflow.js`, `server/src/services/accounts.js`, `server/src/config/db.js` · Replaces D-28, fixes the D-27 trade-off
- **Decision:** Manager rating, delivery, resending a link, the client's rating and company sign-up each run in a transaction, together with their audit line. Emails are sent only after the transaction is saved. At start-up the server checks that MongoDB is a replica set and stops with a clear message if not.
- **Why:** A half-saved rating (link used up, no rating saved) is the worst failure FairView can have. Putting the audit line in the same transaction means no action is ever saved without its record.
- **Trade-off accepted:** A plain local MongoDB install is not enough; it must run as a replica set (`server/README.md` shows how). Atlas already is one.

### D-40 · The person is loaded from the database on every request
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/middleware/auth.js` · Fixes the D-03 trade-off
- **Decision:** After checking the token, `requireAuth` reads the person's role, company and active flag from the database. The token now lasts 8 hours (one working day).
- **Why:** When someone leaves or changes role, it takes effect on their very next click, not hours later.
- **Trade-off accepted:** One small database read per request.

### D-41 · Many companies from day one
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/models/*`, every route
- **Decision:** Every record carries `org`. Every query filters by the logged-in person's company. Asking for another company's record gives 404, the same as a record that doesn't exist.
- **Why:** A product sold to many companies must never mix their data. Adding this later would mean changing every query and migrating every record.
- **Trade-off accepted:** Every new query must remember the company filter. `tests/integration/visibility.test.js` checks this for every kind of record.

### D-42 · Clients rate through a signed one-time link, with no account
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/services/links.js`, `server/src/services/workflow.js`, `server/src/models/RatingLink.js`, `server/src/scripts/reminders.js` · Accepts P-03
- **Decision:** The link is `<record id>.<signature>`, signed with a key made from `JWT_SECRET`. Nothing secret is stored, so a stolen database cannot be turned into links, and a reminder can rebuild the same link. The link is used up with one conditional update, so two clicks at once save one rating. Input is checked before the link is used up. Links expire after 14 days. Resending revokes the old link (at most 3 links per piece of work). `npm run reminders` sends one reminder after 3 days.
- **Why:** A client will not create an account to give a rating (Problem and USP doc).
- **Instead of:** Client accounts (friction). A random token stored as a hash (reminders would need a new link each time).
- **Trade-off accepted:** Anyone the email is forwarded to can rate. Changing `JWT_SECRET` stops every open link and logs everyone out.

### D-43 · Login timing guard, rate limits and security headers
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/services/accounts.js`, `server/src/middleware/rateLimits.js`, `server/src/app.js` · Fixes the D-25 gap
- **Decision:** Login always runs one bcrypt check, even for an unknown email. `express-rate-limit`: login 20 per 15 minutes, sign-up 10 per hour, public link pages 100 per 15 minutes, per address. `helmet` adds the standard security headers. `TRUST_PROXY` makes the address correct behind a hosting proxy.
- **Why:** Stops password guessing, link guessing and finding out which emails have accounts.
- **Trade-off accepted:** The counters live in memory: they reset on restart and are not shared between several server copies. A shared store (Redis) is needed when scaling out.

### D-44 · Company sign-up and invites
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/routes/orgs.js`, `server/src/services/accounts.js`, `server/src/routes/users.js` · Replaces D-23
- **Decision:** `POST /api/orgs` creates only a brand-new company and its first HR admin. HR adds everyone else; each person gets an invite link and chooses their own password. A new invite changes a nonce, which kills older invite links. HR can import a CSV (`name,email,role`, up to 500 rows); each row is added on its own and problems are reported by line number.
- **Why:** HR never knows anyone's password, nobody can join a company or pick a role by themselves, and a company with hundreds of people can start in minutes.
- **Trade-off accepted:** Anyone can create a company, and the sign-up email is not verified yet. Sign-up is rate limited.

### D-45 · Ratings shown to the employee only when both are in
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/services/views.js` · Replaces D-26
- **Decision:** The employee sees both scores once the client has rated, or once the rating link has run out. Before that, she sees only whether each side has rated. The manager sees his own rating, and the client's once it exists. HR sees everything, including the client's email. Employees never see client emails.
- **Why:** If the employee saw a low manager score first, she could ask the client for a high one. Showing both together keeps the two ratings independent.
- **Trade-off accepted:** The employee may wait up to 14 days to see her manager's score.

### D-46 · Rules for the client contact
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/routes/projects.js`
- **Decision:** The client email cannot belong to anyone with a FairView account. Only HR can change a project's client contact, and every change is logged with the old and new email. Links already sent keep going to the old contact.
- **Why:** The client is the second witness. A manager must not be able to send the rating link to himself or a colleague.
- **Trade-off accepted:** A manager could still type a friend's personal email when creating a project. HR sees every client contact on the Projects page and on each Gap Card. Checking the client's email domain is a later step.

### D-47 · Email through any SMTP service, console otherwise
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/services/mailer.js`, `server/src/services/emails.js`, `server/src/routes/dev.js`
- **Decision:** With `SMTP_URL` set, `nodemailer` sends the email (Gmail, Brevo, SendGrid and others all give an SMTP address). Without it, emails are printed in the server terminal and kept in a small in-memory outbox, shown at `/api/dev/outbox` and on the app's `/dev/outbox` page only when `DEV_OUTBOX=true` and never in production. If sending fails, the API answers `emailSent: false` and the link can be resent. `CORS_ORIGIN` now accepts a comma-separated list.
- **Why:** Works with any email provider, and the whole flow can be tried locally without one.
- **Trade-off accepted:** The outbox shows working rating links, so it must never run on a real server. The code refuses to turn it on in production.

### D-48 · Input checks instead of Mongoose's sanitizeFilter
- **Status:** Replaced by D-72 · **Date:** 2026-11-17 · **Files:** `server/src/utils/validate.js`
- **Decision:** Every value from a request goes through a small check (`id`, `text`, `email`, `stars`, `oneOf`, `password`) before it reaches a query. An object like `{ "$ne": null }` is refused.
- **Instead of:** Mongoose's `sanitizeFilter` setting, which would also wrap our own `$in` filters and need `mongoose.trusted()` all over the code.
- **Trade-off accepted:** Each route has to use the checks. The tests try injection on login and ids.

### D-49 · Tests against a real MongoDB replica set
- **Status:** Replaced by D-74 · **Date:** 2026-11-17 · **Files:** `server/tests/setup/*`, `server/tests/helpers/*`, `server/tests/integration/*` · Replaces D-31
- **Decision:** `mongodb-memory-server` starts a throw-away replica set in memory for the test run; each test file gets its own database. The lock tests in `tests/unit` still run without a database. Inside Jest, the driver is given Node's `os` module directly (`runtimeAdapters`), because its dynamic `import('os')` fails in Jest's sandbox with a misleading "Missing required sub-document 'driver'" error.
- **Why:** Transactions, unique indexes, two clicks at the same moment and company isolation can only be proven against a real database. Mocks would have hidden all of them.
- **Trade-off accepted:** The first test run downloads MongoDB (about 100 MB). The 146 tests take about 10 seconds instead of 3.

### D-50 · Demo company with planted biases
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/scripts/seed.js` · Replaces D-30
- **Decision:** `npm run seed` creates "Bluepeak Digital": HR, 2 managers, 8 employees, 4 client projects and 108 pieces of work over six months. Rahul quietly under-rates Priya by 1.5 stars and Sara over-rates Arjun by 1.3. A fixed random seed makes the demo identical every time. `--reset` wipes the database first.
- **Why:** Every screen has realistic data, and the analysis has two real patterns to find (it finds both, and nothing else).
- **Trade-off accepted:** `--reset` deletes everything in the configured database. Use it only on a demo database.

### D-51 · How the gap analysis runs
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/services/analysis.js`, `server/src/models/GapCard.js`, `server/src/routes/gapCards.js`
- **Decision:** The backend collects every piece of work rated by both sides and sends it to the ML service: 3 seconds after a client rating (several ratings in a row cause one run), or when HR presses "Run analysis now". There is at most one open card per manager-employee pair. A card's `snapshot` (the reason it was raised) never changes; its `latest` numbers refresh on every run. A reviewed pair is flagged again only after 5 more ratings. A failed run is saved and shown to HR. There is no backup calculation in Node.
- **Why:** HR always sees why a card exists, the same card does not keep coming back, and the method lives in one place only.
- **Trade-off accepted:** Each run sends the whole company. Fine for thousands of ratings; a very large company needs runs per manager. While the ML service is down, no new cards appear (the Overview says so).

### D-52 · z-score method and threshold 2.5
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `ml/app/analysis.py` · Changes PL-03
- **Decision:** gap = manager stars − client stars. For each pair, the average gap is compared with the same manager's gap for his other employees (Welch-style standard error, spread never assumed below 0.5 stars). A pair needs 10 rated pieces of work, and the manager 10 more with others. Round by round, the most extreme flagged employee of each manager is left out of the colleagues' comparison. A card appears at |z| ≥ 2.5, not the 2 planned in the synopsis.
- **Why:** Comparing a manager with himself ignores a manager who is simply strict or generous with everyone. Leaving out the flagged colleague stops one favourite from making the whole team look under-rated (a real false alarm found while testing). At 2, about 3 in 10 cards were false alarms; at 2.5, about 2 in 10 (D-55).
- **Trade-off accepted:** Small biases are often missed (half a star: about 3 in 10 found at 15 pieces of work). A manager with a single employee cannot be checked.

### D-53 · Isolation Forest only ranks cards
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `ml/app/analysis.py` · Changes PL-04
- **Decision:** Isolation Forest (200 trees, fixed random seed) scores each pair's pattern from six numbers. The score is the anomaly score from the original paper (0 to 1, about 0.5 is ordinary), so it means the same in every company. It needs at least 6 pairs. It sorts cards and is shown on them, but never raises one.
- **Why:** In the evaluation it was precise but found only about a third of biased pairs as a trigger, against about three quarters for the z-score, and it is much harder to explain to HR.
- **Trade-off accepted:** One more number on the card that needs explaining.

### D-54 · ML service contract and API key
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `ml/app/main.py` · Done for PL-02
- **Decision:** FastAPI with `GET /health` and `POST /analyze`. If `ML_API_KEY` is set, every call must send it in `x-api-key`. Unknown fields are refused, scores must be 1 to 5, at most 200,000 rows per call.
- **Why:** Only the backend should talk to it, and bad input should fail loudly.
- **Trade-off accepted:** Without `ML_API_KEY` the service is open, so it must never be reachable from the internet.

### D-55 · Synthetic evaluation of the detector
- **Status:** Replaced by D-70 · **Date:** 2026-11-17 · **Files:** `ml/sim/simulate.py`, `ml/sim/evaluate.py`, `ml/reports/evaluation.md`
- **Decision:** A simulator makes up companies where we know which pairs are biased (true quality per employee, strict or generous managers and clients, rating noise, rounding to stars). The evaluation runs 60 companies per setting and reports precision, recall, false alarms and AUC, against a naive "gap of 1 star" rule and Isolation Forest alone.
- **Result:** With 15 rated pieces of work and a bias of 1 star: about 8 in 10 flags are right and about 8 in 10 biased pairs are found, with about 3% false alarms. The naive rule finds only about 4 in 10.
- **Trade-off accepted:** Made-up data shows the method works and how to tune it, not how it performs on real companies. A pilot with real data is the only real test. Numbers move a few points between runs.

### D-56 · Managers see their own comparison
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/services/views.js` (`teamView`), `client/src/pages/manager/Team.jsx`
- **Decision:** The "My team" page shows each manager his average next to the clients' average, person by person.
- **Why:** He can notice and correct a gap himself before HR has to. A fair manager gets proof that he is fair.
- **Trade-off accepted:** A manager who knows he is compared may move future ratings towards the clients'. That means rating closer to the outside view, which is acceptable.

### D-57 · How HR reviews a Gap Card
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/routes/gapCards.js`, `client/src/pages/hr/GapCards.jsx`
- **Decision:** HR records one outcome (no issue, discussed with the manager, escalated) and an optional note, once. Cards are never deleted. Cards say "worth a look", and the card page lists what a gap does not prove.
- **Why:** A card is a reason to ask, not a verdict, and what HR did about it stays on record.
- **Trade-off accepted:** A wrong review cannot be edited; a new card can follow after more ratings (D-51).

### D-58 · Client rating rate is HR's headline number
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/services/views.js` (`overview`), `client/src/pages/hr/Overview.jsx`
- **Decision:** The Overview leads with the share of delivered work that clients rated in the last 90 days, and warns below 40%.
- **Why:** It is FairView's biggest risk (Problem and USP doc): without client ratings there is nothing to compare.
- **Trade-off accepted:** 40% is our own target, not a researched number.

### D-59 · People are deactivated, never deleted
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/routes/users.js`
- **Decision:** HR can deactivate and reactivate people and change roles, but not delete anyone, and cannot deactivate themselves or drop their own HR role.
- **Why:** Ratings must keep a name. A company must never lock out its last HR admin by mistake.
- **Trade-off accepted:** A data-deletion request (privacy law) needs a separate, careful process later.

### D-60 · List limits instead of paging
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `server/src/routes/*`
- **Decision:** Lists return at most 500 tasks, 200 Gap Cards or the 100 newest audit entries (older ones with `?before=`).
- **Why:** Enough for a pilot, and a big company cannot overload the server.
- **Trade-off accepted:** A big company needs real paging and search.

### D-61 · Frontend stack and visual system
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `client/*` · Done for PL-01
- **Decision:** React 19 with Vite, React Router, Tailwind CSS 4 and Recharts. One typeface, Atkinson Hyperlegible Next, served with the app. The manager's mark is always an indigo square and the client's a teal ring, joined by a line (the gap) on the same 1-5 scale. The Gap Card pages load separately, so the other pages, including the client's, skip the chart library (318 KB instead of 688 KB).
- **Why:** Shape plus colour reads for colour-blind people too. A typeface built for legibility suits a product about fairness, and hosting it ourselves means no third-party request on the client's page.
- **Trade-off accepted:** The app and the API are hosted separately and must agree on `APP_URL`, `CORS_ORIGIN` and `VITE_API_URL`.

### D-62 · Login token kept in localStorage
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `client/src/lib/api.js`
- **Decision:** The app keeps the login token in `localStorage` and sends it in the `Authorization` header.
- **Why:** Simple with the API on a different address, and no cookies means no cross-site request forgery.
- **Trade-off accepted:** A cross-site scripting bug could read the token. React escapes all output and `helmet` sets safe headers; an httpOnly cookie is the stronger option later.

### D-63 · "Rate and send to client" in one step
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `client/src/pages/manager/Review.jsx`
- **Decision:** The manager picks stars, adds an optional comment and presses one button that saves the rating and delivers the work. "Send back for rework" sits next to it.
- **Why:** A rating that is never delivered is useless, so two buttons would only add a step to forget.
- **Trade-off accepted:** To rate now and deliver later, the API still allows it, and such work shows under "Rated, ready to deliver".

### D-64 · The client's page is built for 10 seconds on a phone
- **Status:** Done · **Date:** 2026-11-17 · **Files:** `client/src/pages/Rate.jsx`
- **Decision:** One column, the work's name and who built it, five large stars (a keyboard-accessible radio group), a comment box that appears only after a star is chosen, and a button that says exactly what it sends ("Send 5 stars – Excellent"). Used, replaced and expired links each explain what to do.
- **Why:** The client gains the least from FairView (Problem and USP doc), so their part must cost almost nothing.
- **Trade-off accepted:** No space to explain FairView to the client beyond one line.

### D-65 · `npm run demo`: a temporary database, no Atlas needed
- **Status:** Replaced by D-74 · **Date:** 2026-11-20 · **Files:** `server/src/scripts/demo.js`, `server/src/scripts/seed.js`
- **Decision:** `npm run demo` starts a MongoDB replica set inside the server process (`mongodb-memory-server`, already used by the tests), fills it with the demo company and starts the API. Its settings win over `.env`, so the Atlas address is never touched. The seed script now exports `seedDemo()` so both commands share it.
- **Why:** On Abhishek's laptop, Atlas refused the connection (the IP list or a blocked network port). A demo, a viva or a judge's laptop should not depend on a cloud database, an IP list or the venue's Wi-Fi.
- **Instead of:** Asking everyone who runs the demo to set up Atlas or install MongoDB.
- **Trade-off accepted:** Everything is deleted when the demo stops, and the first run downloads MongoDB (about 100 MB). Real use still needs `npm run dev` with a real database.

### D-66 · Every test runs on GitHub Actions on every push
- **Status:** Done · **Date:** 2026-11-25 · **Files:** `.github/workflows/ci.yml`, `README.md`
- **Decision:** One workflow with three jobs that run side by side: the API tests (Node 22, `npm ci`, `npm test` against an in-memory MongoDB replica set, with the MongoDB download cached), the ML tests (Python 3.12, `pytest`) and the web app build. It runs on every push to `main` and on every pull request. The README shows its live badge.
- **Why:** Until now the tests only ran when someone remembered to run them on a laptop. A product that other people will contribute to needs every change checked the same way, and a live badge is an honest signal to anyone who opens the repository: it turns red when something breaks, unlike a "146 tests" line written by hand.
- **Instead of:** A static "tests passing" badge (it can't go red), or running the tests on a schedule (a broken push would sit unnoticed until the next run).
- **Trade-off accepted:** Each run takes a few minutes of GitHub's free CI time, and the first run downloads MongoDB. The evaluation (`python -m sim.evaluate`, about 5 minutes) is not run; the quick version inside `test_simulation.py` is.

### D-67 · The synthetic dataset is saved as two documented CSV files
- **Status:** Replaced by D-70 · **Date:** 2026-12-04 · **Files:** `ml/sim/dataset.py`, `ml/data/ratings.csv`, `ml/data/pairs.csv`, `ml/data/README.md`
- **Decision:** `python -m sim.dataset` writes the simulator's output to `ml/data/`: one row per rated piece of work (32,400) and one row per manager-employee pair with every feature, FairView's own outputs and the true label (2,160). Fixed seed 7. `data/README.md` states the source, how each value is drawn and every column.
- **Why:** Until now the data existed only inside a script's memory while it ran. Anyone reviewing the ML (an examiner, a contributor) needs a dataset they can open, explore and reuse, with its source stated plainly: synthetic, because no public data pairs a manager's and a client's rating of the same work, and no real data says which ratings were unfair.
- **Instead of:** A public HR dataset (none has paired manager/client ratings of the same work, or ground truth about bias), or generating data inside each script only (nothing to inspect).
- **Trade-off accepted:** About 1.3 MB of CSV in the repository. The files are reproducible from the seed, so they can always be rebuilt.

### D-68 · An EDA notebook, committed with its outputs
- **Status:** Done · **Date:** 2026-12-04 · **Files:** `ml/notebooks/eda.ipynb`, `ml/requirements-notebook.txt`
- **Decision:** A Jupyter notebook explores `data/*.csv`: data quality, how each side uses the 1-5 scale, the gap for fair and biased pairs, managers' strictness, raw vs relative gap, the z-score with the 2.5 lines, and which features correlate with bias. It is committed after running, so the charts show on GitHub without installing anything. Its own dependencies (matplotlib, Jupyter) are in `requirements-notebook.txt`, not in the service's requirements.
- **Why:** The EDA is the evidence behind the method's choices: one gap is noise (so a 10-piece minimum), managers differ in strictness (so compare with the same manager's others), and bias goes both ways (so absolute values). Writing it down makes those choices checkable.
- **Instead of:** EDA in a plain script (no charts in place), or charts saved as separate images (they drift from the code that made them).
- **Trade-off accepted:** About 240 KB of notebook with embedded images. It must be re-run if the dataset changes.

### D-69 · Supervised models are trained as a benchmark, not shipped
- **Status:** Done · **Date:** 2026-12-04 · **Files:** `ml/sim/train_models.py`, `ml/reports/model_comparison.md`, `ml/sim/dataset.py`, `ml/tests/test_dataset_models.py`
- **Decision:** `python -m sim.train_models` trains Logistic Regression and Random Forest on 150 labelled synthetic companies and tests them, with the z-score, the naive rule and Isolation Forest, on 100 different companies. The split and the 5-fold cross-validation are by company (`GroupKFold`), so no company's manager or clients appear on both sides. It also tests models trained on 1-star bias against 0.5- and 1.5-star bias. Two engineered features, `abs_mean_gap` and `abs_relative_gap`, were added after Logistic Regression first reached only F1 0.57: bias goes up or down, and a linear model can't learn "far from zero either way" from signed gaps.
- **Why:** The obvious question about any detector is "would a trained classifier do better?" With perfect labels, Random Forest reaches F1 0.83 against the z-score's 0.82, with more false alarms (5% vs 3%), and its most important feature is the absolute relative gap, the quantity the z-score measures. Real companies have no labels, and a trained model would learn the simulator's assumptions rather than real behaviour. So the app keeps the z-score and the trained models stay as evidence.
- **Instead of:** Shipping the Random Forest (needs labels no company has; harder to explain to HR; no better here), or not comparing at all (the choice would rest on argument only).
- **Trade-off accepted:** The benchmark is only as realistic as the simulator. About 1.5 minutes to run; the tests use a much smaller version.


### D-70 · Real judging data replaces the synthetic data
- **Status:** Done · **Date:** 2026-12-04 · **Files:** `ml/data/raw/`, `ml/data/README.md`, `ml/research/dataset.py`, `ml/research/evaluate.py`, `ml/research/train_models.py`, `ml/notebooks/eda.ipynb`, `ml/reports/`, `ml/tests/test_real_data.py`, `ml/app/analysis.py` (comment only) · Replaces D-55 and D-67; rebuilds D-68 and D-69; removes `ml/sim/`
- **Decision:** All ML evidence now comes from real data: 136,861 ISU figure skating judge scores from 17 competitions (October 2016 to December 2017), published by the ISU and structured by BuzzFeed News under CC BY 4.0. A judge plays the manager, the skater the employee, the other judges' leave-one-out average the client, and one performance one piece of work. A judge scoring a skater from his own country is the label: a documented source of bias, used only to check results, never given to FairView. The dataset, EDA, evaluation, threshold check and trained-model benchmark were all rebuilt on it, and the simulator was removed. The app's demo company (D-50) stays: it is sample data to log in with, not evidence.
- **Why:** Made-up data can only show that a method works on the assumptions it was built from. Real scores from real people test it against real behaviour. Result: without knowing anyone's country, FairView flagged 10 of 878 pairs, 8 of them same-country, and only 0.3% of other pairs (lift 27x, AUC 0.89). On unseen judges, at the same 5% false-alarm rate, it found 59% of same-country pairs against 49% (Logistic Regression) and 37% (Random Forest) trained with the labels.
- **Instead of:** Public HR datasets (none pairs a manager's and a client's rating of the same work; IBM's attrition data has one performance rating and no second view), peer-review data (no repeated rater-person pairs), or collecting our own (weeks, and needs permission; still the next step, as a pilot).
- **Trade-off accepted:** This is rater bias in sport, not in a workplace, so it proves the method finds a real bias in real ratings, not how managers and clients behave. The label is incomplete (some same-country pairs are fair; other biases are unlabelled), so precision is a lower bound. A judge sees a skater only about twice, so the check here uses 3 pieces of work per pair instead of the app's 10, and the numbers are small. The raw files add 5.8 MB to the repository.

### D-71 · One piece of work is one independent judgement
- **Status:** Done · **Date:** 2026-12-04 · **Files:** `ml/research/dataset.py` (`pieces_frame`), `ml/research/evaluate.py` (part 4)
- **Decision:** In the real data, one performance (not one element) counts as one piece of work: the judge's average grade over its elements against the other judges' average over the same elements.
- **Why:** A judge's grades for the elements of one performance move together (intraclass correlation 0.19 over about 9 elements, design effect 2.5). Counting each element as separate evidence made the z-score over-confident: 14.1% of other pairs were flagged instead of 0.3%. The z-score assumes every rated piece of work is a separate judgement.
- **Instead of:** Element-level pieces (far more data per pair, but false confidence), or a cluster-robust standard error (correct, but harder to explain and not needed when the unit is chosen well).
- **Trade-off accepted:** Fewer pieces of work per pair, so fewer pairs can be judged. **For the product:** each task is rated once at delivery, which fits the assumption, but many small tasks from one sprint rated in one sitting could move together the same way. Logged as a known gap.
---


### D-72 · PostgreSQL on Supabase replaces MongoDB
- **Status:** Done · **Date:** 2026-12-04 · **Files:** `server/db/migrations/001_init.sql`, `server/src/db/index.js`, `server/src/db/rows.js`, `server/src/db/migrate.js`, every service, route and script that read or wrote data, `server/.env.example` · Replaces D-02, D-39, D-48
- **Decision:** The database is PostgreSQL, hosted on Supabase (project "fairview", Mumbai, ap-south-1). The server talks to it with `pg` (node-postgres) and plain SQL with `$1` parameters; there is no ORM. One `db.tx()` helper runs multi-step writes in a transaction. Supabase is used only as a database: login, permissions and every rule stay in our API. The schema lives in numbered SQL files applied by `npm run migrate` (and at server start). API answers keep the same JSON shapes (`_id`, nested `client`, `{ _id, name }` references) through small mappers in `rows.js`, so the web app did not change. Ids are UUIDs.
- **Why:** FairView's data is relational: companies have people, projects have tasks, a task has exactly one rating from each side. Postgres states those relations as foreign keys, unique constraints and checks that the database enforces, and transactions work on any Postgres, with no replica-set requirement (D-39). It also lets the database itself enforce the write-once lock (D-73). Supabase gives a free, managed Postgres in Mumbai and has no IP allow-list to fight with, which is what blocked Atlas on the builder's network (D-65). Plain SQL with parameters keeps every query visible where it runs and makes injection impossible without an extra library.
- **Instead of:** Staying on MongoDB (the lock and relations live only in our code), Supabase's full stack with its Auth, row-level-security policies and the browser talking to the database directly (most of the API, its rules and tests would be thrown away, and the client's no-login rating link does not fit Supabase Auth), or an ORM such as Prisma (another schema language, generated code and a query engine to explain).
- **Trade-off accepted:** Hand-written SQL and mappers instead of a model layer. Supabase publishes the `public` schema through its Data API, so every table has row level security on with no policies and the API roles' grants are revoked; the server connects as the table owner, which bypasses RLS. Free Supabase projects pause after a week without use. The server needs `DATABASE_URL`; the Session pooler address is the one that works on IPv4-only networks. SSL is encrypted by default but does not check the certificate unless `DATABASE_SSL=verify` with Supabase's CA file.

### D-73 · The database itself refuses changes to locked records and fixed fields
- **Status:** Done · **Date:** 2026-12-04 · **Files:** `server/db/migrations/001_init.sql` (`lock_record`, `keep_fixed`), `server/src/middleware/errorHandler.js`, `server/tests/integration/locks.test.js` · Replaces D-13, D-14, D-15
- **Decision:** Triggers on `manager_ratings`, `client_ratings` and `audit_log` refuse every UPDATE, DELETE and TRUNCATE with error code FV001. Triggers on users, projects, tasks, rating links and Gap Cards refuse changes to fields that must never change (company, manager, employee, a card's snapshot...) with FV002. The error handler turns FV001 into 403 and FV002 into 409. The API's `blockEdits` routes still refuse edits first and write the attempt to the audit log.
- **Why:** Before, the lock was a Mongoose plugin: any code or tool that skipped the model (a script, a database console) could still change a rating. Now it holds for every connection, including SQL typed straight into the Supabase dashboard (tested on the live project: update and delete of an audit line were both refused). It also closes two known gaps: fixed fields were silently ignored instead of refused.
- **Instead of:** Database permissions only (Supabase's tools connect as the owner, so a REVOKE would not stop them), or a hash chain over the records (proves tampering afterwards, does not prevent it; still a possible next step).
- **Trade-off accepted:** The table owner can still drop a trigger or the whole table; only a hash chain or an outside copy would catch that. `npm run seed -- --reset` has to drop and rebuild the tables, because locked rows can't be deleted.

### D-74 · Tests and the demo run on a throw-away real PostgreSQL
- **Status:** Done · **Date:** 2026-12-04 · **Files:** `server/src/db/local.js`, `server/tests/setup/*`, `server/tests/helpers/db.js`, `server/src/scripts/demo.js`, `.github/workflows/ci.yml` · Replaces D-49, D-65
- **Decision:** The `embedded-postgres` package (pinned to PostgreSQL 17.12, the same major version as Supabase) starts a real PostgreSQL on a free port in a temporary folder. The test run starts one and gives each test file its own database with every migration applied; `npm run demo` starts one, migrates it, seeds the demo company and deletes everything on Ctrl+C. It also runs as-is on GitHub Actions.
- **Why:** The tests must hit the same database engine as production, including its constraints and triggers, and `npm run demo` must keep working with no account and no setup on a student's Windows laptop. The package ships PostgreSQL as npm binaries for Windows, macOS and Linux, so there is nothing to install and no Docker.
- **Instead of:** An in-memory fake (PGlite or pg-mem: not the same engine, so triggers and constraints could differ), Docker (one more install, heavy on Windows), or testing against the Supabase project (slow, shared, and tests would write into real data).
- **Trade-off accepted:** About 30 MB of PostgreSQL binaries in `node_modules` (a dev dependency, so not in production installs). The package is a beta release line, so the version is pinned exactly. The test count went from 146 to 125: the 50 Mongoose lock tests (one per Mongoose method) became 29 tests that run SQL against the real database.
### D-75 · Dialogs ignore the late close event from React's dev double-mount
- **Status:** Done · **Date:** 2026-12-04 · **Files:** `client/src/components/ui.jsx`
- **Decision:** `Dialog` only calls `onClose` when the `<dialog>` is really shut (`!ref.current.open`), and only calls `showModal()` if it is not already open.
- **Why:** Under `npm run dev`, React's StrictMode mounts, unmounts and mounts every component again. The unmount calls `close()`, and the browser fires the `close` event a moment later, after the dialog has reopened. That late event called `onClose`, so every dialog (New project, add work, edit client, invite) vanished the instant it opened. The production build has no double mount, which is why the browser walkthrough on the built app passed. Checked with Playwright on the dev server: before the fix "New project" never opened; after it, the dialog opens, creates a project, and closes with Escape, the backdrop and the close button.
- **Instead of:** Removing StrictMode (hides this class of bug instead of fixing it) or a ref flag set during cleanup (the flag is reset by the remount before the late event arrives, so it does not work).
- **Trade-off accepted:** None found: a real close (Escape, backdrop, button, or the parent unmounting it) still reaches `onClose`.

### D-76 · Time limits on database queries and browser requests
- **Status:** Done · **Date:** 2026-12-04 · **Files:** `server/src/db/index.js`, `server/src/middleware/errorHandler.js`, `server/src/scripts/seed.js`, `server/src/db/migrate.js`, `client/src/lib/api.js`, `server/tests/integration/timeouts.test.js`
- **Decision:** The database pool fails a query with no answer after 15 s (`query_timeout`), drops connections idle for 30 s, and turns on TCP keep-alive. The error handler answers such a failure with 503 "The database did not answer in time. Please try again." The browser's `api()` stops any request after 30 s with "The server took too long to answer." Seed and migrate allow 120 s, because they write a lot at once.
- **Why:** On the first real run against Supabase, an employee's Submit button stayed on "Working..." with no error. Supabase's logs showed the request never reached the database and nothing was stuck there, and the same click worked on a reload. The cause guessed at the time was a pooled connection that had died quietly. **Correction (D-78):** that guess was wrong. The browser tests found the real cause: the page never reset its "busy" state after Start, so the Submit button stayed on "Working..." and never sent anything; a reload reset it. The time limits stay, because a dead connection or a stuck server can still cause the same symptom, and a user cannot tell "still working" from "lost".
- **Instead of:** A server-side `statement_timeout` (sent to Supabase's pooler as a startup setting, which the pooler may not pass on, and it does not help when the connection itself is dead) or retrying automatically (a retried write could run twice; the user retrying after a clear message is safer).
- **Trade-off accepted:** A genuinely slow query over 15 s now fails instead of finishing. Nothing in the app comes close today; the gap analysis waits on the ML service with its own 20 s limit, outside the database. On their own, the time limits would not have fixed the bug that prompted them (see the correction above).

### D-77 · Tone check: do a comment's words match its stars? Evidence for HR only
- **Status:** Done · **Date:** 2026-12-04 · **Files:** `ml/app/tone.py`, `ml/app/main.py` (`POST /tone`), `ml/research/sentiment.py`, `ml/notebooks/sentiment.ipynb`, `ml/reports/sentiment_comparison.md`, `ml/data/raw/sentiment/`, `server/db/migrations/002_rating_tones.sql`, `server/src/services/analysis.js` (`updateTones`), `server/src/services/views.js` (`gapCardDetail`), `client/src/pages/hr/GapCards.jsx`, `server/src/scripts/seed.js` · Replaces PL-05's "deferred"
- **Decision:** After each gap analysis run, every rating comment not yet judged is sent to the ML service's `/tone`. A TF-IDF (words and word pairs) + logistic regression model, trained on real human-labelled text (Stanford Sentiment Treebank phrases and the Customer Review data), says whether the comment sounds negative, neutral or positive. The comment "disagrees" with its stars only when the model is at least 80% sure: 4-5 stars with clearly negative words, or 1-2 stars with clearly positive words; 3 stars never disagrees. The result is stored in `rating_tones` (one row per comment, with the model's name) and shown only to HR, on the Gap Card: a count in the summary ("In 2 of Rahul's 8 comments, the words and the stars disagree") and a note next to each such comment. It never raises a Gap Card. The demo company's biased manager now writes comments that follow the real quality of the work while his stars follow his bias, so the pattern is visible in the demo.
- **Why:** The synopsis listed the sentiment check (a "Could") and the product brief had cut it as "AI for show". Built this way it adds something the stars cannot: a manager who writes "Excellent work, well tested" and gives 2 stars has contradicted himself in his own words, which is a concrete question HR can ask. Evidence-only, because the model is not trained on workplace text. On a real dataset it never saw (2,000 UCI Yelp and Amazon sentences), its calls at 80% confidence are right 96% of the time, and 90% on held-out product reviews; it beat VADER (a ready-made word-list model) and Naive Bayes on every test (`ml/reports/sentiment_comparison.md`). The 0.8 threshold follows objective O3: a wrong note about a manager is worse than a missed one.
- **Instead of:** DistilBERT, which the synopsis planned with this model as the fallback. It could not be downloaded in the build environment (Hugging Face is not reachable there), it would add about 260 MB plus PyTorch to a service meant for free hosting, and the simpler model already meets the bar for evidence-only use. Also instead of: showing tone to the manager or employee (it would read as an accusation from a model), or letting it raise cards (not reliable enough on workplace language).
- **Trade-off accepted:** The model reads praise well but misses much workplace criticism ("Late and needed rework" comes out neutral, below the threshold), so today it mostly catches praise with low stars, not criticism with high stars. The threshold keeps those misses silent rather than wrong. Training takes about 20 seconds, so the ML service builds the model in the background at start-up and caches it in `ml/.cache/` (keyed to the data, the code and the scikit-learn version); until then `/tone` answers 503 and the comments are judged on the next run. English only. 8.4 MB of text data added to the repository.

### D-78 · Browser tests of the whole loop, on the dev servers, in CI
- **Status:** Done · **Date:** 2026-12-04 · **Files:** `e2e/playwright.config.js`, `e2e/tests/loop.spec.js`, `.github/workflows/ci.yml` (job `e2e`), and the fix in `client/src/pages/**` (busy state)
- **Decision:** Eight Playwright tests walk every role through the loop in Chromium: the manager creates a project and gives work to Priya through the dialogs, Priya starts and submits it, Rahul rates it (2 stars, with a comment that praises the work) and sends it, the client rates on the link and a second use is refused, Priya sees both ratings, HR's Gap Card shows "Words sound positive, stars say 2" next to that comment, every dialog stays open until closed, and the audit log records the client's rating. They run against the **dev** servers (`npm run demo`, the Vite dev server, the ML service), which Playwright starts itself, and as a fourth job on GitHub Actions. Fixed on the way: every button that shows "Working..." now resets in `finally`, not only after an error. A sweep of every screen for every role, on a desktop and a 390-pixel phone, found one more: on HR's People page, a screen-reader-only "Actions" label escaped the table's scroll box, so the whole page scrolled sideways on phones (the scroll box is now `relative`).
- **Why:** Two bugs reached the first real run that 160 unit and API tests did not catch, because nothing tested the screens: dialogs closing the moment they opened (D-75, only in development mode) and the Submit button stuck on "Working..." after Start. The second was first blamed on the database (D-76); the browser test reproduced it in one run and showed the real cause: `OpenTask` set `busy` before a request and reset it only on failure, and because the same row stays on screen when work moves from "assigned" to "in progress", the button stayed disabled. Both bugs were put back on purpose once each to confirm the tests catch them: with either one present, a test fails.
- **Instead of:** Testing the production build (StrictMode is off there, so the D-75 bug would pass), component tests with a fake DOM (they would not show a dialog closing or a real request), or more manual walkthroughs (they missed both bugs).
- **Trade-off accepted:** The tests share one demo company and run in order, so one failure skips the rest. They take about 30 seconds locally plus start-up (longer in CI, where Chromium and PostgreSQL are installed and the tone model is built). The tone test waits up to about two minutes for the ML service to build its model.

### D-79 · The login limit counts failed attempts only
- **Status:** Done · **Date:** 2026-12-04 · **Files:** `server/src/middleware/rateLimits.js`, `server/tests/integration/loginLimit.test.js` · Changes D-43
- **Decision:** The login limit (20 per address per 15 minutes) now counts only failed logins (`skipSuccessfulRequests`). The message says "Too many failed login attempts".
- **Why:** The screen sweep for D-78 logged in 20 times in a few minutes and got locked out with 429. The same would happen in a demo or a viva that switches between HR, manager and employee a few times, or to a team sharing one office network, and the lock lasts 15 minutes. The limit exists to stop password guessing, and guessing means failed attempts. A test logs in 25 times successfully without a block, then shows that the 21st wrong password is blocked (and a correct one after it, so a guesser cannot test a found password); with the old setting the test fails.
- **Instead of:** Raising the limit (still locks out a busy office, and lets guessers try more) or switching limits off for the demo (the demo should behave like the product).
- **Trade-off accepted:** Someone who already knows a password can log in as often as they like; that is not what a login limit protects against.

### D-80 · Hosted on Vercel: web app and API in one project, ML service in another
- **Status:** Done · **Date:** 2026-12-04 · **Files:** `vercel.json`, `api/index.js`, `ml/vercel.json`, `ml/api/index.py`, `ml/app/main.py`, `server/src/services/analysis.js` (`schedule`)
- **Decision:** Two Vercel projects linked to the GitHub repository, both redeployed on every push to `main`, both running in Mumbai (`bom1`) next to the Supabase database. **fairview** (repository root, `fairview-ai.vercel.app`) builds the React app into static files and runs the whole Express API as one serverless function (`api/index.js`), which opens a pool of 3 connections per instance and runs the migrations once. **fairview-ml** (root `ml/`, `fairview-ml-ai.vercel.app`) runs the FastAPI service as a Python function with Vercel's large-function support switched on (`VERCEL_SUPPORT_LARGE_FUNCTIONS=1`, beta, up to 5 GB): its build trains the tone model once and ships the cached model with the function, so a cold start loads it in seconds, and `/tone` loads it on first use if the start-up hook has not run. The database stays on Supabase (transaction pooler, port 6543, made for many short-lived connections), email goes through SMTP, and the two projects share an `ML_API_KEY`. On Vercel the gap analysis after a client's rating runs straight away under `waitUntil`, because a 3-second timer would be frozen with the function once the response is sent.
- **Why:** The final evaluation requires the project to be deployed and working, and the rating link has to open on a client's phone, not on `localhost`. Vercel was already connected. scikit-learn, SciPy and NumPy together come to 274 MB, over the standard 225 MB function limit, so the first attempt failed; the large-function setting lifts the limit. Hugging Face Spaces (now paid for Docker) and Render (a second account, a free service that sleeps and retrains on every wake) were considered and set aside.
- **Instead of:** Rewriting the models without scikit-learn to fit the standard limit (would make the deployed models differ from the ones evaluated in the report), Render or Hugging Face as above, or putting the ML code inside the Node API (two languages in one function).
- **Trade-off accepted:** Large functions are a beta feature. Serverless instances do not share memory, so the API's rate limits are per instance and weaker than on one server. The daily reminder script (`npm run reminders`) is not scheduled online yet. The first request after a quiet spell is slower (cold starts). Secrets (`DATABASE_URL`, `SMTP_URL`, `ML_API_KEY`, `JWT_SECRET`) are set in Vercel's settings and never committed.

### D-81 · New logo: the square and the circle overlap
- **Status:** Done · **Date:** 2026-12-04 · **Files:** `client/src/components/Layout.jsx` (`Logo`), `client/public/favicon.svg`, `docs/assets/*.png`, `docs/FairView_Project_Report.*`, `docs/FairView_Presentation.pptx`
- **Decision:** The mark is now the manager's square and the client's circle drawn as outlines that overlap, with the overlapping half of the circle filled in. The square keeps the manager's indigo and the circle the client's teal, the same colours as the `Pair` marks, so the logo and the rating display tell the same story. The favicon is the same mark on the dark tile, with thicker lines so it holds at 16 px. The wordmark and the rest of the interface are unchanged.
- **Why:** The old mark (a square and a ring joined by a line) read as a slider, not as a brand. Overlapping shapes say what FairView does, two views of the same work and the place where they meet, and stay recognisable at favicon size.
- **Instead of:** A full visual redesign with a new palette (samples were made and set aside; the current interface stays) or a text-only logo (no icon for the browser tab).
- **Updated with it:** the README banners (`docs/assets/banner-*.png`), the showcase image and the app screenshots (retaken from the running demo, not edited), the report cover and its screenshots (`docs/FairView_Project_Report.docx` and `.pdf`), and the title slide (`docs/FairView_Presentation.pptx`). The client's rating page and its GIF never showed the logo, so they are unchanged.
- **Trade-off accepted:** The screenshots are from a fresh demo run, so the dates in them (such as "Last analysis") are the day they were retaken.

### D-82 · A public front page at `/` that says what FairView is
- **Status:** Done · **Date:** 2026-12-04 · **Files:** `client/src/pages/Landing.jsx`, `client/src/App.jsx` (`Home`)
- **Decision:** Someone who is not logged in and opens the site's address now sees a short front page instead of being sent straight to the login form. It uses the app's own colours, font and marks, and has five parts: the promise and two buttons (set up a company, log in) next to the demo's real Gap Card example (manager 2.9, clients 4.4 on the same 15 pieces of work); how it works in three steps, marked with the manager's square, the client's ring and the logo; three reasons both sides can trust it; the result on real judging data; and a closing call to start with one team. Logged-in users still go straight to their own page.
- **Why:** A judge, a recruiter or an HR head who opens the link first saw only "Log in", with no idea what the product does. Every claim on the page is something the product does today, and every number comes from the evaluation (D-52, ML_REPORT); there are no made-up customers or quotes.
- **Instead of:** A separate marketing site (a second thing to deploy and keep in step) or a longer page with feature grids and pricing (nothing to price yet).
- **Trade-off accepted:** The front page is part of the app bundle, so it loads the same JavaScript as the app.

### D-83 · ML service: FastAPI telemetry off, FastAPI pinned
- **Status:** Done · **Date:** 2026-12-05 · **Files:** `ml/app/main.py`, `ml/requirements.txt`
- **Decision:** The FastAPI app is created with its built-in telemetry switched off (`tracing`, `metrics` and `logs` all false), and FastAPI is pinned to the exact version the ML tests pass with (0.165.0) instead of "0.115 or later".
- **Why:** On 4 Dec 2026 every request to the online ML service failed with a 500, so the gap analysis showed "ML service answered 500". The logs showed the crash inside FastAPI's own telemetry layer, before any FairView code ran: Vercel's Python runtime now sets up OpenTelemetry, which switches FastAPI's telemetry on, and FastAPI then calls the logging API with arguments the runtime's OpenTelemetry version does not accept. It was reproduced locally by switching on a tracer provider (TypeError without the fix, 200 with it). We do not export traces, so nothing is lost by turning it off. The open version range let each redeploy pick up whatever was newest.
- **Instead of:** Pinning FastAPI to a version from before the telemetry layer (0.140), which is older than the one tested; or removing Vercel's OpenTelemetry, which is not under our control.
- **Trade-off accepted:** FastAPI security fixes now need a deliberate version bump.

### D-84 · Login and sign-up pages link back to the front page
- **Status:** Done · **Date:** 2026-12-05 · **Files:** `client/src/pages/Auth.jsx` (`AuthFrame`)
- **Decision:** On the login, sign-up and invite pages, the FairView logo is now a link to `/`, and a "Back to home" link sits at the top right.
- **Why:** After D-82 added the front page, a visitor who clicked "Log in" or "Set up your company" had no way back except the browser's back button. The logo alone is not enough, because not everyone knows a logo is clickable; the words say it.
- **Instead of:** Only the logo as a link (hidden to many people) or a back arrow (needs an icon and a label anyway).
- **Trade-off accepted:** None worth noting.

### D-85 · The client must be a real outsider: own domain refused, personal email flagged
- **Status:** Done · **Date:** 2026-12-05 · **Files:** `server/src/utils/clientEmail.js`, `server/src/routes/projects.js` (`checkClient`), `server/db/migrations/003_client_added_by.sql`, `server/src/db/rows.js` (`project`), `server/src/services/views.js` (`gapCardDetail`), `client/src/pages/Projects.jsx`, `client/src/pages/hr/GapCards.jsx`
- **Decision:** Three checks on the client contact. (1) An email on the company's own domain (the domain of any of its users, personal domains aside) is refused, like an email of a FairView user already was. (2) A personal address (Gmail, Yahoo, Outlook and similar) is allowed but flagged "Personal email". (3) The project records who chose the contact (`client_added_by_role`: HR or the manager); a manager's choice is flagged "Chosen by the manager". HR alone sees the flags: on the project list (personal emails), on the project page (both, with a sentence when they come together), and on every rating of a Gap Card, which also counts the ratings that came from a personal address the manager chose.
- **Why:** A manager can create his own project and type in any client email, so the easiest way to game FairView was a friend posing as the client. A colleague on the company domain is never a client, so that is refused outright. A personal address is sometimes a real client (a small business owner), so refusing it would block real use; flagging it, together with who chose it, puts the decision with HR, who can check.
- **Instead of:** Refusing personal emails (blocks real small clients); HR approval of every manager-chosen contact (slows every project; the flag gives the same signal where it matters); verifying the client by a code sent to the client company's domain (the right next step, but it needs a confirmation round trip).
- **Trade-off accepted:** A manager can still use a friend at a real-looking company domain, and a client can still forward the link. Older projects have no record of who chose the contact.

### D-86 · Account and legal basics: password reset, email check, consent, privacy pages, erasure
- **Status:** Done (live since 2026-12-05) · **Date:** 2026-12-05 · **Files:** `server/db/migrations/004_account_basics.sql`, `server/src/services/accounts.js`, `server/src/services/erasure.js`, `server/src/services/emails.js`, `server/src/services/links.js`, `server/src/routes/auth.js`, `server/src/routes/privacy.js`, `server/src/middleware/auth.js` (`requireVerified`, password-change check), `client/src/pages/Auth.jsx`, `client/src/pages/Legal.jsx`, `client/src/pages/hr/Privacy.jsx`, `client/src/components/Layout.jsx`
- **Decision:**
  - **Forgot password:** a signed link (the same HMAC scheme as invites and rating links: nothing secret stored) with a one-time nonce, valid one hour. The request always answers the same, so it cannot reveal who has an account; only active accounts with a password get an email. A reset ends every older login: `requireAuth` refuses tokens issued before `password_changed_at`.
  - **Email check:** whoever signs a company up must use a link sent to their email before adding people or projects (both send email in the company's name). People added by HR prove their email by the invite link, so they and all existing accounts count as verified (the column defaults to now()).
  - **Consent:** sign-up requires ticking "I accept the Terms and have read the Privacy Policy"; the time and the version (`TERMS_VERSION`, 2026-12-05) are stored. Joining by invite states the same and records it. The client's rating page links to the Privacy Policy.
  - **Privacy Policy and Terms:** public pages in plain words. Under India's DPDP Act, 2023, the company using FairView is the Data Fiduciary and FairView processes data for it, so requests (access, correction, erasure, grievance) go to the company's HR.
  - **Erasure:** HR erases a deactivated person, or a client no active project uses, from a new Privacy page. Names and emails are replaced everywhere, including inside locked ratings and the audit log; the ratings stay as numbers with no name. The database allows this only inside a transaction that sets `fairview.erase`, and then only for the personal columns: a score, comment, date, delete or truncate is still refused (tested).
- **Why:** Before this, a forgotten password meant asking HR to start over, anyone could sign a company up with someone else's email and send invites in its name, and there was no lawful way to remove a person's details, because the locks refuse every change. A product that companies pay for, under the DPDP Act, needs all of these.
- **Instead of:** Deleting ratings on request (breaks the core promise and every comparison that used them; an anonymous rating identifies no one); a database-stored reset token table (the signed-link scheme already gives one-time links with nothing secret stored); blocking unverified HR from logging in (they would not be able to find the resend button).
- **Trade-off accepted:** Comments and task titles typed by people may still contain a name; erasure does not rewrite free text. The policy pages are a plain-words first version, not legal advice: a lawyer should review them before a paying customer.

### D-87 · Import a project's work from a CSV file
- **Status:** Done · **Date:** 2026-12-05 · **Files:** `server/src/services/taskImport.js`, `server/src/routes/projects.js` (`POST /api/projects/:id/tasks/import`), `client/src/pages/Projects.jsx` (`ImportWork`), `server/tests/integration/taskImport.test.js`, `e2e/tests/pilot.spec.js`
- **Decision:** The project's manager uploads a CSV with one row per piece of work: `title`, `assignee` (the employee's email, or her full name exactly as in FairView) and an optional `description`. A Jira "Export CSV" works as it is: `Summary`, `Assignee` and `Description` are read and every other column is ignored. Every line is checked first; if any line is wrong (unknown or inactive person, empty title, a name shared by two employees, work already on the project, the same line twice), **nothing** is added and the reply lists every problem with its line number. Otherwise all rows are added in one transaction, each with its own `task.create` audit entry marked "CSV import". At most 500 rows.
- **Why:** In a pilot, a manager already has his task list in Jira or a spreadsheet. If he must type every task again into FairView, he stops after a week, and without tasks there is nothing for the client to rate. All or nothing, plus refusing work already on the project, makes uploading a corrected file (or the same file twice) safe: there is never a half-imported list to clean up.
- **Instead of:** A live Jira connection (needs OAuth, a Jira app and a company's admin approval: too much before one pilot has shown clients rate); importing the good lines and skipping the bad ones like the people import (a second upload of the fixed file would then add the good lines twice, or need the manager to cut them out); `name` as a title header (a people file uploaded by mistake would become tasks named after people).
- **Trade-off accepted:** The import is a copy, not a sync: new tickets in Jira need a new upload, and a ticket renamed in Jira is not renamed here. Matching by full name only works when the Jira name and the FairView name are written the same; otherwise the line asks for an email.

### D-88 · Weekly client digest: one email a week, every piece rated on one page
- **Status:** Done · **Date:** 2026-12-05 · **Files:** `server/db/migrations/005_weekly_digest.sql`, `server/src/services/digests.js`, `server/src/services/workflow.js` (`deliverTask`), `server/src/routes/projects.js` (`PATCH /:id/client-emails`), `server/src/routes/digests.js`, `server/src/routes/public.js`, `server/src/jobs/weeklyDigest.js`, `server/src/routes/jobs.js`, `vercel.json` (`crons`), `client/src/pages/Digest.jsx`, `client/src/pages/Projects.jsx`, `client/src/pages/manager/Review.jsx`, `server/tests/integration/digest.test.js`, `e2e/tests/pilot.spec.js`
- **Decision:**
  - Each project has a setting **Rating emails**: one email for each piece of work (as before), or **one email a week**, the default for new projects in the web app. The project's manager or HR can change it; the change is logged.
  - On a weekly project, delivering work creates the one-time rating link as before but sends nothing, and the link lives 7 days longer (21 instead of 14) because it may wait a week for the email.
  - Every Monday at 9 am India time (03:30 UTC), a Vercel Cron Job calls `GET /api/jobs/weekly-digest` with the secret `CRON_SECRET` as a Bearer token (compared in constant time; without it, or when `CRON_SECRET` is not set, the route answers 404). The run groups every waiting link by client and sends each client **one** email listing the week's work. Its link (signed for the purpose `digest`) opens a page where each piece has its own stars. Each rating is sent through that piece's own one-time link, so the locks, the blind rule and every check of a single rating apply unchanged. The client can rate some now and the rest later.
  - HR has a **Send weekly emails now** button (for a demo, or after a holiday). Running twice is safe: a link joins a digest only while it has none and was never sent, and a digest is emailed only while it is unsent. A failed email stays unsent and is tried again on the next run. A link on an "each" project whose email failed is also picked up, so the weekly run doubles as a retry.
  - Work sent in a digest gets no separate reminder: next week's digest is the reminder. Erasing a client also wipes their name and email from digests.
- **Why:** The whole product depends on clients answering. A client who receives ten separate emails in a week answers the first two and ignores the rest. One email a week, read in a minute, asks much less. It is the "weekly digest email" proposed in the product brief (section 6).
- **Instead of:** A daily digest (still many emails for a busy client); putting all the week's ratings behind one combined token (a new rating path to secure and test, when the per-piece links already do it); Vercel Schedules with a private function (tried first: the beta is not offered on this account yet, so the schedule never appeared; Cron Jobs are available on the free plan).
- **Dependencies:** `npm audit fix` updated `cross-spawn` (a critical warning); `npm audit --omit=dev` reports 0 problems.
- **Trade-off accepted:** On a weekly project the client rates up to a week later, so memory of the work is a little older. On the free plan a Cron Job may start any time within its hour, so the email can arrive up to an hour late. If a Monday run fails, HR's button sends the same emails, and the run after picks up anything left. The route is public, so it rests on `CRON_SECRET` staying secret (stored only in Vercel, never in the code). Whether one email a week really raises the answer rate is unproven until the pilot measures it.

### D-89 · Review fixes: complete erasure, lasting client flags, no double weekly email
- **Status:** Done · **Date:** 2026-12-23 · **Files:** `server/db/migrations/006_erasure_flags_digest.sql`, `server/src/services/erasure.js`, `server/src/services/views.js`, `server/src/services/workflow.js` (`createLink`), `server/src/services/digests.js` (`sendDigest`), `server/tests/integration/reviewFixes.test.js`, `erasure.test.js`, `digest.test.js` · Changes D-85, D-86, D-88
- **Decision:**
  - **Erasure** also cleans the client's email from the audit log's `actor_label` ("client olga@...") and the person's name from "Assigned to ..." lines. `actor_label` joins the few columns an erasure may change. The migration cleans what earlier erasures left behind.
  - **Client flag:** who chose the contact (HR or the manager) is stored on each rating link when it is made, and Gap Cards read it from there. The migration fills it in for existing links.
  - **Weekly email:** a run claims a digest (`sending_at`) before emailing it, so only one run can send it. A failed send gives the claim back; a claim older than 10 minutes counts as abandoned and can be taken over.
- **Why:** A review of D-85 to D-88 reproduced four bugs. The Privacy page promised that details are replaced in every audit entry, and they were not. When HR replaced a doubtful contact, the warning on that contact's past ratings disappeared, just when HR needed it. HR's button during the Monday run sent the client the same email twice.
- **Instead of:** Replacing the person's name in every audit line (names are not unique: erasing "Aman" would damage "Amanda"), so only lines about that person's own tasks change.
- **Trade-off accepted:** If a run dies after the email went out but before that is saved, the client can still get it twice. The other choice, never retrying, could lose the email.

### D-90 · Designed emails: every email has an HTML version, with tappable stars in the rating email
- **Status:** Done · **Date:** 2026-12-26 · **Files:** `server/src/services/emailLayout.js`, `server/src/services/emails.js`, `server/src/services/digests.js` (`digestEmail`), `server/src/services/mailer.js`, `client/public/email-logo.png`, `client/src/pages/Rate.jsx`, `server/tests/unit/emailDesign.test.js`, `digest.test.js`
- **Decision:** Every email (rating request, reminder, weekly digest, invite, password reset, email check) is now sent as a designed HTML email **and** the same plain text as before. One layout in `emailLayout.js`: the FairView logo and name, a white card on the app's paper colour, a heading, a box of facts (work, project, built by), one coloured button, a green note for "this cannot be changed", and a footer saying why the person got the email with a link to the Privacy page. The rating email has **five tappable stars**: each opens the rating page with that score already picked (`?score=1..5`), and the client still presses Send there.
- **Why:** The client is the person who gains least from FairView, and a plain-text email with a bare link looks like spam or a phishing mail; it is easy to ignore. A clear card with the work's name and one-tap stars asks less of them and looks like it comes from a real product.
- **Instead of:** Submitting the rating straight from the star link (email security scanners open every link in a message, so they would rate the work by themselves, always with the first star); an email template library such as MJML (another build step for six emails); a logo as SVG (Gmail and Outlook don't show SVG, so the logo is a PNG and the name next to it is text, which shows even with images off).
- **Safety:** Every name, title and comment in an email was typed by someone, so `esc()` escapes all of it before it reaches the HTML. Tests put `<script>` into a work title and check it arrives as text.
- **Trade-off accepted:** Email apps differ: tables and inline styles only, no web fonts in most apps (it falls back to Segoe UI or Roboto), and Gmail's dark mode may recolour it. The plain-text part stays for people who read mail as text.

## Known gaps (left on purpose for now)

| Gap | What could go wrong | Status |
| --- | --- | --- |
| No rate limit on login or blocked routes | Password guessing; audit log spam | Fixed (D-43) |
| Unknown email answers faster (D-25) | Someone could find out which emails exist | Fixed (D-43) |
| `seed.js` has no 5 s timeout | Waits 30 s on a wrong address | Fixed: the seed uses `connectDB` |
| Role change waits for token expiry (D-03) | Old role works for hours | Fixed (D-40) |
| No transactions (D-28) | Rare inconsistent states | Fixed (D-39) |
| Tests never touch a real database (D-31) | Database-level bugs go unseen | Fixed (D-49) |
| Lists have limits, not paging (D-60) | A big company cannot see everything | Open |
| Lock is enforced by our code only (D-13) | A database admin can still edit | Fixed for everyone except the table owner (D-73); fully: hashed records |
| Changes to immutable fields are silently ignored | A mistake gives no warning | Fixed: the database refuses them with an error (D-73) |
| Rate-limit counters are per server (D-43) | Limits weaker with several servers | Open: shared store when scaling |
| Sign-up email not verified (D-44) | Fake companies | Fixed (D-86) |
| Supabase free projects pause after a week without use (D-72) | The API can't connect until the project is restored in the dashboard | Open: a paid plan, or any activity once a week |
| Tasks rated in one sitting may not be independent (D-71) | Many small tasks from one sprint count as many separate judgements, so a card could appear too early | Open: count per deliverable, or group tasks by sprint in the z-score |
| Client contact could be a friend's email (D-46) | A manager rates through someone he knows | Partly fixed: own domain refused, personal and manager-chosen contacts flagged for HR (D-85) |
| Forwarded rating links (D-42) | Someone other than the client rates | Open |
| No data-deletion process (D-59) | Privacy requests | Fixed (D-86) |
| Managers retype their task list into FairView | They stop using it after a week | Fixed: CSV and Jira export import (D-87); a live Jira sync is still open |
| One rating email per piece of work | Busy clients stop answering | Fixed: weekly digest (D-88); whether it raises answers is for the pilot to show |
| Reminders run only when someone runs the script | No reminders online | Open: weekly digest work needs none (D-88); "each" projects still do |
| Tone check misses much workplace criticism (D-77) | "Criticism with high stars" is rarely shown | Open: retrain on real workplace comments from a pilot company |

## Planned (from the synopsis)

| ID | Plan | Status |
| --- | --- | --- |
| PL-01 | Frontend: React + Vite + Tailwind + Recharts | Done (D-61 to D-64) |
| PL-02 | ML as a separate Python service (FastAPI) | Done (D-54) |
| PL-03 | Z-score gap analysis first | Done, threshold changed to 2.5 (D-52) |
| PL-04 | Isolation Forest second | Done, as a ranking only (D-53) |
| PL-05 | Sentiment check on feedback text (DistilBERT, TF-IDF fallback) | Done as the tone check, with the TF-IDF + logistic regression model; evidence only (D-77) |

## Proposed (from the Problem and USP doc)

| ID | Proposal | Outcome |
| --- | --- | --- |
| P-01 | The client rates each piece of work | Accepted (D-34) |
| P-02 | 1 to 5 stars on both sides | Accepted (D-34) |
| P-03 | One-time rating link, no client account | Accepted (D-42) |
| P-04 | Work share only for shared work | Replaced: one owner per piece of work (D-36) |

---

## Template for new entries

```
### D-xx · Short title
- **Status:** Done · **Date:** YYYY-MM-DD · **Files:** path/to/file.js
- **Decision:** What we chose.
- **Why:** The reason.
- **Instead of:** What else we could have done, and why we didn't.
- **Trade-off accepted:** What we gave up.
```
