const jwt = require('jsonwebtoken');
const db = require('../db');
const { required } = require('../config/env');
const { ID_RE } = require('../utils/validate');

// requireAuth: checks the login token on every request, then loads the person from the
// database. Loading them each time means a deactivated person or a changed role takes
// effect immediately, not when their token runs out.
// The website sends the token in the header:  Authorization: Bearer <token>
async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Please log in.' });
  }
  let payload;
  try {
    payload = jwt.verify(token, required('JWT_SECRET'));
  } catch {
    return res.status(401).json({ error: 'Your login has expired or is invalid. Please log in again.' });
  }
  const user = ID_RE.test(String(payload.sub))
    ? await db.one('select id, org_id, role, active, name, email_verified_at, password_changed_at from users where id = $1', [payload.sub])
    : null;
  if (!user || !user.active) {
    return res.status(401).json({ error: 'This account is not active. Please log in again.' });
  }
  // A password reset ends every login made before it (D-86).
  if (user.password_changed_at && payload.iat < Math.floor(new Date(user.password_changed_at).getTime() / 1000)) {
    return res.status(401).json({ error: 'Your password was changed. Please log in again.' });
  }
  req.user = { id: user.id, org: user.org_id, role: user.role, name: user.name, verified: Boolean(user.email_verified_at) };
  return next();
}

// requireVerified: adding people or projects sends emails in the company's name, so whoever
// signed the company up must first prove their own email (D-86).
function requireVerified(req, res, next) {
  if (!req.user?.verified) {
    return res.status(403).json({ error: 'Please confirm your email first: use the link we sent you, or send a new one from the banner at the top.' });
  }
  return next();
}

// requireRole('hr', 'manager'): only lets these roles through.
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to do this.' });
    }
    return next();
  };
}

module.exports = { requireAuth, requireRole, requireVerified };
