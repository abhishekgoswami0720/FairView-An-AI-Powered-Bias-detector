// Browser tests of the whole loop, against the DEV servers on purpose: React's StrictMode
// only runs in development, and the dialog bug of D-75 only showed up there (D-78).
// Starts, in order: the ML service, the demo API (a throw-away PostgreSQL, seeded), the web app.
const { defineConfig, devices } = require('@playwright/test');

const ML_PORT = 8000;
const API_PORT = 5000; // the web app's dev proxy sends /api here
const WEB_PORT = 5173;

module.exports = defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1, // the tests share one demo company and run in order
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Locally, a Chromium that is already installed can be used: CHROMIUM_PATH=/path/to/chrome
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: [
    {
      command: `${process.env.PYTHON || 'python'} -m uvicorn app.main:app --port ${ML_PORT}`,
      cwd: '../ml',
      url: `http://localhost:${ML_PORT}/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: 'npm run demo',
      cwd: '../server',
      url: `http://localhost:${API_PORT}/api/health`,
      env: { PORT: String(API_PORT), ML_URL: `http://localhost:${ML_PORT}`, ML_API_KEY: '', DEV_OUTBOX: 'true', AUTO_ANALYSIS: 'true', SMTP_URL: '' }, // SMTP_URL empty: emails go to the dev outbox, never out
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    {
      command: `npm run dev -- --port ${WEB_PORT} --strictPort`,
      cwd: '../client',
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
