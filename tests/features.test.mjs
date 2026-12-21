import { serve, browser, openPage } from './harness.mjs';
import { seed } from './fixtures.mjs';
const { server, url } = await serve(); const b = await browser(); let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.error('FAIL', m); } else console.log('ok  ', m); };
async function t(path, who, fn, o = {}) { const s = seed({ asUser: who, extra: o.extra }); if (o.fail) s.fail = o.fail; const p = await openPage(b, { seed: s, viewport: o.vp }); await p.goto(url + '/' + path); await p.waitForTimeout(o.wait || 900); await fn(p, s); if (!o.allowErrors) ok(p.errors.length === 0, `${path} (${who || 'anon'}) clean console ${p.errors.join('|')}`); await p.context().close(); }
const db = (p, n) => p.evaluate((x) => window.__FAKE.tables[x], n);
// ---- dashboard
await t('dashboard.html', 'student', async (p) => {
  ok(/Mohit/.test(await p.locator('#dWelcome').innerText()), 'dashboard greets the student by name');
  ok(await p.locator('#dStats .card').count() === 4, 'four stat tiles');
  await p.fill('#planTitle', 'Revise Unit 3'); await p.click('#planForm button'); await p.waitForTimeout(300);
  ok(await p.locator('#planList .task').count() === 1, 'task added'); ok((await db(p, 'study_tasks')).length === 1, 'task persisted');
  await p.check('#planList input[type=checkbox]'); await p.waitForTimeout(300); ok((await db(p, 'study_tasks'))[0].completed === true, 'task completed persisted');
  await p.fill('#goalTitle', 'Finish DLD'); await p.click('#goalForm button'); await p.waitForTimeout(300); ok(await p.locator('#goalList .task').count() === 1, 'goal added');
  await p.click('#planList [data-del]'); await p.waitForTimeout(300); ok((await db(p, 'study_tasks')).length === 0, 'task deleted');
  await p.click('#tStart'); await p.waitForTimeout(1200); ok(!/^25:00$/.test(await p.locator('#tFace').innerText()), 'timer counts down'); ok(/Pause/.test(await p.locator('#tStart').innerText()), 'timer shows pause');
  await p.click('#tStart'); await p.click('#tReset'); ok(await p.locator('#tFace').innerText() === '25:00', 'timer reset');
  ok(await p.locator('#dRec .res-card').count() > 0, 'recommendations render'); ok(/branch and semester/.test(await p.locator('#rcNote').innerText()), 'recommendations labelled honestly');
  ok(await p.locator('#dEvents .list-item').count() > 0, 'upcoming events'); ok(await p.locator('#dNotices .list-item').count() === 2, 'announcements');
  // finishing a focus session logs it
  await p.evaluate(() => localStorage.setItem('nx-timer', JSON.stringify({ mode: 'focus', remaining: 1000, endsAt: Date.now() + 700, logged: false })));
});
await t('dashboard.html', null, async (p) => ok(/login\.html\?next=/.test(p.url()), 'dashboard requires sign-in'), { allowErrors: true });
await t('dashboard.html', 'student', async (p) => ok(await p.locator('#planList .state.error').count() === 1, 'missing-table widget shows setup state, page survives'), { fail: { study_tasks: true } });
await b.close(); server.close(); process.exit(fail ? 1 : 0);
