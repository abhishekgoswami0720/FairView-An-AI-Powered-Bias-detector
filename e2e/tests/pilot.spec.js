// Pilot features in a real browser (D-87, D-88): import a task list from CSV, deliver on a
// weekly project, and the client rates the whole week on one page. Runs after loop.spec.js.
const path = require('path');
const fs = require('fs');
const os = require('os');
const { test, expect } = require('@playwright/test');

const PASSWORD = 'password123';
const CLIENT_EMAIL = 'weekly.client@example.com';
const PROJECT = 'E2E weekly project';
const TASKS = ['E2E import one', 'E2E import two'];

test.describe.configure({ mode: 'serial' });

async function logIn(page, email) {
  await page.context().clearCookies();
  await page.goto('/login');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/login');
  await page.getByLabel('Work email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).not.toHaveURL(/\/login$/);
}

function watchConsole(page) {
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

let digestToken;

test('a manager makes a weekly project and imports its work from a CSV file', async ({ page }) => {
  const errors = watchConsole(page);
  await logIn(page, 'rahul@fairview.test');
  await page.goto('/projects');
  await page.getByRole('button', { name: 'New project' }).click();
  const dialog = page.locator('dialog[open]');
  await dialog.getByLabel('Project name').fill(PROJECT);
  await dialog.getByLabel('Name', { exact: true }).fill('Wendy Client');
  await dialog.getByLabel('Email', { exact: true }).fill(CLIENT_EMAIL);
  await expect(dialog.getByLabel('Rating emails')).toHaveValue('weekly'); // the default
  await dialog.getByRole('button', { name: 'Create project' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.getByRole('link', { name: PROJECT }).click();

  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fv-')), 'work.csv');
  // A bad line first: nothing may be added.
  fs.writeFileSync(file, `title,assignee\n${TASKS[0]},priya@fairview.test\n${TASKS[1]},nobody@fairview.test\n`);
  await page.getByRole('button', { name: 'Import CSV' }).click();
  const imp = page.locator('dialog[open]');
  await imp.getByLabel('Choose a file').setInputFiles(file);
  await expect(imp.getByText('Nothing was added.')).toBeVisible();
  await expect(imp.getByText(/Line 3: "nobody@fairview.test" is not an active employee/)).toBeVisible();
  // Fixed file: Priya by email, Aman by full name.
  fs.writeFileSync(file, `title,assignee\n${TASKS[0]},priya@fairview.test\n${TASKS[1]},Aman Gupta\n`);
  await imp.getByLabel('Choose a file').setInputFiles(file);
  await expect(imp.getByText('2 pieces of work added.')).toBeVisible();
  await page.keyboard.press('Escape');
  for (const t of TASKS) await expect(page.getByText(t)).toBeVisible();
  expect(errors).toEqual([]);
});

test('the work is done, rated and delivered, and waits for the weekly email', async ({ page, request }) => {
  for (const [email, task] of [['priya@fairview.test', TASKS[0]], ['aman@fairview.test', TASKS[1]]]) {
    await logIn(page, email);
    await page.goto('/work');
    const row = page.locator('li').filter({ hasText: task });
    await row.getByRole('button', { name: 'Start' }).click();
    await expect(page.getByText('Started.')).toBeVisible();
    await row.getByPlaceholder('Link to the pull request, demo or document').fill('https://git.example/pr/7');
    await row.getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByText('Submitted. Your manager will review it.')).toBeVisible();
  }
  await logIn(page, 'rahul@fairview.test');
  await page.goto('/review');
  for (const task of TASKS) {
    const row = page.locator('li').filter({ hasText: task });
    await row.getByRole('radiogroup', { name: `Your rating for ${task}` }).getByRole('radio', { name: /^4 stars/ }).click();
    await row.getByRole('button', { name: 'Rate and send to client' }).click();
    await expect(page.getByText("Rated 4 stars. It goes to the client in this week's email.")).toBeVisible();
  }
  const outbox = await (await request.get('/api/dev/outbox')).json();
  expect(outbox.filter((m) => m.to === CLIENT_EMAIL)).toEqual([]);
  await page.goto('/projects');
  await page.getByRole('link', { name: PROJECT }).click();
  await expect(page.getByText('2 delivered pieces waiting for the next weekly email')).toBeVisible();
});

test('HR sends the weekly emails now: the client gets ONE email', async ({ page, request }) => {
  await logIn(page, 'hr@fairview.test');
  await page.goto('/projects');
  await page.getByRole('button', { name: 'Send weekly emails now' }).click();
  await expect(page.getByText(/weekly emails? sent to clients/)).toBeVisible();
  const mails = (await (await request.get('/api/dev/outbox')).json()).filter((m) => m.to === CLIENT_EMAIL);
  expect(mails).toHaveLength(1);
  expect(mails[0].subject).toMatch(/delivered 2 pieces of work this week/);
  digestToken = mails[0].digestToken;
  expect(digestToken).toBeTruthy();
});

test('the client rates the week on one page, one piece at a time', async ({ page }) => {
  const errors = watchConsole(page);
  await page.setViewportSize({ width: 390, height: 844 }); // a phone
  await page.goto(`/digest/${digestToken}`);
  await expect(page.getByRole('heading', { name: "How was this week's work?" })).toBeVisible();
  await expect(page.getByText('2 pieces left to rate.')).toBeVisible();
  const first = page.locator('li').filter({ hasText: TASKS[0] });
  await first.getByRole('radio', { name: /^5 stars/ }).click();
  await first.getByRole('button', { name: /^Send 5 stars/ }).click();
  await expect(first.getByText('Rated 5 stars. Thank you.')).toBeVisible();
  await expect(page.getByText('1 piece left to rate.')).toBeVisible();

  // Coming back later: the first stays rated, the second can still be rated.
  await page.reload();
  await expect(page.locator('li').filter({ hasText: TASKS[0] }).getByText('Rated 5 stars. Thank you.')).toBeVisible();
  const second = page.locator('li').filter({ hasText: TASKS[1] });
  await second.getByRole('radio', { name: /^2 stars/ }).click();
  await second.getByRole('button', { name: /^Send 2 stars/ }).click();
  await expect(page.getByText(/All done\. Thank you/)).toBeVisible();
  await page.screenshot({ path: path.join(__dirname, '..', 'test-results', 'digest-phone.png'), fullPage: true });
  expect(errors).toEqual([]);
});
