// Limits how often one address can hit the routes that attackers like:
// password guessing on login, and link guessing on the public pages.
const { rateLimit } = require('express-rate-limit');
const { rateLimitOff } = require('../config/env');

const MINUTE = 60 * 1000;

function limiter(windowMs, limit, error, extra = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => rateLimitOff,
    message: { error },
    ...extra,
  });
}

module.exports = {
  // Only failed logins count (D-79): guessing passwords is what this stops. Counting good
  // logins too locked out people who switch accounts often, like a demo going through roles.
  login: limiter(15 * MINUTE, 20, 'Too many failed login attempts. Please wait 15 minutes and try again.', { skipSuccessfulRequests: true }),
  signup: limiter(60 * MINUTE, 10, 'Too many sign-ups from this network. Please try again later.'),
  publicLinks: limiter(15 * MINUTE, 100, 'Too many requests. Please wait a few minutes and try again.'),
  // Reset emails and email-check resends (D-86): each request sends an email, so keep them few.
  accountEmails: limiter(15 * MINUTE, 5, 'Too many requests for emails. Please wait 15 minutes and try again.'),
};
