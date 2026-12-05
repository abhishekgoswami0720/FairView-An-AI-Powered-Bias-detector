// Checks on the client contact's email address (D-85).
// A real client usually writes from the client company's own domain. A personal address
// (Gmail, Yahoo, Outlook...) is allowed, because some clients do use one, but HR sees it
// flagged: it is the easiest way for a manager to have a friend pose as the client.

const PERSONAL_DOMAINS = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.in', 'yahoo.in', 'ymail.com', 'rocketmail.com',
  'outlook.com', 'outlook.in', 'hotmail.com', 'live.com', 'msn.com', 'icloud.com', 'me.com', 'mac.com',
  'aol.com', 'proton.me', 'protonmail.com', 'pm.me', 'rediffmail.com', 'zoho.com', 'zohomail.in',
  'gmx.com', 'gmx.net', 'yandex.com', 'mail.com', 'tutanota.com', 'hey.com',
]);

const domainOf = (email) => String(email || '').split('@').pop().trim().toLowerCase();
const isPersonal = (email) => PERSONAL_DOMAINS.has(domainOf(email));

module.exports = { PERSONAL_DOMAINS, domainOf, isPersonal };
