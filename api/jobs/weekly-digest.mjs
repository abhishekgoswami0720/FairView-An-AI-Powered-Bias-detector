// Vercel Schedules target for the weekly client digest (D-88). Private: it has no public URL,
// and only Vercel's scheduler can call it. The work itself is in server/src/jobs/weeklyDigest.js.
import job from '../../server/src/jobs/weeklyDigest.js';

export const POST = job.handler;
