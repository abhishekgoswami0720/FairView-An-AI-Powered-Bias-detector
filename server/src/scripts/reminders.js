// Sends ONE reminder for each rating link that has not been used after a few days
// (REMINDER_AFTER_DAYS, default 3). Work sent in a weekly digest gets no reminder of its own:
// the next digest is the reminder (D-88). Run it once a day, for example with cron:
//   0 10 * * *  cd /path/to/server && npm run reminders
const { reminderAfterDays, databaseUrl, databaseSsl } = require('../config/env');
const db = require('../db');
const { sendRatingLink } = require('../services/emails');

async function main() {
  db.connect(databaseUrl, databaseSsl);
  const due = await db.query(
    `select id from rating_links
     where used_at is null and revoked_at is null and reminded_at is null and digest_id is null
       and expires_at > now() and sent_at < now() - make_interval(days => $1)`,
    [reminderAfterDays]
  );
  let sent = 0;
  for (const link of due) if (await sendRatingLink(link.id, 'reminder')) sent += 1;
  console.log(`Reminders sent: ${sent} of ${due.length} due.`);
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => db.close());
