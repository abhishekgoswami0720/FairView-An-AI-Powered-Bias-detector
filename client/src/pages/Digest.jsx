// The weekly digest page (D-88): every piece of work delivered to one client this week, each
// rated on its own with 1 to 5 stars. Opened from one email, no account. Each rating is sent
// through that piece's own one-time link, so it is locked exactly like a single rating.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { date, STAR_WORDS } from '../lib/format';
import { StarInput } from '../components/Stars';
import { Button, Loading, Notice, Textarea } from '../components/ui';

function Frame({ children }) {
  return (
    <div className="flex min-h-screen flex-col items-center px-4 py-8">
      <div className="w-full max-w-xl">{children}</div>
      <p className="mt-8 max-w-xl text-center text-sm text-muted">
        FairView keeps every rating exactly as it was given. Your name, email and ratings are kept for the company that sent this link;{' '}
        <Link to="/privacy" target="_blank" className="underline underline-offset-4">how we use them</Link>.
      </p>
    </div>
  );
}

const CLOSED = {
  replaced: 'A newer rating link was sent for this piece. Please use the latest email.',
  expired: 'The time to rate this piece has passed.',
};

function Item({ item, onRated }) {
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const first = item.employeeName.split(' ')[0];

  const send = async (e) => {
    e.preventDefault();
    if (!score) return setError('Tap a star first.');
    setBusy(true);
    setError('');
    try {
      await api(`/public/rate/${item.token}`, { method: 'POST', body: { score, comment: comment || undefined } });
      onRated(score);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <li className="rounded-panel border border-rule bg-surface p-5">
      <p className="text-sm text-muted">{item.projectName}</p>
      <h2 className="mt-1 text-xl font-extrabold leading-tight">{item.taskTitle}</h2>
      <p className="mt-1">Built by <strong>{item.employeeName}</strong></p>
      {item.submission && (
        <p className="mt-1 break-words text-sm text-muted">
          Delivered: {/^https?:\/\//.test(item.submission) ? <a className="text-mgr underline" href={item.submission} target="_blank" rel="noreferrer">{item.submission}</a> : item.submission}
        </p>
      )}
      {item.state === 'rated' && (
        <p className="mt-4 font-semibold text-cli">Rated {item.score} star{item.score > 1 ? 's' : ''}. Thank you.</p>
      )}
      {(item.state === 'replaced' || item.state === 'expired') && <p className="mt-4 text-muted">{CLOSED[item.state]}</p>}
      {item.state === 'ready' && (
        <form onSubmit={send} className="mt-4 flex flex-col gap-4">
          <StarInput value={score} onChange={setScore} size={44} tone="cli" label={`Rate ${first}'s work on ${item.taskTitle}`} />
          {score > 0 && (
            <Textarea
              aria-label="Anything to add? Optional"
              maxLength={1000}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={score >= 4 ? 'What went well (optional)' : 'What could have been better (optional)'}
            />
          )}
          {error && <Notice tone="bad">{error}</Notice>}
          <Button type="submit" variant="client" busy={busy} disabled={!score}>
            {score ? `Send ${score} star${score > 1 ? 's' : ''} – ${STAR_WORDS[score]}` : 'Send rating'}
          </Button>
        </form>
      )}
    </li>
  );
}

export default function Digest() {
  const { token } = useParams();
  const digest = useApi(`/public/digest/${token}`);
  const [rated, setRated] = useState({});

  if (digest.loading) return <Frame><Loading /></Frame>;
  if (digest.error) {
    return (
      <Frame>
        <h1 className="text-2xl font-extrabold">This link doesn't work</h1>
        <p className="mt-3 text-muted">{digest.error.message}</p>
      </Frame>
    );
  }
  const d = digest.data;
  const items = d.items.map((i) => (rated[i.token] ? { ...i, state: 'rated', score: rated[i.token] } : i));
  const left = items.filter((i) => i.state === 'ready').length;

  return (
    <Frame>
      <p className="text-muted">{d.orgName} delivered this work to you</p>
      <h1 className="mt-1 text-3xl font-extrabold leading-tight tracking-tight">How was this week's work?</h1>
      <p className="mt-3 text-lg">
        {left === 0
          ? 'All done. Thank you: every rating is now on the right person\'s record.'
          : `${left} piece${left === 1 ? '' : 's'} left to rate. One tap each; you can rate some now and the rest later.`}
      </p>
      <ul className="mt-8 flex flex-col gap-4">
        {items.map((item, i) => (
          <Item key={item.token || i} item={item} onRated={(score) => setRated((r) => ({ ...r, [item.token]: score }))} />
        ))}
      </ul>
      <p className="mt-6 text-sm text-muted">
        No account needed. This page works until {date(d.expiresAt)}. Each person's manager rated the work before it reached you, and cannot see or change your rating. Once sent, a rating cannot be changed by anyone.
      </p>
    </Frame>
  );
}
