// Runs before every test file, before any app code is loaded.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-only-for-tests';
process.env.RATE_LIMIT = 'off';       // rate limits would make fast tests fail
process.env.AUTO_ANALYSIS = 'false';  // tests run the analysis themselves when they need it
process.env.APP_URL = 'http://app.test';
// Set to empty, not deleted: dotenv fills in missing settings from .env, so a deleted
// SMTP_URL would come back and the tests would send real email.
process.env.SMTP_URL = '';            // emails go to the in-memory outbox
process.env.ML_URL = '';
process.env.CRON_SECRET = 'test-cron-secret-1234'; // what Vercel Cron Jobs would send (D-88)
