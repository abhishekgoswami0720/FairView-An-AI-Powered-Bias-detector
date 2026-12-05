# FairView: product brief

**Code:** [github.com/abhishekgoswami0720/FairView-An-AI-Powered-Bias-detector](https://github.com/abhishekgoswami0720/FairView-An-AI-Powered-Bias-detector)
**Status:** working prototype, checked end to end on 25 Nov 2026 with demo data. No real company has used it yet.

**If you only have two minutes:**

- **Problem:** in IT services, the client sees an engineer's work every two weeks, but the yearly rating comes from one manager's memory, and nobody checks it.
- **What FairView does:** the manager rates each piece of work first, then the client rates the same work from an email link. Both ratings are locked. HR gets a Gap Card when one manager keeps rating one person far from what clients see.
- **What's proven:** the whole loop works in code and in a browser, with 170 automated tests. The detector was tested on 136,861 real judging scores, where it found a documented bias without being told where to look; it has not been tried on a company's ratings.
- **What isn't:** whether real clients will bother to rate. That is the first thing to test (section 9).

---

## 1. The problem, in one scene

*This scene is illustrative. It is built from the sources in section 3, not from one real person.*

A software engineer in Pune works on a US retailer's project. Every two weeks she shows her finished work in the sprint review. The client's product owner tries it, says "this is great", and accepts it. That happens about 25 times a year.

In March, appraisal season starts. Her delivery manager opens the appraisal form and gives her a rating from memory. He remembers the last few weeks, and the people he talks to most. The client's praise is not in front of him. It lives in a meeting and a few emails.

**This is where it breaks:** when the rating is written, the one person who saw every piece of her work is not asked. Nobody checks the rating either. She gets "meets expectations", has nothing to appeal with, and starts looking for another job.

> **Problem statement, for the stage:** In IT services, the client sees an engineer's work every two weeks, but the yearly rating comes from one manager's memory, and nobody checks it.

## 2. Who exactly this is for

**Primary user:** a software engineer, tester or business analyst with **1 to 6 years' experience**, working in a **client-facing delivery team** at an **Indian IT services company**. The team works in sprints, and a **client-side product owner accepts their work** every sprint. A **delivery manager** rates them once or twice a year, at some firms with a forced distribution (a fixed share must get low ratings).

You could find five of these people tomorrow: recent graduates from any engineering college now working at a mid-size IT services firm on a client project.

| Role | Who | What they do in FairView |
| --- | --- | --- |
| **Benefits most** | The engineer | Gets a locked record of what the client thought of each piece of work |
| **Uses it** | The delivery manager | Rates each piece of work, before the client does |
| **Uses it** | The client's product owner | Rates each accepted piece of work from an email link, with no account |
| **Pays and approves** | The HR head of an IT services company with about 500 to 5,000 employees | Gets a warning when one manager's ratings of one person keep landing far from the clients' |
| **Must also agree** | The account or delivery head who owns the client relationship | Allows the client to be emailed |

**Not for:** internal teams (no outside client sees their work), product companies, sales teams, freelancers (the client already rates them directly), and companies under about 50 people.

**The three most common difficulties for the primary user.** We have evidence that these happen, but not yet how often they happen to this exact user, so treat them as **assumptions to test**:

1. **One person's memory decides the rating.** In a well-known study, 62% of the differences between people's ratings came from the rater's own habits, and only 21% from actual performance ([Scullen, Mount and Goff, 2000, reported by HCA Magazine](https://www.hcamag.com/nz/news/general/the-big-risk-to-your-performance-ratings/146571)).
2. **The client's praise never reaches the appraisal.** 32% of Indian professionals surveyed said their manager did little or nothing to represent them in the 2026 appraisal ([foundit survey via ThePrint, 2026](https://theprint.in/ani-press-releases/appraisal-season-half-of-indias-professionals-are-already-job-hunting-foundit-appraisal-survey-finds/2995318/); a sponsored press release, so weigh it lightly).
3. **Someone must get the low rating.** TCS reportedly set a target of about 5% for its two lowest bands in 2026 ([HR Katha, 2026](https://www.hrkatha.com/news/tcs-reportedly-asks-managers-to-identify-lowest-rated-employees/)). With a fixed quota, low ratings go to whoever the manager chooses.

## 3. How big, how often, how costly

| Question | Figure | Source or calculation |
| --- | --- | --- |
| How many people work in India's tech industry? | **59.5 lakh** (about 6 million), end of FY26 | [Nasscom Annual Strategic Review, reported by The Core, Feb 2026](https://www.thecore.in/business/ai-dampens-tech-hiring-in-india-23-growth-in-fy26-vs-fy25-859053) |
| How many at the largest IT services firms? | TCS about 5.98 lakh, Infosys 3.33 lakh, HCLTech 2.30 lakh (Sep 2026) | [People Matters, Oct 2026](https://www.peoplematters.in/amp/news/business/indian-it-hiring-in-q2-hcltech-adds-6450-employees-as-wipro-loses-6716-52954) |
| How many are client-facing delivery staff with 1-6 years' experience? | **No reliable figure found** | |
| How many mid-size (500-5,000) IT services firms are there? | **No reliable figure found** | |
| How often does the client accept new work? | Every sprint. A sprint lasts one month or less; two weeks is common | [Scrum Guide, 2020](https://scrumguides.org) |
| How often is that a chance to record the client's view? | About **25 times a year** per engineer | Our estimate: 52 weeks ÷ 2-week sprints |
| How often is the engineer rated? | Once or twice a year | Common practice; TCS's annual cycle is one example ([HR Katha, 2026](https://www.hrkatha.com/news/tcs-reportedly-asks-managers-to-identify-lowest-rated-employees/)) |
| How many people leave each year? | About **13%** (TCS IT services attrition, Sep 2026) | [People Matters, Oct 2026](https://www.peoplematters.in/amp/news/business/indian-it-hiring-in-q2-hcltech-adds-6450-employees-as-wipro-loses-6716-52954) |
| What does one leaver cost? | **Half to two times** the person's yearly salary | [Gallup, 2019](https://www.gallup.com/workplace/247391/fixable-problem-costs-businesses.aspx) |
| Could the company have kept them? | 52% of people who quit say their manager or company could have done something | [Gallup, 2019](https://www.gallup.com/workplace/247391/fixable-problem-costs-businesses.aspx) |
| How much manager or HR time does today's rating process take per person? | **No reliable figure found** | |

**Estimated yearly cost for one 2,000-person IT services company** (assumptions in italics):

```
yearly cost = employees × attrition × share who leave over an unfair rating × cost per leaver
            = 2,000     × 13%       × 10% (assumption)                      × (₹8 lakh salary (assumption) × 0.5)
            = 26 people × ₹4 lakh
            ≈ ₹1.04 crore a year
```

The 10% share is a guess: we found no study of how many people leave over an unfair rating. At Gallup's upper figure (two times salary), the same calculation gives about ₹4.2 crore. **FairView has not yet shown any saving.** These are today's costs, not results.

## 4. What we have built

**The main journey, traced through the code:**

| Step | Input | What FairView does | Output | What the user can do next |
| --- | --- | --- | --- | --- |
| 1 | The engineer submits work with a link | Moves the piece of work to "waiting for review" | It appears in the manager's review queue | Manager rates it |
| 2 | The manager picks 1-5 stars | Saves a **locked** rating; refuses delivery without one | The work is delivered and the client gets an email link | Client rates it |
| 3 | The client taps 1-5 stars on a phone, no login | Uses up the one-time link and saves a **locked** rating | Both ratings appear on the engineer's record | Engineer can show the record at appraisal |
| 4 | Enough pieces of work rated by both sides | Sends the pairs to the ML service, which runs the z-score check (explained in section 5) | A **Gap Card** for HR when one pair is unusual | HR reads every rating behind it and records an outcome |

| Capability | Status | Evidence |
| --- | --- | --- |
| Manager rates first and sends to the client in one step | **Working and verified** (browser run, 25 Nov 2026) | `server/src/services/workflow.js`, `client/src/pages/manager/Review.jsx` |
| Client rates on a phone through a one-time link; a second use is refused | **Working and verified** (browser run) | `server/src/services/links.js`, `client/src/pages/Rate.jsx` |
| Ratings can't be edited or deleted by anyone; attempts are logged | **Working and verified** (automated tests; audit log in browser) | `server/db/migrations/001_init.sql` (`lock_record` trigger), `server/tests/integration/locks.test.js` |
| Employee sees both ratings only once both are in | **Working and verified** (browser run and tests) | `server/src/services/views.js` |
| Gap Cards: the demo has two planted biases, and the analysis raised exactly those two | **Working and verified** (demo run) | `ml/app/analysis.py`, `server/src/services/analysis.js` |
| HR reviews a card and records an outcome | **Working and verified** (browser for the card page, tests for the review) | `client/src/pages/hr/GapCards.jsx`, `server/tests/integration/analysis.test.js` |
| Tone check: the Gap Card shows when a comment's words go against its stars ("Excellent work" with 2 stars) | **Working and verified** (tests and demo run, 4 Dec 2026). Evidence only; misses much workplace criticism | `ml/app/tone.py`, `ml/reports/sentiment_comparison.md` |
| Companies, HR invites, CSV import | **Working and verified** (automated tests) | `server/src/services/accounts.js` |
| One-command demo with a temporary database | **Working and verified** (run on 25 Nov 2026) | `server/src/scripts/demo.js` |
| All automated tests | **Working and verified**: 134 backend tests (on a real PostgreSQL), 28 ML tests and 8 browser tests of the whole loop pass | `server/tests/`, `ml/tests/` |
| Sending real email through SMTP | **Working and verified**: a rating link sent through Gmail arrived in the inbox (4 Dec 2026). A personal Gmail is for testing only | `server/src/services/mailer.js` |
| Daily reminder email to clients | **Implemented in code**, run only with nothing due | `server/src/scripts/reminders.js` |
| Rate limits on login and links | **Working and verified**: tested with limits on (failed logins only, D-79); switched off in the other tests | `server/src/middleware/rateLimits.js` |
| Running on Supabase (PostgreSQL) | **Working and verified**: schema applied to the live project; the lock tested there (an edit and a delete of a locked record were both refused); the app ran the full loop against it from the builder's laptop (4 Dec 2026) | `server/db/migrations/001_init.sql`, `server/src/db/index.js` |
| Email in the demo | **Mocked**: emails are printed and shown on a "Dev outbox" page instead of being sent | `server/src/routes/dev.js` |
| Detector accuracy | **Partial**: tested on real figure skating judging scores (8 of its 10 flags were judges scoring their own country's skaters; 0.3% of other pairs flagged), not yet on a company's ratings | `ml/reports/evaluation.md`, `ml/ML_REPORT.md` |
| Hosted online, client email-domain checks, weekly client digest, task import from CSV or a Jira export | **Built** | `Decision.md` D-80, D-85, D-87, D-88 |
| Rating inside Jira | **Planned** | `Decision.md` (known gaps and plans) |

**Where the pitch and the code disagree:**

- The synopsis submitted in October 2026 says the client rates the whole project from 1 to 10 after logging in. The code now asks the client to rate each piece of work, 1 to 5 stars, through an email link. The code is newer; the synopsis has not been updated.
- The repository name says "AI-Powered". The part that raises a card is a statistical test (a z-score). Isolation Forest, a machine-learning method, only sorts the cards.

**Can the user act on the result?** Partly. HR can open a card, check every rating and comment behind it, and record what they found. The actual action happens outside FairView: talking to the manager, or changing a rating in the calibration meeting. The engineer can show her record, but cannot raise a dispute inside FairView.

**Tested on real data.** No company publishes appraisals, and no public dataset has a manager's and a client's rating of the same work. So the detector was tested on the closest real match: 136,861 scores from figure skating judges at 17 international competitions (October 2016 to December 2017). One judge plays the manager, the other judges' average for the same performance plays the client, and one performance is one piece of work. Judges favouring skaters from their own country is a documented bias, so it was used to check the results. FairView itself was never told anyone's country.

| What was measured | Result |
| --- | --- |
| Pairs FairView flagged (of 878 with enough data) | 10, of which 8 were a judge scoring his own country's skater (only 13% of pairs are) |
| Other pairs flagged | 0.3% |
| Ranking same-country pairs above the rest (AUC) | 0.89 |
| Same-country pairs found on unseen judges, at a 5% false-alarm rate | z-score 59%; Logistic Regression 49% and Random Forest 37%, both trained with the answers |
| Counting each element of a routine as a separate piece of work | 14.1% of other pairs flagged: a judge's scores within one routine move together, so one routine counts as one piece of work |

**Datasets:**

- [BuzzFeedNews/figure-skating-scores](https://github.com/BuzzFeedNews/figure-skating-scores): every judge's score, element and performance, extracted from the ISU's official result PDFs ([isuresults.com](http://www.isuresults.com/)). Licence CC BY 4.0.
- [BuzzFeedNews/2018-02-figure-skating-analysis](https://github.com/BuzzFeedNews/2018-02-figure-skating-analysis): each judge's name and country. Licence CC BY 4.0.
- [The copy in FairView's repository](https://github.com/abhishekgoswami0720/FairView-An-AI-Powered-Bias-detector/tree/main/ml/data), with the raw files, the built dataset and [what every column means](https://github.com/abhishekgoswami0720/FairView-An-AI-Powered-Bias-detector/blob/main/ml/data/README.md). Full write-up: [ML report](https://github.com/abhishekgoswami0720/FairView-An-AI-Powered-Bias-detector/blob/main/ml/ML_REPORT.md).

**What this does and doesn't prove:** the method finds a real rater bias in real ratings without being told where to look. It is sport, not a workplace, and the numbers are small (10 flagged pairs). The same-country label also misses other biases, so the precision figure is a minimum. The real data also exposed a risk for the product: many small tasks rated in one sitting could move together the same way, so tasks should be counted per real deliverable.

## 5. Alternatives, and what makes FairView different

| Alternative | Why people choose it today | What it does well | Where our user still struggles |
| --- | --- | --- | --- |
| **The manual workaround:** screenshots of client praise from email and Teams, raised at appraisal time | Free, needs no new tool | Flexible; the engineer controls it | Only praise gets saved, so the manager can dismiss it. Nothing is locked or compared with the rating. |
| **360 or multi-stakeholder feedback in HR tools** ([Darwinbox](https://explore.darwinbox.com/resources/the-ultimate-guide-to-multi-stakeholder-feedback?hsLang=en), [Lattice](https://lattice.com/articles/what-is-360-degree-feedback), [Calamari](https://www.calamari.io/performance/external-feedback); product pages read Nov 2026) | Already part of the HR system; can invite people outside the company | Collects opinions from several people, including clients | Usually once a year, so it relies on memory again. Lattice describes client feedback as rare. It isn't tied to a specific piece of work, and nobody compares it with the manager's rating. |
| **Client satisfaction (CSAT/NPS) surveys** run by the account team | The account team already runs them | Hears the client's voice on the relationship | About the whole account, not one person. Response is low: about 12.4% on average for B2B NPS surveys ([CustomerGauge](https://customergauge.com/blog/nps-survey-response-rate)). |

**Our unique selling proposition:**

> For HR heads at mid-size Indian IT services companies, FairView helps them check their managers' ratings before the calibration meeting by comparing each manager's blind rating with the client's rating of the same piece of work, so they can question the few ratings that look wrong before a good engineer leaves.

**Tested against the closest alternative (360 feedback in HR tools):** those tools also ask clients, so "we ask the client" is **not** unique. What we did not find in them is the comparison: the same piece of work, rated by the manager first and by the client second, both locked, then compared for each manager and engineer pair. We can't prove no tool does this; we only didn't find one.

**Is the advantage proven?** The mechanism exists and works in code. On real judging scores, the method picked out a documented bias (judges favouring their own country's skaters) without being told where to look. Whether HR catches real unfair ratings at a company is not yet shown. **One focused improvement** would earn a real advantage: run one pilot that measures (a) how many clients actually rate, and (b) how often HR agrees a Gap Card was worth raising.

## 6. The smallest solution: three features

All three already exist in the code. Each connects one difficulty to one measurement.

| User difficulty | Feature | What becomes easier | How we would measure it |
| --- | --- | --- | --- |
| The client's view never reaches the appraisal | **Client rating link** at the moment the work is accepted: 1-5 stars, no account | The engineer has an outside record of every piece of work | Share of delivered work rated by the client within 7 days (our target: at least 40%); median seconds to rate |
| The rating comes from memory and can be bent later | **Blind, locked manager rating** before delivery | The rating is made while the work is fresh, and can't be changed after the client's score arrives | Share of delivered work with a manager rating (enforced at 100%); number of blocked edit attempts |
| HR can't spot one unfair pair before calibration | **Gap Card**, raised only when a pattern repeats over 10 or more rated pieces of work | HR knows which one or two ratings to question, and sees every rating behind them | Share of cards HR marks "no issue" (a sign of false alarms); days from card to review |

**Built, but kept small:** the sentiment check on comments. An earlier version of this brief cut it as "AI for show": HR can do the whole job with the stars and comments alone. It was built anyway for the synopsis, in the one form that adds something: it points HR at comments where the manager's own words contradict his stars. It never raises a card and never reaches the manager or employee, because it was trained on reviews, not workplace feedback, and misses much workplace criticism. Whether HR finds it useful is a question for the pilot, not a selling point.

## 7. The experience, start to finish

Same engineer, same project.

1. **The engineer** finishes a piece of work and submits the link to her pull request, as she does today. That's all she does differently.
2. **The manager** sees it in "Review work". He taps 1 to 5 stars and presses "Rate and send to client". His rating is now locked.
3. **The client** gets an email on his phone: "How was 'Payment retry flow'? Built by [engineer]." He taps 5 stars, adds "clean work" and sends. No account, no password. *First useful result:* the rating is now on her record, and nobody can change it.
4. **The engineer** sees both ratings once the client has rated. Before that, she only sees that each side has rated, so she can't ask the client for a better score after seeing a low one from her manager.
5. **HR** sees a Gap Card only when one manager's ratings of one person keep landing far from the clients' (10+ pieces of work, |z| ≥ 2.5). Before the calibration meeting, she reads it in a couple of minutes: averages, a chart, and every rating with its comment. She records an outcome. *Job finished.*

**When it goes wrong:**

- **The client doesn't rate.** After 3 days, one automatic reminder is sent. The manager or HR can resend the link (at most 3 links; the old one stops working). A missing rating never counts against the engineer. If fewer than 40% of deliveries get rated, HR's overview warns.
- **The card is wrong.** The manager may know about missed deadlines the client never saw. HR records "No issue found" with a note. The card stays on record, and the same pair is not flagged again until 5 more pieces of work are rated.

**The biggest point of friction:** the client has to act on a separate email, outside the tool he uses to accept work. If clients ignore it, FairView has nothing to compare.

**Proposed change (not built):** put the rating where the client already is. When the product owner moves a story to "Done" in Jira, a one-tap rating appears right there. Until then, a weekly digest email with every piece of work delivered to that client, rated on one page, cuts the number of emails: this is now built (D-88), and a manager can import his Jira tickets from a CSV export (D-87).

**Fit with real working conditions:**

| Who | Device | Time spent |
| --- | --- | --- |
| Client | Phone, from email | About 10 seconds: our design target, not yet measured with real clients |
| Manager | The review he already does | One tap per piece of work |
| HR | Desktop, before calibration | A couple of minutes per card, with every rating there to double-check |

## 8. The 30-second pitch

> Every two weeks, a client tests an engineer's work and accepts it. Once a year, one manager rates that engineer from memory, and nobody checks it. Clients' praise never reaches the appraisal form.
>
> FairView asks the client to rate each piece of work in one tap, right after the manager has rated it blind. Both ratings are locked. When one manager keeps rating one person far below what clients see, HR gets a Gap Card with every rating behind it, before the calibration meeting, not after the resignation.
>
> Every rating gets a second witness.

## 9. The assumption to test first

**Clients will rate at least 4 in 10 delivered pieces of work, within a week, without being chased.** If they don't, there is nothing to compare, and nothing else in FairView matters.

**How to test it:** find one delivery team lead at an IT services company (alumni are the easiest route) whose account manager agrees. For two sprints, send the client's product owner a rating link for every accepted story; even a one-question form works. Measure the share rated, and how long it took. Then ask the product owner one question: "Would you keep doing this?"
