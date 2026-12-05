// The whole FairView loop in a real browser, one role after another, on the demo company
// (Bluepeak Digital). Each test continues from the one before.
const { test, expect } = require('@playwright/test');

const PASSWORD = 'password123';
const CLIENT_EMAIL = 'e2e.client@example.com';
const PROJECT = 'E2E checkout';
const TASK = 'E2E payment retry';
const MANAGER_COMMENT = 'Excellent work, well tested.';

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

// Fails the test on any error React or the browser prints.
function watchConsole(page) {
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

let ratingToken;

test('every dialog stays open until it is closed (dev mode, React StrictMode)', async ({ page }) => {
  const errors = watchConsole(page);
  await logIn(page, 'rahul@fairview.test');
  await page.goto('/projects');
  for (const close of ['Escape', 'button']) {
    await page.getByRole('button', { name: 'New project' }).click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(300); // the D-75 bug closed it a moment after opening
    await expect(dialog).toBeVisible();
    if (close === 'Escape') await page.keyboard.press('Escape');
    else await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('manager creates a project and gives a piece of work to Priya', async ({ page }) => {
  const errors = watchConsole(page);
  await logIn(page, 'rahul@fairview.test');
  await page.goto('/projects');
  await page.getByRole('button', { name: 'New project' }).click();
  const dialog = page.locator('dialog[open]');
  await dialog.getByLabel('Project name').fill(PROJECT);
  await dialog.getByLabel('Name', { exact: true }).fill('Erin Client');
  await dialog.getByLabel('Email', { exact: true }).fill(CLIENT_EMAIL);
  // This loop checks the email that goes out the moment work is delivered (weekly: pilot.spec.js).
  await dialog.getByLabel('Rating emails').selectOption('each');
  await dialog.getByRole('button', { name: 'Create project' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  await page.getByRole('link', { name: PROJECT }).click();
  await page.getByRole('button', { name: 'Add work' }).click();
  const add = page.locator('dialog[open]');
  await add.getByLabel('What needs doing').fill(TASK);
  await add.getByLabel('Who does it').selectOption({ label: 'Priya Sharma' });
  await add.getByRole('button', { name: 'Assign' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.getByText(TASK)).toBeVisible();
  expect(errors).toEqual([]);
});

test('Priya starts and submits the work', async ({ page }) => {
  await logIn(page, 'priya@fairview.test');
  await page.goto('/work');
  const row = page.locator('li').filter({ hasText: TASK });
  await row.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByText('Started.')).toBeVisible();
  await row.getByPlaceholder('Link to the pull request, demo or document').fill('https://git.example/pr/42');
  await row.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByText('Submitted. Your manager will review it.')).toBeVisible();
});

test('Rahul rates it before the client sees it, then sends it', async ({ page, request }) => {
  await logIn(page, 'rahul@fairview.test');
  await page.goto('/review');
  const row = page.locator('li').filter({ hasText: TASK });
  await row.getByRole('radiogroup', { name: `Your rating for ${TASK}` }).getByRole('radio', { name: /^2 stars/ }).click();
  await row.getByLabel('Comment (optional)').fill(MANAGER_COMMENT);
  await row.getByRole('button', { name: 'Rate and send to client' }).click();
  await expect(page.getByText('Rated 2 stars and sent to the client.')).toBeVisible();

  // The email went to the dev outbox (SMTP_URL is empty in the test run).
  const outbox = await (await request.get('/api/dev/outbox')).json();
  const mail = outbox.find((m) => m.to === CLIENT_EMAIL && m.ratingToken);
  expect(mail, 'a rating email to the client').toBeTruthy();
  ratingToken = mail.ratingToken;
});

test('the client rates on the link, once', async ({ page }) => {
  await page.goto(`/rate/${ratingToken}`);
  await expect(page.getByRole('heading', { name: `How was "${TASK}"?` })).toBeVisible();
  await page.getByRole('radio', { name: /^5 stars/ }).click();
  await page.getByRole('button', { name: /^Send 5 stars/ }).click();
  await expect(page.getByRole('heading', { name: 'Thank you' })).toBeVisible();

  await page.goto(`/rate/${ratingToken}`);
  await expect(page.getByRole('heading', { name: 'Already rated' })).toBeVisible();
});

test('Priya sees both ratings once both are in', async ({ page }) => {
  await logIn(page, 'priya@fairview.test');
  await page.goto('/record');
  const row = page.locator('li').filter({ hasText: TASK });
  await expect(row).toContainText(MANAGER_COMMENT);
  await expect(row.getByRole('img', { name: 'Manager 2.0 stars, Client 5.0 stars' })).toBeVisible();
});

test("HR's Gap Card shows when the manager's words contradict his stars", async ({ page }) => {
  test.setTimeout(150_000); // the ML service may still be building its tone model
  await logIn(page, 'hr@fairview.test');
  await expect(async () => {
    await page.goto('/hr');
    await page.getByRole('button', { name: 'Run analysis now' }).click();
    await page.waitForTimeout(1000);
    await page.goto('/hr/gap-cards');
    await page.getByRole('link').filter({ hasText: 'Priya' }).first().click();
    const note = page.locator('li').filter({ hasText: TASK }).getByText('Words sound positive, stars say 2');
    await expect(note).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 140_000, intervals: [3000] });
  await expect(page.getByText(/In \d+ of Rahul's \d+ comments/)).toBeVisible();
});

test("HR's dialogs open, and the audit log records the client's rating", async ({ page }) => {
  const errors = watchConsole(page);
  await logIn(page, 'hr@fairview.test');
  for (const [path, button] of [['/hr/people', 'Add person'], ['/hr/people', 'Import CSV']]) {
    await page.goto(path);
    await page.getByRole('button', { name: button }).click();
    await page.waitForTimeout(300);
    await expect(page.locator('dialog[open]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  }
  await page.goto('/projects');
  await page.getByRole('link', { name: PROJECT }).click();
  await page.getByRole('button', { name: 'Change client contact' }).click();
  await page.waitForTimeout(300);
  await expect(page.locator('dialog[open]')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.goto('/hr/audit');
  await expect(page.locator('li').filter({ hasText: `client ${CLIENT_EMAIL}` }).filter({ hasText: 'gave a client rating' })).toBeVisible();
  expect(errors).toEqual([]);
});
