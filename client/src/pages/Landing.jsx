import { Link } from 'react-router-dom';
import { Logo } from '../components/Layout';

// The public front page: what FairView is, in the app's own colours and type (D-82).
// Everything on it is true of the product today; no customers, quotes or numbers are made up.

const primary = 'inline-flex h-12 items-center justify-center rounded-control bg-ink px-5 font-semibold text-white transition-colors hover:bg-ink/90';
const quiet = 'inline-flex h-12 items-center justify-center rounded-control border border-rule bg-surface px-5 font-semibold text-ink transition-colors hover:border-ink/40';

// The demo company's real Gap Card: the same 15 pieces of work, manager 2.9, clients 4.4.
const X = (stars) => 30 + ((stars - 1) / 4) * 560;
function GapExample() {
  return (
    <figure className="rounded-panel border border-rule bg-surface p-6 sm:p-8">
      <figcaption className="text-sm text-muted">Example from the demo: the same 15 pieces of work</figcaption>
      <p className="mt-1 text-lg font-bold">How one engineer was rated</p>
      <svg viewBox="0 0 620 150" className="mt-6 w-full" role="img" aria-label="Manager gave 2.9 stars on average. Clients gave 4.4 stars for the same work.">
        <line x1="30" x2="590" y1="70" y2="70" stroke="var(--color-rule)" strokeWidth="5" strokeLinecap="round" />
        {[1, 2, 3, 4, 5].map((s) => (
          <g key={s}>
            <line x1={X(s)} x2={X(s)} y1="60" y2="80" stroke="var(--color-rule)" strokeWidth="3" />
            <text x={X(s)} y="112" textAnchor="middle" fontSize="20" fill="var(--color-muted)">{s === 5 ? '5 stars' : s}</text>
          </g>
        ))}
        <line x1={X(2.9)} x2={X(4.4)} y1="70" y2="70" stroke="var(--color-ink)" strokeWidth="6" />
        <rect x={X(2.9) - 16} y="54" width="32" height="32" rx="6" fill="var(--color-mgr)" />
        <circle cx={X(4.4)} cy="70" r="17" fill="var(--color-surface)" stroke="var(--color-cli)" strokeWidth="8" />
        <text x={X(2.9)} y="34" textAnchor="middle" fontSize="22" fontWeight="700" fill="var(--color-mgr)">Manager 2.9</text>
        <text x={X(4.4)} y="34" textAnchor="middle" fontSize="22" fontWeight="700" fill="var(--color-cli)">Clients 4.4</text>
      </svg>
      <p className="mt-4 rounded-control bg-look-soft px-4 py-3 font-semibold text-look">
        Gap Card raised for HR: worth a look
      </p>
    </figure>
  );
}

// Step marks: the manager's square, the client's ring, and the two together.
const Square = () => <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><rect x="4" y="4" width="20" height="20" rx="3" fill="var(--color-mgr)" /></svg>;
const Ring = () => <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="9" fill="none" stroke="var(--color-cli)" strokeWidth="5" /></svg>;
const Both = () => (
  <svg width="34" height="24" viewBox="4 10 40 28" aria-hidden="true">
    <rect x="6" y="12" width="24" height="24" rx="2" fill="none" stroke="var(--color-mgr)" strokeWidth="4" />
    <path d="M30 12 A12 12 0 0 0 30 36 L32 36 L32 12 Z" fill="var(--color-ink)" />
    <circle cx="30" cy="24" r="12" fill="none" stroke="var(--color-cli)" strokeWidth="4" />
  </svg>
);

const STEPS = [
  { mark: <Square />, title: 'The manager rates first', text: 'When work is finished, the manager gives it 1 to 5 stars before the client says anything. The rating is locked.' },
  { mark: <Ring />, title: 'The client rates the same work', text: 'The client gets one email link, opens the work and rates it in about ten seconds. No account. Also locked.' },
  { mark: <Both />, title: 'HR sees the gaps that repeat', text: 'If one manager keeps rating one person far from what clients say, HR gets a Gap Card with every rating behind it.' },
];

const TRUST = [
  { title: 'Nobody can change a rating', text: 'The database itself refuses edits and deletes, and records every attempt. Not even an admin can rewrite history.' },
  { title: 'A strict manager is not a red flag', text: 'FairView compares each manager with himself. Being tough on everyone raises nothing. Treating one person differently does.' },
  { title: 'A person makes the call', text: 'A Gap Card is a reason to look, not a verdict. FairView never acts on a manager by itself.' },
];

export default function Landing() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-6 sm:px-8">
        <Logo />
        <nav aria-label="Account" className="flex items-center gap-2 sm:gap-3">
          <Link to="/login" className="whitespace-nowrap px-3 py-2 font-semibold hover:text-mgr">Log in</Link>
          <Link to="/signup" className="hidden h-10 items-center rounded-control bg-ink px-4 font-semibold whitespace-nowrap text-white transition-colors hover:bg-ink/90 sm:inline-flex">Set up your company</Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-10 sm:px-8 md:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
          <div>
            <h1 className="max-w-xl text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-6xl">
              Every rating gets a second witness.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">
              FairView puts the client's rating next to the manager's for every piece of work, and shows HR the few ratings that keep landing far from what clients saw.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/signup" className={primary}>Set up FairView for your company</Link>
              <Link to="/login" className={quiet}>Log in</Link>
            </div>
            <p className="mt-6 text-sm text-muted">Made for HR teams at IT services companies.</p>
          </div>
          <GapExample />
        </section>

        <section aria-labelledby="how" className="border-y border-rule bg-surface">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
            <h2 id="how" className="text-3xl font-extrabold tracking-tight">How it works</h2>
            <p className="mt-3 max-w-xl text-muted">Today the yearly rating comes from one manager's memory. FairView asks the person who accepted the work, every time.</p>
            <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
              {STEPS.map((s, i) => (
                <li key={s.title}>
                  <div className="flex h-8 items-center gap-3">
                    {s.mark}
                    <span className="text-sm font-semibold text-muted">Step {i + 1}</span>
                  </div>
                  <h3 className="mt-4 text-xl font-bold">{s.title}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="trust" className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <h2 id="trust" className="text-3xl font-extrabold tracking-tight">Built to be trusted by both sides</h2>
          <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
            {TRUST.map((t) => (
              <div key={t.title} className="border-t-2 border-ink pt-5">
                <h3 className="text-xl font-bold">{t.title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{t.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="tested" className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
          <div className="rounded-panel bg-ink px-6 py-12 text-white sm:px-12">
            <h2 id="tested" className="text-sm font-semibold text-white/70">Tested on real data</h2>
            <p className="mt-4 max-w-3xl text-2xl font-bold leading-snug sm:text-3xl">
              On 136,861 real judging scores, where judges are known to favour their own country, FairView flagged 10 pairs. 8 were exactly that bias. It wrongly flagged 0.3% of the rest.
            </p>
            <p className="mt-6 max-w-2xl text-white/70">No one told it anyone's nationality. It found the pattern from the scores alone, and beat trained models at the same false-alarm rate.</p>
          </div>
        </section>

        <section aria-labelledby="start" className="mx-auto max-w-6xl px-5 pb-24 text-center sm:px-8">
          <h2 id="start" className="text-3xl font-extrabold tracking-tight sm:text-4xl">Start with one team.</h2>
          <p className="mx-auto mt-3 max-w-md text-muted">Set up your company, add a manager and a project, and the first client rating arrives with the first finished piece of work.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/signup" className={primary}>Set up FairView for your company</Link>
            <Link to="/login" className={quiet}>Log in</Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-muted sm:px-8">
          <Logo className="text-base" />
          <p>Built by Abhishek Goswami, GLA University, Mathura.</p>
          <a className="font-semibold text-ink underline underline-offset-4 hover:text-mgr" href="https://github.com/abhishekgoswami0720/FairView-An-AI-Powered-Bias-detector">Source code</a>
        </div>
      </footer>
    </div>
  );
}
