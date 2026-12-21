import { serve, browser, openPage } from './harness.mjs';
import { seed } from './fixtures.mjs';
const { server, url } = await serve(); const b = await browser(); let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.error('FAIL', m); } else console.log('ok  ', m); };
async function t(path, who, fn, vp) { const s = seed({ asUser: who }); const p = await openPage(b, { seed: s, viewport: vp }); await p.goto(url + '/' + path); await p.waitForTimeout(700); await fn(p, s); ok(p.errors.length === 0, `${path} (${who || 'anon'}) no console errors ${p.errors.join('|')}`); await p.context().close(); }
await t('resources.html', 'student', async (p) => { ok(await p.locator('.res-card').count() === 12, 'hub shows 12 cards'); ok(/of 30/.test(await p.locator('#hubCount').innerText()), 'count says of 30');
  await p.selectOption('#fType', 'PYQ'); await p.waitForTimeout(400); ok(await p.locator('.res-card .badge', { hasText: 'PYQ' }).count() === await p.locator('.res-card').count() && await p.locator('.res-card').count() > 0, 'type filter works');
  await p.click('.res-card [data-act=save]'); await p.waitForTimeout(200); ok(await p.locator('.res-card [data-act=save][aria-pressed=true]').count() === 1, 'save toggles');
  await p.click('.res-card [data-act=download]'); await p.waitForTimeout(300); ok((await p.evaluate(() => window.__FAKE.log)).some((l) => l[0] === 'fn' && l[2]?.resource_id), 'download goes through edge function'); });
await t('pyq.html', null, async (p) => { ok(await p.locator('#fTypeWrap').isHidden(), 'category page locks type'); ok(await p.locator('.res-card').count() > 0, 'pyq lists'); await p.click('.res-card [data-act=download]'); await p.waitForTimeout(1200); ok(/login\.html/.test(p.url()), 'anon download redirects to login'); });
await t('search.html?q=Digital', 'student', async (p) => { ok(await p.inputValue('#fQ') === 'Digital', 'search prefilled'); ok(await p.locator('.res-card').count() > 0, 'search results'); });
await t('branches.html', null, async (p) => ok(await p.locator('#viewList .card').count() === 3, '3 branches'));
await t('branch.html?id=b1', null, async (p) => ok(await p.locator('#viewList .card').count() === 8, '8 semesters'));
await t('semester.html?id=s2&branch=b1', null, async (p) => ok(await p.locator('#viewList .card').count() === 2, 'semester subjects'));
await t('subject.html?id=sub2', null, async (p) => ok(await p.locator('.unit-group').count() > 0, 'subject unit groups'));
await t('resource.html?id=r1', 'student', async (p) => { ok(await p.locator('h1').innerText() !== '', 'detail title'); await p.click('[data-p]'); await p.waitForTimeout(400); ok(await p.locator('iframe.pdf-frame').count() === 1, 'inline preview iframe'); });
await t('resources.html', 'student', async (p) => { ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal overflow @390'); }, { width: 390, height: 800 });
await b.close(); server.close(); process.exit(fail ? 1 : 0);
