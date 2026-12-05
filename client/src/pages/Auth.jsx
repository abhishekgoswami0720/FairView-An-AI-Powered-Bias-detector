import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { homeFor, useAuth } from '../lib/auth';
import { useApi } from '../lib/useApi';
import { ROLE_LABEL } from '../lib/format';
import { Logo } from '../components/Layout';
import { Button, Field, Input, Loading, Notice } from '../components/ui';
import { LegalLinks } from './Legal';

function AuthFrame({ title, intro, children, footer }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        {/* Both lead back to the front page (D-84): the logo for people who expect it, the words for everyone else. */}
        <div className="mb-10 flex items-center justify-between gap-4">
          <Link to="/" aria-label="FairView home" className="rounded-control">
            <Logo />
          </Link>
          <Link to="/" className="whitespace-nowrap py-2 text-sm font-semibold text-muted hover:text-ink">
            Back to home
          </Link>
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
        {intro && <p className="mt-2 text-muted">{intro}</p>}
        <div className="mt-8">{children}</div>
        {footer && <div className="mt-8 border-t border-rule pt-5 text-sm text-muted">{footer}</div>}
        <LegalLinks className="mt-8 text-sm text-muted" />
      </div>
    </div>
  );
}

function useSubmit(fn) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

export function Login() {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const { busy, error, run } = useSubmit(async () => {
    const result = await api('/auth/login', { method: 'POST', body: form });
    signIn(result);
    navigate(homeFor(result.user.role));
  });
  if (user) return <Navigate to={homeFor(user.role)} replace />;
  return (
    <AuthFrame
      title="Log in"
      intro="Every rating gets a second witness."
      footer={
        <>
          New company? <Link className="font-semibold text-mgr underline underline-offset-4" to="/signup">Set up FairView for your company</Link>
        </>
      }
    >
      <form onSubmit={run} className="flex flex-col gap-4">
        {error && <Notice tone="bad">{error}</Notice>}
        <Field label="Work email">{(id) => <Input id={id} type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}</Field>
        <Field label="Password">{(id) => <Input id={id} type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />}</Field>
        <Link to="/forgot" className="-mt-1 self-start text-sm font-semibold text-mgr underline underline-offset-4">Forgot your password?</Link>
        <Button type="submit" busy={busy} className="mt-2">Log in</Button>
      </form>
    </AuthFrame>
  );
}

export function Signup() {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ orgName: '', name: '', email: '', password: '', acceptTerms: false });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const { busy, error, run } = useSubmit(async () => {
    signIn(await api('/orgs', { method: 'POST', body: form }));
    navigate('/hr/people');
  });
  if (user) return <Navigate to={homeFor(user.role)} replace />;
  return (
    <AuthFrame
      title="Set up your company"
      intro="You'll be the HR admin. Next, you add your managers and employees, and they get an email to join."
      footer={<>Already using FairView? <Link className="font-semibold text-mgr underline underline-offset-4" to="/login">Log in</Link></>}
    >
      <form onSubmit={run} className="flex flex-col gap-4">
        {error && <Notice tone="bad">{error}</Notice>}
        <Field label="Company name">{(id) => <Input id={id} required value={form.orgName} onChange={set('orgName')} />}</Field>
        <Field label="Your name">{(id) => <Input id={id} required autoComplete="name" value={form.name} onChange={set('name')} />}</Field>
        <Field label="Work email">{(id) => <Input id={id} type="email" required autoComplete="email" value={form.email} onChange={set('email')} />}</Field>
        <Field label="Password" hint="At least 8 characters.">{(id) => <Input id={id} type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={set('password')} />}</Field>
        {/* Consent (D-86): required, and recorded with the version accepted. */}
        <label className="flex items-start gap-3 text-sm leading-relaxed">
          <input type="checkbox" required checked={form.acceptTerms} onChange={(e) => setForm({ ...form, acceptTerms: e.target.checked })} className="mt-1 h-4 w-4 shrink-0 accent-ink" />
          <span>
            I accept the <Link to="/terms" target="_blank" className="font-semibold text-mgr underline underline-offset-4">Terms</Link> and have read the{' '}
            <Link to="/privacy" target="_blank" className="font-semibold text-mgr underline underline-offset-4">Privacy Policy</Link>.
          </span>
        </label>
        <Button type="submit" busy={busy} className="mt-2">Create company</Button>
      </form>
    </AuthFrame>
  );
}

export function AcceptInvite() {
  const { token } = useParams();
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const invite = useApi(`/public/invite/${token}`);
  const [password, setPassword] = useState('');
  const { busy, error, run } = useSubmit(async () => {
    const result = await api(`/public/invite/${token}`, { method: 'POST', body: { password } });
    signIn(result);
    navigate(homeFor(result.user.role));
  });
  if (invite.loading) return <AuthFrame title="Joining FairView"><Loading /></AuthFrame>;
  if (invite.error) return <AuthFrame title="This invite doesn't work"><Notice tone="bad">{invite.error.message}</Notice></AuthFrame>;
  const i = invite.data;
  return (
    <AuthFrame title={`Welcome, ${i.name.split(' ')[0]}`} intro={`You've been added to ${i.orgName} as ${ROLE_LABEL[i.role] === 'HR' ? 'an HR admin' : `a ${ROLE_LABEL[i.role].toLowerCase()}`}. Choose a password to finish.`}>
      <form onSubmit={run} className="flex flex-col gap-4">
        {error && <Notice tone="bad">{error}</Notice>}
        <Field label="Email">{(id) => <Input id={id} value={i.email} disabled />}</Field>
        <Field label="New password" hint="At least 8 characters.">{(id) => <Input id={id} type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
        <p className="text-sm text-muted">
          By joining you accept the <Link to="/terms" target="_blank" className="underline underline-offset-4">Terms</Link> and the{' '}
          <Link to="/privacy" target="_blank" className="underline underline-offset-4">Privacy Policy</Link>.
        </p>
        <Button type="submit" busy={busy} className="mt-2">Join {i.orgName}</Button>
      </form>
    </AuthFrame>
  );
}

// ---- Forgot password (D-86) ----

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState('');
  const { busy, error, run } = useSubmit(async () => {
    const r = await api('/auth/forgot', { method: 'POST', body: { email } });
    setSent(r.message);
  });
  return (
    <AuthFrame
      title="Reset your password"
      intro="Enter your work email. If it has a FairView account, we'll send it a link to choose a new password."
      footer={<>Remembered it? <Link className="font-semibold text-mgr underline underline-offset-4" to="/login">Log in</Link></>}
    >
      {sent ? (
        <Notice tone="good">{sent} The link works once and expires in one hour.</Notice>
      ) : (
        <form onSubmit={run} className="flex flex-col gap-4">
          {error && <Notice tone="bad">{error}</Notice>}
          <Field label="Work email">{(id) => <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          <Button type="submit" busy={busy} className="mt-2">Send reset link</Button>
        </form>
      )}
    </AuthFrame>
  );
}

export function ResetPassword() {
  const { token } = useParams();
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const link = useApi(`/auth/reset/${token}`);
  const [password, setPassword] = useState('');
  const { busy, error, run } = useSubmit(async () => {
    const result = await api('/auth/reset', { method: 'POST', body: { token, password } });
    signIn(result);
    navigate(homeFor(result.user.role));
  });
  if (link.loading) return <AuthFrame title="Reset your password"><Loading /></AuthFrame>;
  if (link.error) {
    return (
      <AuthFrame title="This reset link doesn't work" footer={<Link className="font-semibold text-mgr underline underline-offset-4" to="/forgot">Ask for a new link</Link>}>
        <Notice tone="bad">{link.error.message}</Notice>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame title="Choose a new password" intro="You'll be logged in, and logged out everywhere else.">
      <form onSubmit={run} className="flex flex-col gap-4">
        {error && <Notice tone="bad">{error}</Notice>}
        <Field label="Email">{(id) => <Input id={id} value={link.data.email} disabled />}</Field>
        <Field label="New password" hint="At least 8 characters.">{(id) => <Input id={id} type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
        <Button type="submit" busy={busy} className="mt-2">Save new password</Button>
      </form>
    </AuthFrame>
  );
}

// ---- Email confirmation (D-86) ----

export function VerifyEmail() {
  const { token } = useParams();
  const { user, refresh } = useAuth();
  const [state, setState] = useState({ status: 'working' });
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return; // React's development double-run would use the link twice
    started.current = true;
    api('/auth/verify', { method: 'POST', body: { token } })
      .then((r) => {
        setState({ status: 'done', email: r.email });
        refresh?.();
      })
      .catch((err) => setState({ status: 'failed', message: err.message }));
  }, [token, refresh]);
  const next = user ? homeFor(user.role) : '/login';
  if (state.status === 'working') return <AuthFrame title="Confirming your email"><Loading /></AuthFrame>;
  if (state.status === 'failed') {
    return (
      <AuthFrame title="This link doesn't work" footer={<>Log in and use "Send a new link" at the top of the page.</>}>
        <Notice tone="bad">{state.message}</Notice>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame title="Email confirmed">
      <Notice tone="good">{state.email} is confirmed. You can now add people and projects.</Notice>
      <Link to={next} className="mt-6 inline-block font-semibold text-mgr underline underline-offset-4">{user ? 'Continue to FairView' : 'Log in'}</Link>
    </AuthFrame>
  );
}
