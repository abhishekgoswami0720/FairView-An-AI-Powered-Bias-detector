// The emails FairView sends, and the code that sends them.
// Emails are always sent AFTER the database change has been saved, never inside a
// transaction, so a failed save can never have sent an email.
const db = require('../db');
const { sendMail } = require('./mailer');
const links = require('./links');

const day = (date) => new Date(date).toDateString();

function ratingEmail({ kind, clientName, orgName, employeeName, taskTitle, projectName, url, expiresAt }) {
  const reminder = kind === 'reminder';
  return {
    subject: reminder
      ? `Reminder: how was "${taskTitle}"?`
      : `How was "${taskTitle}"? Rate ${employeeName}'s work in 10 seconds`,
    text: [
      `Hi ${clientName ? clientName.split(' ')[0] : 'there'},`,
      '',
      reminder
        ? `${orgName} delivered "${taskTitle}" (${projectName}) a few days ago and would still value your rating.`
        : `${orgName} has delivered "${taskTitle}" on ${projectName}. It was built by ${employeeName}.`,
      '',
      'How good was it? One tap on 1 to 5 stars, no account needed:',
      url,
      '',
      `Your rating goes on ${employeeName}'s record and cannot be changed by anyone, including their manager.`,
      `The link works once and expires on ${day(expiresAt)}.`,
      '',
      'FairView',
    ].join('\n'),
  };
}

// Sends the rating link (first time or reminder) and records when it was sent.
// Returns true if the email went out, false if it failed (the link still exists and can be resent).
async function sendRatingLink(linkId, kind = 'request') {
  try {
    const r = await db.one(
      `select l.id, l.client_name, l.client_email, l.expires_at, o.name as org_name, p.name as project_name,
              t.title, e.name as employee_name
       from rating_links l
       join organizations o on o.id = l.org_id
       join projects p on p.id = l.project_id
       join tasks t on t.id = l.task_id
       join users e on e.id = t.employee_id
       where l.id = $1`,
      [linkId]
    );
    const mail = ratingEmail({
      kind,
      clientName: r.client_name,
      orgName: r.org_name,
      employeeName: r.employee_name,
      taskTitle: r.title,
      projectName: r.project_name,
      url: links.ratingUrl(r.id),
      expiresAt: r.expires_at,
    });
    await sendMail({ to: r.client_email, ...mail });
    await db.query(`update rating_links set ${kind === 'reminder' ? 'reminded_at' : 'sent_at'} = now() where id = $1`, [r.id]);
    return true;
  } catch (err) {
    console.error(`Could not send rating email for link ${linkId}:`, err.message);
    return false;
  }
}

async function sendInvite(userId, nonce, invitedByName) {
  try {
    const user = await db.one(
      `select u.name, u.email, u.role, u.invite_expires_at, o.name as org_name
       from users u join organizations o on o.id = u.org_id where u.id = $1`,
      [userId]
    );
    await sendMail({
      to: user.email,
      subject: `${invitedByName} invited you to ${user.org_name} on FairView`,
      text: [
        `Hi ${user.name},`,
        '',
        `${invitedByName} has added you to ${user.org_name} on FairView as ${user.role === 'hr' ? 'an HR admin' : `a ${user.role}`}.`,
        'Choose your password here to get started:',
        links.inviteUrl(userId, nonce),
        '',
        `This link works once and expires on ${day(user.invite_expires_at)}.`,
        '',
        'FairView',
      ].join('\n'),
    });
    return true;
  } catch (err) {
    console.error(`Could not send invite to user ${userId}:`, err.message);
    return false;
  }
}

// Password reset (D-86). Sent only to an account that exists; the caller always answers the same.
async function sendPasswordReset(user, nonce) {
  try {
    await sendMail({
      to: user.email,
      subject: 'Reset your FairView password',
      text: [
        `Hi ${user.name},`,
        '',
        'Someone asked to reset the password of your FairView account. If it was you, choose a new password here:',
        links.resetUrl(user.id, nonce),
        '',
        'The link works once and expires in one hour. If you did not ask for this, ignore this email: your password stays the same.',
        '',
        'FairView',
      ].join('\n'),
    });
    return true;
  } catch (err) {
    console.error(`Could not send password reset to user ${user.id}:`, err.message);
    return false;
  }
}

// Email check for whoever signs a company up (D-86).
async function sendEmailCheck(user, nonce) {
  try {
    await sendMail({
      to: user.email,
      subject: 'Confirm your email for FairView',
      text: [
        `Hi ${user.name},`,
        '',
        'Please confirm that this is your email address, so you can add people and projects:',
        links.verifyUrl(user.id, nonce),
        '',
        'If you did not sign up for FairView, ignore this email.',
        '',
        'FairView',
      ].join('\n'),
    });
    return true;
  } catch (err) {
    console.error(`Could not send email check to user ${user.id}:`, err.message);
    return false;
  }
}

module.exports = { sendRatingLink, sendInvite, ratingEmail, sendPasswordReset, sendEmailCheck };
