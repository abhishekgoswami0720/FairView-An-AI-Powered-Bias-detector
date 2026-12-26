// The designed (HTML) emails (D-90): typed text is escaped, the stars carry the signed link,
// and the plain-text version is still there.
const L = require('../../src/services/emailLayout');
const emails = require('../../src/services/emails');
const { outbox } = require('../../src/services/mailer');

const base = {
  kind: 'request',
  clientName: 'Neha Kapoor',
  orgName: 'Bluepeak <Digital>',
  employeeName: 'Priya "P" Sharma',
  taskTitle: '<script>alert(1)</script> Login',
  projectName: 'Checkout & Cart',
  url: 'https://fairview.example/rate/abc.def',
  expiresAt: new Date('2027-01-10T00:00:00Z'),
};

describe('Designed emails', () => {
  test('esc() turns every special HTML character into text', () => {
    expect(L.esc(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
    expect(L.esc(null)).toBe('');
  });

  test('a rating email has both versions, and nothing typed by a person becomes HTML', () => {
    const mail = emails.ratingEmail(base);
    expect(mail.text).toMatch(/https:\/\/fairview\.example\/rate\/abc\.def/);
    expect(mail.html).toMatch(/^<!doctype html>/);
    expect(mail.html).not.toMatch(/<script>/);
    expect(mail.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt; Login');
    expect(mail.html).toContain('Bluepeak &lt;Digital&gt;');
    expect(mail.html).toContain('Priya &quot;P&quot; Sharma');
    expect(mail.html).toContain('Checkout &amp; Cart');
  });

  test('each of the five stars opens the signed link with its score picked', () => {
    const { html } = emails.ratingEmail(base);
    for (let n = 1; n <= 5; n += 1) expect(html).toContain(`href="https://fairview.example/rate/abc.def?score=${n}"`);
    expect(html).toContain('href="https://fairview.example/rate/abc.def"'); // the big button
  });

  test('a reminder says so, in the heading line and the inbox preview', () => {
    const { html, subject } = emails.ratingEmail({ ...base, kind: 'reminder' });
    expect(subject).toMatch(/^Reminder/);
    expect(html).toContain('A reminder from Bluepeak &lt;Digital&gt;');
    expect(html).toContain('Still time to rate');
  });

  test('account emails (here: password reset) are designed too, with the link in the button', async () => {
    const user = { id: '00000000-0000-4000-8000-000000000001', name: 'Rahul <b>Verma</b>', email: 'rahul@fv.test' };
    expect(await emails.sendPasswordReset(user, 'nonce1')).toBe(true);
    const mail = outbox[0];
    expect(mail.to).toBe('rahul@fv.test');
    expect(mail.html).toContain('Reset your password');
    expect(mail.html).toContain('Rahul &lt;b&gt;Verma&lt;/b&gt;');
    const link = mail.text.match(/https?:\/\/\S+\/reset\/\S+/)[0];
    expect(mail.html).toContain(`href="${L.esc(link)}"`);
  });

  test('every email says why the person got it, and links to the privacy page', () => {
    const { html } = emails.ratingEmail(base);
    expect(html).toContain('named you as the client for Checkout &amp; Cart');
    expect(html).toMatch(/href="[^"]*\/privacy"/);
  });
});
