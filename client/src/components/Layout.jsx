import { useState } from 'react';
import { api } from '../lib/api';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { ROLE_LABEL } from '../lib/format';

const NAV = {
  hr: [
    ['/hr', 'Overview'],
    ['/hr/gap-cards', 'Gap Cards'],
    ['/hr/people', 'People'],
    ['/projects', 'Projects'],
    ['/hr/audit', 'Audit log'],
    ['/hr/privacy', 'Privacy'],
  ],
  manager: [
    ['/review', 'Review work'],
    ['/projects', 'Projects'],
    ['/team', 'My team'],
  ],
  employee: [
    ['/work', 'My work'],
    ['/record', 'My record'],
  ],
};

export function Logo({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2 text-xl font-extrabold tracking-tight ${className}`}>
      {/* The manager's square and the client's circle overlap; the filled half is where FairView looks (D-81). */}
      <svg width="32" height="22" viewBox="4 10 40 28" aria-hidden="true">
        <rect x="6" y="12" width="24" height="24" rx="2" fill="none" stroke="var(--color-mgr)" strokeWidth="4" />
        <path d="M30 12 A12 12 0 0 0 30 36 L32 36 L32 12 Z" fill="currentColor" />
        <circle cx="30" cy="24" r="12" fill="none" stroke="var(--color-cli)" strokeWidth="4" />
      </svg>
      FairView
    </span>
  );
}

// Whoever signed the company up confirms their email before adding people or projects (D-86).
function VerifyBanner({ email }) {
  const [state, setState] = useState('');
  const resend = async () => {
    setState('sending');
    try {
      const r = await api('/auth/verify/resend', { method: 'POST' });
      setState(r.emailSent ? 'sent' : 'failed');
    } catch {
      setState('failed');
    }
  };
  return (
    <div role="status" className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-panel bg-look-soft px-5 py-4">
      <p>
        <strong>Confirm your email.</strong> We sent a link to {email}. Until then you can look around, but not add people or projects.
      </p>
      <button onClick={resend} disabled={state === 'sending' || state === 'sent'} className="font-semibold text-ink underline underline-offset-4 disabled:no-underline disabled:opacity-70">
        {state === 'sent' ? 'New link sent' : state === 'failed' ? 'Could not send. Try again' : state === 'sending' ? 'Sending...' : 'Send a new link'}
      </button>
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const links = NAV[user.role] || [];
  const nav = (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {links.map(([to, label]) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/hr'}
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `rounded-control px-3 py-2 font-semibold ${isActive ? 'bg-ink text-white' : 'text-ink hover:bg-ink/5'}`
          }
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );
  const account = (
    <div className="border-t border-rule pt-4 text-sm">
      <p className="font-semibold">{user.name}</p>
      <p className="text-muted">
        {ROLE_LABEL[user.role]}, {user.orgName}
      </p>
      <button onClick={logout} className="mt-3 font-semibold text-mgr underline underline-offset-4">
        Log out
      </button>
    </div>
  );

  return (
    <div className="min-h-screen md:grid md:grid-cols-[15rem_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <aside className="hidden border-r border-rule md:flex md:min-h-screen md:flex-col md:justify-between md:p-5">
        <div className="flex flex-col gap-8">
          <Logo />
          {nav}
        </div>
        {account}
      </aside>

      <header className="flex items-center justify-between border-b border-rule px-4 py-3 md:hidden">
        <Logo />
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="rounded px-3 py-1.5 font-semibold ring-1 ring-rule">
          Menu
        </button>
      </header>
      {open && (
        <div className="flex flex-col gap-5 border-b border-rule bg-surface p-4 md:hidden">
          {nav}
          {account}
        </div>
      )}

      <main id="main" className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8 md:py-12">
        {!user.emailVerified && <VerifyBanner email={user.email} />}
        <Outlet />
      </main>
    </div>
  );
}
