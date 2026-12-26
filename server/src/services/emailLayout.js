// The designed (HTML) version of every FairView email (D-90). Each email still has a plain-text
// version too: some people read mail as text, and spam filters trust mail that has both.
//
// Email apps are not browsers: Gmail and Outlook drop <style> blocks, flexbox and SVG. So this
// layout uses tables and inline styles only, one column, 560 px wide, readable on a phone.
//
// Every name, title and comment in an email was typed by someone, so all of it goes through
// esc() before it reaches the HTML. Only the fixed parts written here are trusted.
const { appUrl } = require('../config/env');

const C = {
  paper: '#f2f4f1',
  surface: '#ffffff',
  ink: '#1b2430',
  muted: '#5b6573',
  rule: '#d8ddd6',
  mgr: '#3d4fb8',
  cli: '#0e8a72',
  cliSoft: '#dcf1ec',
  look: '#9a6412',
  lookSoft: '#f8ecd4',
};
const FONT = "'Atkinson Hyperlegible Next','Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const esc = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// A link we built ourselves (signed FairView URLs). Still escaped, so a stray quote can't break out.
const href = (url) => esc(url);

function button(label, url, color = C.cli) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 8px"><tr>
<td style="background:${color};border-radius:10px">
<a href="${href(url)}" style="display:inline-block;padding:14px 26px;font-family:${FONT};font-size:17px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px">${esc(label)}</a>
</td></tr></table>`;
}

// Five tappable stars. Each opens the rating page with that score picked; the client still
// presses Send there, so an email scanner that opens links can never submit a rating.
function starRow(url) {
  const cells = [1, 2, 3, 4, 5]
    .map((n) => `<td align="center" style="padding:0 4px">
<a href="${href(`${url}?score=${n}`)}" title="${n} star${n > 1 ? 's' : ''}" style="display:block;width:48px;height:48px;line-height:46px;border:2px solid ${C.cli};border-radius:12px;background:${C.surface};font-family:${FONT};font-size:26px;color:${C.cli};text-decoration:none">&#9733;</a>
<div style="font-family:${FONT};font-size:12px;color:${C.muted};padding-top:4px">${n}</div></td>`)
    .join('');
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 4px"><tr>${cells}</tr></table>`;
}

// A small box of facts: [[label, value], ...]. Values are escaped here.
function facts(rows) {
  const trs = rows
    .filter(([, value]) => value)
    .map(([label, value]) => `<tr>
<td style="padding:6px 0;font-family:${FONT};font-size:14px;color:${C.muted};width:110px;vertical-align:top">${esc(label)}</td>
<td style="padding:6px 0;font-family:${FONT};font-size:15px;color:${C.ink};font-weight:600">${esc(value)}</td></tr>`)
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 0;background:${C.paper};border-radius:12px"><tr><td style="padding:12px 18px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${trs}</table></td></tr></table>`;
}

// A list of the week's work for the digest: [{ title, project, by }].
function workList(items) {
  const trs = items
    .map((i) => `<tr><td style="padding:12px 0;border-bottom:1px solid ${C.rule}">
<div style="font-family:${FONT};font-size:16px;font-weight:700;color:${C.ink}">${esc(i.title)}</div>
<div style="font-family:${FONT};font-size:14px;color:${C.muted};padding-top:2px">${esc(i.project)} &middot; built by ${esc(i.by)}</div></td></tr>`)
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:16px 0 0;border-top:1px solid ${C.rule}">${trs}</table>`;
}

const p = (html, style = '') =>
  `<p style="margin:14px 0 0;font-family:${FONT};font-size:16px;line-height:1.55;color:${C.ink};${style}">${html}</p>`;

// A note in the warm "worth knowing" colour, for things like "this can't be changed later".
const note = (html) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 0"><tr>
<td style="background:${C.cliSoft};border-radius:10px;padding:12px 16px;font-family:${FONT};font-size:14px;line-height:1.5;color:${C.ink}">${html}</td></tr></table>`;

/**
 * Wraps the body in the FairView frame.
 * preheader: the grey line inboxes show after the subject. kicker: small line above the heading.
 * body: trusted HTML built with the helpers above. footer: why they got this email (escaped).
 */
function layout({ preheader, kicker, heading, body, footer }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>${esc(heading)}</title></head>
<body style="margin:0;padding:0;background:${C.paper}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.paper}">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.paper}"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">
<tr><td style="padding:0 6px 18px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="vertical-align:middle"><img src="${href(`${appUrl}/email-logo.png`)}" width="40" height="28" alt="" style="display:block;border:0"></td>
<td style="vertical-align:middle;padding-left:10px;font-family:${FONT};font-size:20px;font-weight:800;color:${C.ink}">FairView</td>
</tr></table></td></tr>
<tr><td style="background:${C.surface};border:1px solid ${C.rule};border-radius:16px;padding:32px 32px 30px">
${kicker ? `<div style="font-family:${FONT};font-size:14px;color:${C.muted}">${esc(kicker)}</div>` : ''}
<h1 style="margin:6px 0 0;font-family:${FONT};font-size:26px;line-height:1.2;font-weight:800;color:${C.ink}">${esc(heading)}</h1>
${body}
</td></tr>
<tr><td style="padding:18px 6px 0;font-family:${FONT};font-size:12px;line-height:1.55;color:${C.muted}">
${esc(footer)}<br>
<a href="${href(`${appUrl}/privacy`)}" style="color:${C.muted}">How FairView uses your data</a>
</td></tr>
</table></td></tr></table></body></html>`;
}

module.exports = { layout, button, starRow, facts, workList, note, p, esc, C };
