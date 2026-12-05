// HR's data requests (D-86): erase a person's or a client's name and email on request.
// The ratings stay, as numbers with no name attached; the database refuses any other change.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { useToast } from '../../components/Toast';
import { Button, Dialog, Empty, Field, Input, LoadError, Loading, Notice, PageHeader, Row, Rows, Section } from '../../components/ui';

export default function PrivacyRequests() {
  const toast = useToast();
  const people = useApi('/users');
  const [person, setPerson] = useState(null);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [confirmClient, setConfirmClient] = useState(false);

  const erasePerson = async () => {
    setBusy(true);
    try {
      await api('/privacy/erase-person', { method: 'POST', body: { userId: person.id } });
      toast(`${person.name}'s name and email were erased.`, 'good');
      setPerson(null);
      people.reload();
    } catch (err) {
      toast(err.message, 'bad');
    } finally {
      setBusy(false);
    }
  };

  const check = async (e) => {
    e.preventDefault();
    setError('');
    setPreview(null);
    setBusy(true);
    try {
      setPreview(await api('/privacy/client/preview', { method: 'POST', body: { email } }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const eraseClient = async () => {
    setBusy(true);
    try {
      const r = await api('/privacy/erase-client', { method: 'POST', body: { email: preview.email } });
      toast(`Erased: ${r.ratings} rating${r.ratings === 1 ? '' : 's'} now carry no name or email.`, 'good');
      setPreview(null);
      setEmail('');
    } catch (err) {
      toast(err.message, 'bad');
    } finally {
      setBusy(false);
      setConfirmClient(false);
    }
  };

  const leavers = (people.data || []).filter((p) => !p.active && !p.erased);
  const nothingFound = preview && preview.projects.length === 0 && preview.ratings === 0 && preview.links === 0;
  const activeProjects = preview ? preview.projects.filter((p) => p.status === 'active') : [];

  return (
    <>
      <PageHeader
        title="Privacy requests"
        intro="When someone asks to be erased, remove their name and email here. Their ratings stay, with no name attached, and still can't be changed."
      />
      <p className="-mt-4 mb-10 text-sm text-muted">
        What people are told: the <Link to="/privacy" target="_blank" className="underline underline-offset-4">Privacy Policy</Link>. Every erasure is recorded in the audit log, without the erased details.
      </p>

      <Section title="Erase a person" aside="Deactivate them on the People page first">
        {people.loading && <Loading />}
        {people.error && <LoadError error={people.error} retry={people.reload} />}
        {people.data && (leavers.length === 0 ? (
          <Empty>No deactivated people to erase.</Empty>
        ) : (
          <Rows>
            {leavers.map((p) => (
              <Row key={p.id} className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{p.name}</p>
                  <p className="text-sm text-muted">{p.email}</p>
                </div>
                <Button size="sm" variant="quiet" onClick={() => setPerson(p)}>Erase name and email</Button>
              </Row>
            ))}
          </Rows>
        ))}
      </Section>

      <Section title="Erase a client" className="mt-12">
        <form onSubmit={check} className="flex max-w-xl flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1">
            <Field label="Client email">{(id) => <Input id={id} type="email" required value={email} onChange={(e) => { setEmail(e.target.value); setPreview(null); }} />}</Field>
          </div>
          <Button type="submit" variant="quiet" busy={busy && !preview}>Check</Button>
        </form>
        {error && <Notice tone="bad" className="mt-4 max-w-xl">{error}</Notice>}
        {preview && (
          <div className="mt-5 max-w-xl rounded-panel border border-rule bg-surface p-5">
            {nothingFound ? (
              <p>No client with this email in your company.</p>
            ) : (
              <>
                <p>
                  <strong>{preview.email}</strong> appears on {preview.projects.length} project{preview.projects.length === 1 ? '' : 's'}
                  {preview.projects.length > 0 && ` (${preview.projects.map((p) => p.name).join(', ')})`}, in {preview.ratings} rating{preview.ratings === 1 ? '' : 's'} and {preview.links} rating link{preview.links === 1 ? '' : 's'}.
                </p>
                {activeProjects.length > 0 ? (
                  <Notice tone="look" className="mt-4">
                    Still the contact of {activeProjects.map((p) => p.name).join(', ')}. Change the client contact or close the project first.
                  </Notice>
                ) : (
                  <Button className="mt-4" onClick={() => setConfirmClient(true)}>Erase this client</Button>
                )}
              </>
            )}
          </div>
        )}
      </Section>

      {person && (
        <Dialog title={`Erase ${person.name}?`} onClose={() => setPerson(null)}>
          <p>Their name and email are removed everywhere, and they can never log in again. Their work and ratings stay, shown as "Erased person". This can't be undone.</p>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="quiet" onClick={() => setPerson(null)}>Cancel</Button>
            <Button busy={busy} onClick={erasePerson}>Erase</Button>
          </div>
        </Dialog>
      )}
      {confirmClient && preview && (
        <Dialog title="Erase this client?" onClose={() => setConfirmClient(false)}>
          <p>{preview.email} is replaced by "Erased client" in every project, rating and audit entry. Unused rating links stop working. The ratings themselves stay. This can't be undone.</p>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="quiet" onClick={() => setConfirmClient(false)}>Cancel</Button>
            <Button busy={busy} onClick={eraseClient}>Erase</Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
