// The Privacy Policy and Terms (D-86), in plain words. The version date must match
// TERMS_VERSION in server/src/services/accounts.js: that is what people accept.
import { Link } from 'react-router-dom';
import { Logo } from '../components/Layout';

export const TERMS_VERSION = '2026-12-05';
const VERSION_WORDS = '5 December 2026';

// Small links shown under forms and in footers.
export function LegalLinks({ className = '' }) {
  return (
    <span className={`inline-flex gap-4 ${className}`}>
      <Link to="/privacy" className="underline underline-offset-4 hover:text-ink">Privacy Policy</Link>
      <Link to="/terms" className="underline underline-offset-4 hover:text-ink">Terms</Link>
    </span>
  );
}

function LegalPage({ title, children }) {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-5 py-6 sm:px-8">
        <Link to="/" aria-label="FairView home"><Logo /></Link>
        <Link to="/" className="whitespace-nowrap py-2 text-sm font-semibold text-muted hover:text-ink">Back to home</Link>
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-20 pt-6 sm:px-8">
        <h1 className="text-4xl font-extrabold tracking-tight">{title}</h1>
        <p className="mt-2 text-muted">Version of {VERSION_WORDS}</p>
        <div className="mt-10 space-y-10 leading-relaxed [&_h2]:text-xl [&_h2]:font-bold [&_li]:mt-1.5 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
          {children}
        </div>
      </main>
    </div>
  );
}

export function Privacy() {
  return (
    <LegalPage title="Privacy Policy">
      <section>
        <h2>Who is responsible for your data</h2>
        <p>
          FairView is software that a company uses to collect ratings of delivered work. That company (your employer, or the company
          whose work you were asked to rate) decides why and how your data is used. Under India's Digital Personal Data Protection
          Act, 2023, it is the <strong>Data Fiduciary</strong>. FairView processes the data on its behalf and only for the purposes below.
        </p>
      </section>

      <section>
        <h2>What we keep</h2>
        <ul>
          <li><strong>HR, managers and employees:</strong> name, work email, role, the work assigned to you, the ratings and comments on it, and when things happened. Your password is never stored, only a one-way scrambled form of it.</li>
          <li><strong>Clients:</strong> your name, email and company as the team entered them, and the rating and optional comment you give.</li>
          <li><strong>A record of actions</strong> (the audit log): who did what and when, so that no one can quietly change a rating.</li>
          <li><strong>In your browser:</strong> a login token, so you stay logged in. No advertising or tracking cookies, and no analytics.</li>
        </ul>
        <p>We do not ask for or store gender, caste, religion, age, phone number or location. We do not sell data, and we do not use it to train any other model.</p>
      </section>

      <section>
        <h2>Why we use it</h2>
        <p>
          To put a client's rating next to the manager's rating of the same work, and to show HR the few cases where they keep
          disagreeing. FairView never makes a decision about anyone: a Gap Card is a reason for a person to look, and a person decides.
        </p>
      </section>

      <section>
        <h2>Who sees what</h2>
        <ul>
          <li>An employee sees their own work and, once both have rated, both ratings.</li>
          <li>A manager sees their own team's work and ratings.</li>
          <li>HR sees the whole company, including Gap Cards and the audit log.</li>
          <li>A client sees only the one piece of work they are asked to rate, never the manager's rating.</li>
          <li>No company can see another company's data.</li>
        </ul>
      </section>

      <section>
        <h2>Where it is stored</h2>
        <p>
          In a PostgreSQL database run by Supabase and on servers run by Vercel, both in Mumbai, India. Emails (invites, rating
          links, password resets) go out through the company's email provider. Everything travels over encrypted connections.
        </p>
      </section>

      <section>
        <h2>How long we keep it</h2>
        <p>
          Ratings and the audit log are a permanent record while the company uses FairView: that is what makes them trustworthy.
          Personal details are removed on request (below). After an erasure the ratings stay, as numbers with no name or email attached.
        </p>
      </section>

      <section>
        <h2>Your rights</h2>
        <p>Under the DPDP Act you can ask to:</p>
        <ul>
          <li>know what personal data is kept about you;</li>
          <li>have it corrected if it is wrong;</li>
          <li>have your name and email erased;</li>
          <li>raise a complaint (grievance), and nominate someone to act for you.</li>
        </ul>
        <p>
          <strong>Employees and managers:</strong> ask your company's HR team. <strong>Clients:</strong> ask the company that sent you
          the rating link. HR can erase a person's or a client's name and email from FairView. If you are not satisfied with the answer,
          you can complain to the Data Protection Board of India.
        </p>
      </section>

      <section>
        <h2>How it is protected</h2>
        <p>
          Passwords are stored only in scrambled form. Ratings are locked inside the database, so not even an administrator can
          change them. Every request checks who is asking. Repeated wrong passwords are blocked. Rating and reset links work once and expire.
        </p>
      </section>

      <section>
        <h2>Changes</h2>
        <p>If this policy changes, the new version will have a new date at the top, and people will be asked to accept it again.</p>
      </section>
    </LegalPage>
  );
}

export function Terms() {
  return (
    <LegalPage title="Terms of use">
      <section>
        <h2>What FairView is</h2>
        <p>
          FairView collects a manager's rating and a client's rating of the same delivered work, keeps both unchanged, and shows HR
          where they keep disagreeing. By creating a company, joining one, or rating work, you accept these terms and the{' '}
          <Link to="/privacy" className="font-semibold text-mgr underline underline-offset-4">Privacy Policy</Link>.
        </p>
      </section>

      <section>
        <h2>Accounts</h2>
        <ul>
          <li>Only HR adds people to a company, and HR gives each person their role.</li>
          <li>Keep your password to yourself. If you think someone else knows it, reset it from the login page.</li>
          <li>Whoever signs a company up must confirm their email before adding people or projects.</li>
        </ul>
      </section>

      <section>
        <h2>Fair use</h2>
        <ul>
          <li>The client contact must be a real person at the client who accepts the work, not a colleague, friend or second account.</li>
          <li>Rate honestly. Do not try to change, hide or delete ratings: the system refuses it and records the attempt.</li>
          <li>A Gap Card is a reason to look, not a verdict. Do not take action against anyone on a Gap Card alone.</li>
        </ul>
      </section>

      <section>
        <h2>Ratings are permanent</h2>
        <p>
          Once saved, a rating cannot be edited or deleted by anyone, including the person who gave it. Names and emails can be
          erased on request (see the Privacy Policy); the rating then stays without them.
        </p>
      </section>

      <section>
        <h2>The service</h2>
        <p>
          FairView is offered as it is, for pilots and evaluation. We work to keep it available and secure, but we cannot promise
          it will never be interrupted. These terms are governed by the laws of India.
        </p>
      </section>
    </LegalPage>
  );
}
