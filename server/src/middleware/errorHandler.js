// One place that turns every error into a clear JSON reply.
// (Express 5 automatically sends errors from async route code here.)
//
// Database errors are recognised by their PostgreSQL error code:
//   FV001  a write-once record (rating, audit log) was changed or deleted   -> 403
//   FV002  a field that never changes was changed                           -> 409
//   23505  a unique rule was broken (e.g. the email already has an account) -> 409
//   23514  a check rule was broken (e.g. a value is too long)               -> 400
//   23503  a referenced record does not exist                               -> 400
//   22P02  a value has the wrong format (e.g. not a valid id)               -> 400
// A query that got no answer in time (see queryTimeout in db/index.js)      -> 503
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err.code === 'FV001') return res.status(403).json({ error: err.message });
  if (err.code === 'FV002') return res.status(409).json({ error: err.message });
  if (err.code === '23505') {
    const isEmail = /email/.test(err.constraint || '');
    return res.status(409).json({ error: isEmail ? 'An account with this email already exists.' : 'This already exists.' });
  }
  if (err.code === '23514') return res.status(400).json({ error: 'A value is missing, too long or not allowed.' });
  if (err.code === '23503') return res.status(400).json({ error: 'Something this refers to does not exist.' });
  if (err.code === '22P02') return res.status(400).json({ error: 'A value has the wrong format.' });
  // pg's own messages for "no answer in time" and "could not get a connection in time".
  if (/^Query read timeout$|timeout exceeded when trying to connect|Connection terminated due to connection timeout/.test(err.message || '')) {
    console.error('Database did not answer in time:', err.message);
    return res.status(503).json({ error: 'The database did not answer in time. Please try again.' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body is not valid JSON.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'The request is too large.' });
  }
  if (err.status && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(err);
  return res.status(500).json({ error: 'Something went wrong on the server.' });
}

module.exports = errorHandler;
