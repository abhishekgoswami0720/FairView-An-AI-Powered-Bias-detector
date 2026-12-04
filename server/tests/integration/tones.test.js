// The tone check: after the gap analysis, every rating comment not yet judged goes to the
// ML service's /tone. Its answer is stored, shown to HR on the Gap Card, and never shown to
// the manager or the employee. A fake ML service stands in; the real model has its own tests.
const express = require('express');
const db = require('../helpers/db');

let stub;
let toneAnswer;
let toneRequests = [];
let fx;
let analysis;
let c;

// The fake model: "great" is clearly positive, "late" clearly negative, anything else neutral.
function fakeTone(body) {
  return {
    comments: body.comments.map(({ id, text, stars }) => {
      const tone = /great/i.test(text) ? 'positive' : /late/i.test(text) ? 'negative' : 'neutral';
      const disagrees = (tone === 'positive' && stars <= 2) || (tone === 'negative' && stars >= 4);
      return { id, tone, confidence: tone === 'neutral' ? 0.6 : 0.95, disagrees, probabilities: {} };
    }),
    model: { name: 'fake-tone' },
  };
}

beforeAll(async () => {
  const ml = express();
  ml.use(express.json({ limit: '5mb' }));
  ml.post('/analyze', (req, res) =>
    res.json({
      pairs: [
        { managerId: String(c.rahul._id), employeeId: String(c.priya._id), n: 3, managerAvg: 2, clientAvg: 5, meanGap: -3, restN: 1, restMeanGap: 0, z: -6, eligible: true, flagged: true, direction: 'lower' },
      ],
    })
  );
  ml.post('/tone', (req, res) => {
    toneRequests.push(req.body);
    const answer = toneAnswer(req.body);
    if (typeof answer === 'number') return res.status(answer).json({ detail: 'no' });
    return res.json(answer);
  });
  stub = ml.listen(0);
  process.env.ML_URL = `http://127.0.0.1:${stub.address().port}`;
  process.env.ML_API_KEY = 'ml-key';
  fx = require('../helpers/fixtures');
  analysis = require('../../src/services/analysis');
  await db.connect();
  c = await fx.makeCompany();
  const work = (o) => fx.workTo('client_rated', { manager: c.rahul, employee: c.priya, project: c.project, managerScore: 2, clientScore: 5, ...o });
  await work({ managerComment: 'Great work, shipped early.', clientComment: 'Great, exactly what we needed.' });
  await work({ managerComment: 'Great attention to detail.' });
  await work({}); // no comments at all
  await fx.workTo('client_rated', { manager: c.rahul, employee: c.aman, project: c.project, managerScore: 4, clientScore: 4, managerComment: 'Late again.' });
});
afterAll(async () => {
  await db.disconnect();
  stub.close();
});

test('while the model is still loading (503), the gap analysis still succeeds and nothing is stored', async () => {
  toneAnswer = () => 503;
  const result = await analysis.runAnalysis(c.org._id);
  expect(result).toMatchObject({ status: 'ok', cardsCreated: 1, tones: { status: 'loading', judged: 0 } });
  expect(await db.sql('select * from rating_tones')).toHaveLength(0);
});

test('a broken tone check never fails the gap analysis', async () => {
  toneAnswer = () => 500;
  const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
  const result = await analysis.runAnalysis(c.org._id);
  spy.mockRestore();
  expect(result.status).toBe('ok');
  expect(result.tones.status).toBe('failed');
  const org = await db.sqlOne('select analysis_last_status from organizations where id = $1', [c.org._id]);
  expect(org.analysis_last_status).toBe('ok');
});

test('every comment is judged once: empty comments are skipped, nothing is sent twice', async () => {
  toneAnswer = fakeTone;
  toneRequests = [];
  const first = await analysis.runAnalysis(c.org._id);
  expect(first.tones).toEqual({ status: 'ok', judged: 4 }); // 3 manager comments + 1 client comment
  const sent = toneRequests[0].comments;
  expect(sent.map((x) => x.stars).sort()).toEqual([2, 2, 4, 5]);
  expect(sent.every((x) => /^(manager|client):[0-9a-f-]{36}$/.test(x.id))).toBe(true);

  const stored = await db.sql('select side, tone, disagrees, model from rating_tones order by side, tone');
  expect(stored).toEqual([
    { side: 'client', tone: 'positive', disagrees: false, model: 'fake-tone' },
    { side: 'manager', tone: 'negative', disagrees: true, model: 'fake-tone' },
    { side: 'manager', tone: 'positive', disagrees: true, model: 'fake-tone' },
    { side: 'manager', tone: 'positive', disagrees: true, model: 'fake-tone' },
  ]);

  const again = await analysis.runAnalysis(c.org._id);
  expect(again.tones).toEqual({ status: 'ok', judged: 0 });
  expect(toneRequests).toHaveLength(1); // nothing left to judge, so no second call
});

test("HR sees each comment's tone and a count on the Gap Card", async () => {
  const [card] = (await fx.api.get(c.hr, '/api/gap-cards?status=open')).body;
  const detail = (await fx.api.get(c.hr, `/api/gap-cards/${card._id}`)).body;
  expect(detail.current.tone).toEqual({ manager: { comments: 2, disagree: 2 }, client: { comments: 1, disagree: 0 } });
  const praised = detail.ratings.find((r) => r.managerComment === 'Great work, shipped early.');
  expect(praised.managerTone).toEqual({ tone: 'positive', confidence: 0.95, disagrees: true });
  expect(praised.clientTone).toMatchObject({ tone: 'positive', disagrees: false });
  const silent = detail.ratings.find((r) => !r.managerComment);
  expect(silent.managerTone).toBeNull();
  expect(silent.clientTone).toBeNull();
});

test('the manager and the employee never see the tone check', async () => {
  for (const [who, path] of [[c.rahul, '/api/tasks'], [c.rahul, '/api/insights/team'], [c.priya, '/api/insights/record'], [c.priya, '/api/tasks']]) {
    const res = await fx.api.get(who, path);
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toMatch(/disagrees|"tone"/);
  }
});
