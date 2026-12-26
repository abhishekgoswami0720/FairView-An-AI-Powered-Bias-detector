<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.png">
    <img src="docs/assets/banner-light.png" alt="FairView. Every rating gets a second witness. Example: on the same 15 pieces of work, the manager gave 2.9 stars and clients gave 4.4, so a Gap Card was raised for HR." width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/abhishekgoswami0720/FairView-An-AI-Powered-Bias-detector/actions/workflows/ci.yml"><img src="https://github.com/abhishekgoswami0720/FairView-An-AI-Powered-Bias-detector/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://fairview-ai.vercel.app"><img src="https://img.shields.io/badge/live-fairview--ai.vercel.app-0e8a72?labelColor=1b2430" alt="Live: fairview-ai.vercel.app"></a>
  <img src="https://img.shields.io/badge/status-ready_for_a_pilot-9a6412?labelColor=1b2430" alt="Status: ready for a pilot">
  <img src="https://img.shields.io/badge/API-Node_22_%2B_Express_5-3d4fb8?labelColor=1b2430" alt="API: Node 22 and Express 5">
  <img src="https://img.shields.io/badge/ML-Python_%2B_FastAPI-0e8a72?labelColor=1b2430" alt="ML: Python and FastAPI">
  <img src="https://img.shields.io/badge/app-React_19-3d4fb8?labelColor=1b2430" alt="App: React 19">
</p>

<p align="center">
  <a href="https://fairview-ai.vercel.app"><b>Live demo</b></a>&emsp;
  <a href="#how-it-works"><b>How it works</b></a>&emsp;
  <a href="#run-it-on-your-computer"><b>Run it locally</b></a>&emsp;
  <a href="#does-the-detector-work"><b>Does it work?</b></a>&emsp;
  <a href="docs/PRODUCT_BRIEF.md"><b>Product brief</b></a>&emsp;
  <a href="Decision.md"><b>Every decision</b></a>
</p>

<br>

In IT services, a client sees an engineer's work every two weeks. Once a year, one manager rates that engineer from memory, and nobody checks the rating.

**FairView asks the client too.** When a client accepts a piece of work, they rate it with one tap. The manager has already rated the same work, before the client saw it. Both ratings are locked. When one manager keeps rating one person far below what clients see, HR gets a **Gap Card** with every rating behind it, before the calibration meeting, not after the resignation.

> [!TIP]
> **Try it live: [fairview-ai.vercel.app](https://fairview-ai.vercel.app)**. Log in as `hr@fairview.test`, `rahul@fairview.test` (manager) or `priya@fairview.test` (engineer), password `password123`. The demo company, Bluepeak Digital, already has two Gap Cards. The first visit after a quiet spell takes a few seconds while the server wakes up.

<p align="center">
  <img src="docs/assets/showcase.png" alt="Left: HR's Gap Card for Rahul Verma and Priya Sharma. On the same 15 pieces of work, Rahul gives Priya 2.9 stars and clients give 4.4, with a chart of every rating. Right: a client rating a piece of work with five stars on a phone." width="100%">
</p>

## The problem, in one scene

An engineer in Pune shows her work to a US client in every sprint review. The client tries it, says *"this is great"*, and accepts it. That happens about 25 times a year.

In March, her manager fills in the appraisal form from memory. The client's praise lives in a meeting and a few emails, so it isn't in front of him. She gets *"meets expectations"*, has nothing to appeal with, and starts looking for another job.

The one person who saw every piece of her work was never asked.

<table>
  <tr>
    <td width="33%" valign="top"><h3>62% vs 21%</h3>In one well-known study, 62% of the differences between people's ratings came from the rater's own habits. Only 21% came from actual performance.<br><sub><a href="https://www.hcamag.com/nz/news/general/the-big-risk-to-your-performance-ratings/146571">Scullen, Mount and Goff (2000), via HCA Magazine</a></sub></td>
    <td width="33%" valign="top"><h3>59.5 lakh</h3>That's how many people work in India's tech industry (FY26). Many of them work on client projects, where a client accepts their work every sprint.<br><sub><a href="https://www.thecore.in/business/ai-dampens-tech-hiring-in-india-23-growth-in-fy26-vs-fy25-859053">Nasscom Strategic Review 2026, via The Core</a></sub></td>
    <td width="33%" valign="top"><h3>0.5× to 2×</h3>Replacing an employee costs half to two times their yearly salary. 52% of people who quit say their company could have done something to keep them.<br><sub><a href="https://www.gallup.com/workplace/247391/fixable-problem-costs-businesses.aspx">Gallup (2019)</a></sub></td>
  </tr>
</table>

## How it works

```mermaid
flowchart LR
    M["<b>Manager rates 1-5</b><br/>before the client<br/>sees the work<br/><i>locked</i>"] -- "work delivered,<br/>email link sent" --> C["<b>Client taps 1-5</b><br/>no login<br/><i>locked</i>"]
    C --> R["Both ratings on<br/>the engineer's record"]
    C --> A{"10+ rated<br/>pieces for<br/>this pair?"}
    A -- "unusual gap<br/>for this manager" --> G["<b>Gap Card for HR</b><br/>every rating behind it;<br/>HR records an outcome"]
    A -- "ordinary gap" --> N["Nothing raised"]

    classDef mgr fill:#e3e6f7,stroke:#3d4fb8,color:#1b2430
    classDef cli fill:#dcf1ec,stroke:#0e8a72,color:#1b2430
    classDef look fill:#f8ecd4,stroke:#9a6412,color:#1b2430
    classDef plain fill:#ffffff,stroke:#5b6573,color:#1b2430
    class M mgr
    class C cli
    class G look
    class R,A,N plain
```

| Who | What they do | What it costs them |
| --- | --- | --- |
| **Engineer** | Submits work with a link, as she does today | Nothing new |
| **Manager** | Picks 1 to 5 stars, then presses *Rate and send to client* | One tap per piece of work |
| **Client** | Opens the email, taps 1 to 5 stars, adds a comment if they want | About 10 seconds, no account (our design target, not yet measured with real clients) |
| **HR** | Reads a Gap Card before the calibration meeting and records what they found | A couple of minutes per card |

**A gap is not a verdict.** The analysis compares each manager-employee pair with how the *same manager* rates his other people against *their* clients. A strict manager who rates everyone below clients raises nothing. A Gap Card appears only when one pair stands out (z-score beyond ±2.5, over at least 10 pieces of work), and it says *worth a look*, never *biased*.

**Words against stars.** On the Gap Card, HR also sees when the manager's own comment contradicts his score, like *"Excellent work, well tested"* with 2 stars. A language model trained on real labelled reviews reads every comment and only speaks up when it is at least 80% sure (right 96% of the time on reviews it never saw). It is evidence for HR's conversation, never a reason for a card on its own.

## The client's part takes one tap

<table>
  <tr>
    <td width="46%" align="center"><img src="docs/assets/client-rating.gif" alt="A client opens the email link on a phone, taps five stars, adds a comment and sends the rating. The thank-you page says the rating is now on the engineer's record and nobody can change it." width="300"></td>
    <td valign="middle">
      <p>The client gains the least from FairView, so their part is built to cost almost nothing.</p>
      <ul>
        <li><b>No account, no password.</b> One link in an email, opened on a phone.</li>
        <li><b>Five large stars.</b> The comment box appears only after a star is picked, and it's optional.</li>
        <li><b>The button says exactly what it sends:</b> <i>Send 5 stars – Excellent</i>.</li>
        <li><b>The link is signed, works once and expires after 14 days</b> (21 when it waits for the weekly email). Opened again, it says <i>Already rated</i>.</li>
        <li><b>Neither side sees the other's rating first.</b> The manager rated before the work reached the client, and can't see or change the client's rating.</li>
      </ul>
    </td>
  </tr>
</table>

## What each person sees

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/assets/hr-overview.png" alt="HR overview: clients rated 40 of 43 delivered pieces of work, 2 Gap Cards worth a look, and each manager compared with clients.">
      <b>HR: Overview.</b> How much work clients have rated, how many Gap Cards are open, and each manager next to the clients. Warns when fewer than 40% of deliveries get a client rating, because then there is too little to compare.
    </td>
    <td width="50%" valign="top">
      <img src="docs/assets/manager-review.png" alt="Manager's review queue with star ratings for each submitted piece of work.">
      <b>Manager: Review work.</b> Rate each piece before it goes to the client. Work can't be delivered without a rating.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/assets/manager-team.png" alt="Manager's team page comparing his ratings with the clients' for each person.">
      <b>Manager: My team.</b> His own ratings next to the clients', person by person. He sees a gap before HR does.
    </td>
    <td width="50%" valign="top">
      <img src="docs/assets/employee-record.png" alt="Employee's record with the manager's and the client's rating for each piece of work.">
      <b>Engineer: My record.</b> Both ratings for every piece of work, shown only once both are in. Before that, she only sees that each side has rated.
    </td>
  </tr>
</table>

## Built so nobody can quietly bend a rating

- **Ratings are write-once.** The API refuses every edit or delete of a rating, for HR too, and writes each attempt to the audit log. PostgreSQL triggers refuse them as well, even SQL typed straight into the Supabase dashboard. *(Decision.md D-12, D-16, D-73)*
- **The manager rates first.** He rates before the client has seen the work, and can't deliver without rating. So he can't adjust his rating after seeing the client's. *(D-37)*
- **The engineer sees both ratings only when both are in**, so she can't ask a client for a better score after seeing a low one. *(D-45)*
- **Client links are signed and work once.** At most 3 links per piece of work; sending a new one cancels the old one. *(D-42)*
- **The client must be an outsider.** An email on the company's own domain is refused as a client. A free address (like Gmail), or a client the manager picked himself, is marked for HR on every rating. *(D-85)*
- **Multi-step writes are all-or-nothing** (PostgreSQL transactions), and each company only ever sees its own data. *(D-72, D-41)*
- **Rate limits, login timing guard and security headers** on the API. *(D-43)*

Every choice, what it replaced and what we gave up for it is in [Decision.md](Decision.md). How a request moves through the code, file by file, is in [flow.md](flow.md).

## Ready for a real team

What a company needs before it can try FairView for a few sprints:

| Feature | What it does | Why |
| --- | --- | --- |
| **Import work from a file** | The manager uploads a CSV, or a Jira *Export CSV* as it is, instead of typing every task again. If one line is wrong, nothing is added and every problem is listed with its line number. Uploading the same file twice adds nothing. *(D-87)* | A manager who has to type his task list twice stops after a week. |
| **One email a week to the client** | Each project chooses: an email per piece of work, or one email every Monday with all the week's work, rated on one page. HR can also send it at once. Running twice never sends twice. *(D-88)* | A busy client answers one email a week; ten separate emails get ignored. |
| **Account and legal basics** | Forgot password, email check at sign-up, agreeing to the terms, Privacy and Terms pages, and HR can erase a person's or a client's name and email without breaking the locked ratings. *(D-86, D-89)* | India's DPDP Act, and the first question any company's IT team asks. |
| **A front page** | [fairview-ai.vercel.app](https://fairview-ai.vercel.app) says what FairView is before anyone logs in. *(D-82)* | So a link shared with a company makes sense on its own. |

## Does the detector work?

**Tested on real ratings, not made-up ones.** Companies don't publish appraisals, so we used the closest real match: **136,861 scores from figure skating judges** at 17 international competitions (ISU data via BuzzFeed News, CC BY 4.0). It has the same structure as FairView: one judge (the "manager") scores a skater, and the other judges score the same performance (the "client"). It also has a documented bias to find: judges scoring skaters from their own country.

FairView's own code ran on it **without being told anyone's country** ([ml/reports/evaluation.md](ml/reports/evaluation.md)):

| Method | Pairs flagged | Same-country pairs flagged | Other pairs flagged | Same-country share of flags |
| --- | ---: | ---: | ---: | ---: |
| **FairView z-score (\|z\| ≥ 2.5)** | 10 | 7.1% | **0.3%** | **80%** (8 of 10) |
| Plain rule: average gap ≥ half a grade | 43 | 16.1% | 3.3% | 42% |
| Isolation Forest alone | 10 | 3.6% | 0.8% | 40% |

Only 12.8% of pairs are same-country, yet 8 of FairView's 10 flags were. The plain rule flags judges who are simply harsh or generous with everyone; FairView compares each judge with himself.

**Would a model trained on the answers do better?** No. On judges it had never seen, at the same 5% false-alarm rate, the z-score found 59% of same-country pairs; Logistic Regression and Random Forest, trained *with* the labels, found 49% and 37% ([ml/reports/model_comparison.md](ml/reports/model_comparison.md)).

> [!IMPORTANT]
> This is real rater bias, but in sport, not in a workplace. The label marks a known source of bias, so precision is a lower bound. A judge sees a skater only about 3 times, so these numbers are small; in the app a pair needs 10 rated pieces of work. No company has used FairView yet: a pilot is the next test. Dataset, EDA notebook and every method: [ml/ML_REPORT.md](ml/ML_REPORT.md).

## Why not just use 360 feedback?

Asking clients is not new. Comparing the client's rating with the manager's, on the same piece of work, is the part we didn't find elsewhere.

| What teams use today | What it does well | Where it falls short |
| --- | --- | --- |
| **Saving client praise** from email and Teams, and showing it at appraisal | Free, and the engineer controls it | Only praise gets saved, so it's easy to dismiss. Nothing is locked or compared. |
| **360 feedback in HR tools** ([Darwinbox](https://explore.darwinbox.com/resources/the-ultimate-guide-to-multi-stakeholder-feedback?hsLang=en), [Lattice](https://lattice.com/articles/what-is-360-degree-feedback), [Calamari](https://www.calamari.io/performance/external-feedback)) | Already inside the HR system, and can invite clients | Usually once a year, so memory again. Not tied to one piece of work. Nobody compares it with the manager's rating. |
| **Client satisfaction surveys** (CSAT/NPS) | The account team already runs them | About the whole account, not one person. B2B NPS surveys get about 12.4% response on average ([CustomerGauge](https://customergauge.com/blog/nps-survey-response-rate)). |

## Run it on your computer

The quickest look is the [live demo](https://fairview-ai.vercel.app). To run your own copy, you need **Node.js 22** (20 or newer works) and **Python 3.10+**. No database setup: `npm run demo` starts a throw-away PostgreSQL on your computer, with a demo company already in it. Everything is deleted when you stop it.

```bash
# Terminal 1: the ML service
cd ml
python -m venv .venv
source .venv/bin/activate              # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000

# Terminal 2: the API, with demo data
cd server
npm install
cp .env.example .env                   # Windows: copy .env.example .env
npm run demo                           # http://localhost:5000

# Terminal 3: the web app
cd client
npm install
npm run dev                            # open http://localhost:5173
```

Log in with the password `password123`:

| Who | Email | Look at |
| --- | --- | --- |
| HR | `hr@fairview.test` | Overview, two Gap Cards, People, Audit log |
| Manager | `rahul@fairview.test` | Review work (rate and send to the client), My team |
| Engineer | `priya@fairview.test` | My work, My record |
| Client | no login | Open `http://localhost:5173/dev/outbox` and click *Open as the client* |

The demo company, Bluepeak Digital, has two planted biases. The analysis raises exactly those two Gap Cards.

<details>
<summary><b>Using a real database (Supabase)</b></summary>

<br>

In the Supabase dashboard, open your project, press **Connect**, choose **Session pooler** and copy the URI. Put it in `DATABASE_URL` in `server/.env`, with your database password in place of `[YOUR-PASSWORD]`. Then run these instead of `npm run demo`:

```bash
npm run migrate            # creates the tables
npm run seed               # adds the demo company
npm run dev
```

Real emails: set `SMTP_URL` in `server/.env`. Without it, emails are printed in the terminal and shown on the *Dev outbox* page. Weekly client emails: run `npm run digest` once a week (online, a Vercel Cron Job does it every Monday at 9 am India time). Client reminders for projects that email each piece: run `npm run reminders` once a day.

More in each part's README: [server](server/README.md), [ml](ml/README.md), [client](client/README.md).
</details>

<details>
<summary><b>Running the tests</b></summary>

<br>

```bash
cd server && npm test                                               # 184 tests, throw-away real PostgreSQL
cd ml && pip install -r requirements-dev.txt && python -m pytest    # 28 tests
cd e2e && npm install && npx playwright install chromium && npx playwright test   # 12 browser tests of the whole loop
cd ml && python -m research.evaluate                                # re-runs the evaluation on the real judging data
```

All of them run on every push ([CI](.github/workflows/ci.yml)).
</details>

## What's inside

```mermaid
flowchart LR
    W["Web app<br/>React 19, Vite, Tailwind, Recharts"] -- "/api" --> S["API<br/>Node, Express 5, pg"]
    P["Client's rating page<br/>phone, no login"] -- "/api/public" --> S
    S --> D[("PostgreSQL<br/>on Supabase")]
    S -- "x-api-key" --> ML["ML service<br/>FastAPI: z-score,<br/>Isolation Forest,<br/>tone check"]
    S --> E["Email<br/>SMTP, or dev outbox"]
    V["Vercel Cron Job<br/>Mondays 9 am IST"] -- "weekly client email" --> S

    classDef app fill:#e3e6f7,stroke:#3d4fb8,color:#1b2430
    classDef cli fill:#dcf1ec,stroke:#0e8a72,color:#1b2430
    classDef plain fill:#ffffff,stroke:#5b6573,color:#1b2430
    class W,S app
    class P cli
    class D,ML,E,V plain
```

| Folder | What it is |
| --- | --- |
| [`client/`](client/) | Front page, web app for HR, managers and engineers, and the client's rating and weekly pages |
| [`server/`](server/) | API: workflow rules, locked ratings, signed links, invites, CSV import, weekly client email, privacy and erasure, audit log, Gap Cards |
| [`ml/`](ml/) | Gap analysis service, real-data dataset (ISU judging scores), EDA notebook, trained-model benchmark and evaluation reports ([ML report](ml/ML_REPORT.md)) |
| [`docs/`](docs/) | [Product brief](docs/PRODUCT_BRIEF.md), [project report](docs/FairView_Project_Report.pdf), presentation, synopsis, images |

## Where this could go

> [!NOTE]
> None of this is built yet.

1. **A pilot with one delivery team, for two sprints.** Do clients rate at least 4 in 10 pieces of work without being chased? If they don't, there is nothing to compare, and nothing else here matters. This is the next step.
2. **Rate inside Jira.** When the client moves a story to *Done*, the rating appears right there, instead of in a separate email.
3. **Let a reviewer be the second witness for big teams.** One client can rate the work of about 3 to 15 people. In a team of 100, the tech lead or tester who already checks each piece could give the second rating instead.
4. **Check who gets which work.** A manager who gives his favourite the easy, visible work isn't caught today.

If the pilot works, a yearly rating in client-facing work stops being one person's memory. Every piece of work carries two locked opinions, and a rating that disagrees with the clients has to be explained.

## Limitations

- **A gap is not proof of bias.** The manager may know things the client doesn't, like missed deadlines. Cards are for HR to ask about, not to act on alone.
- **Clients have to rate.** With too few client ratings there is nothing to compare.
- **It fits small client-facing teams.** One client contact can rate the work of about 3 to 15 people. With 100 people on one account, the client would face hundreds of ratings a week, and usually never sees who built what.
- **Who gets which work is not checked.**
- **The detector is tested on real ratings from sport, not from a company.** Only a pilot can show how managers and clients behave.
- **The project synopsis (October 2026) describes version 1**, where the client logs in and rates the whole project from 1 to 10. The code now asks for 1 to 5 stars per piece of work, through an email link ([Decision.md](Decision.md) D-34 onwards).
- More in [Decision.md: Known gaps](Decision.md#known-gaps-left-on-purpose-for-now).

## Documents

| Document | What's in it |
| --- | --- |
| [Live app](https://fairview-ai.vercel.app) | The deployed web app and API, with the demo company |
| [Project report (PDF)](docs/FairView_Project_Report.pdf) | The full mini project report, in plain language |
| [Product brief](docs/PRODUCT_BRIEF.md) | The problem, the user, the market, what's built, the alternatives, a 30-second pitch and the assumption to test first |
| [Decision.md](Decision.md) | Every design decision, why it was made, and what was given up for it |
| [flow.md](flow.md) | How the code runs, from the first command to the reply |
| [ML report](ml/ML_REPORT.md) | Dataset, preprocessing, EDA, algorithms and why, training and testing, model comparison, integration |
| [Evaluation](ml/reports/evaluation.md) | How well the detector finds a known bias in 136,861 real judging scores |
| [Model comparison](ml/reports/model_comparison.md) | z-score vs Isolation Forest vs trained Logistic Regression and Random Forest, on unseen judges |
| [Tone check comparison](ml/reports/sentiment_comparison.md) | VADER vs Naive Bayes vs logistic regression on real labelled review text, and why the 80% confidence threshold |
| [Synopsis (PDF)](docs/FairView_Project_Synopsis.pdf) | The submitted synopsis (version 1 design) |

<br>

<p align="center">
  <img src="client/public/favicon.svg" alt="" width="28"><br>
  <a href="https://fairview-ai.vercel.app"><b>fairview-ai.vercel.app</b></a><br>
  Built by <a href="https://www.linkedin.com/in/abhishekgoswami0720/">Abhishek Goswami</a>, B.Tech CSE (AIML), GLA University.<br>
  <sub>Started as an AIML mini project (12515500018, Team ID 123). Being built into a product.</sub>
</p>
