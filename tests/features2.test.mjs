import { serve, browser, openPage } from './harness.mjs';
import { seed } from './fixtures.mjs';
const { server, url } = await serve(); const b = await browser(); let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.error('FAIL', m); } else console.log('ok  ', m); };
async function t(path, who, fn, o = {}) { const s = seed({ asUser: who }); if (o.fail) s.fail = o.fail; const p = await openPage(b, { seed: s }); await p.goto(url + '/' + path); await p.waitForTimeout(900); await fn(p); ok(p.errors.length === 0, `${path} (${who || 'anon'}) clean console ${p.errors.join('|')}`); await p.context().close(); }
const db = (p, n) => p.evaluate((x) => window.__FAKE.tables[x], n);
await t('events.html', 'student', async (p) => { ok(await p.locator('.ev-card').count() === 2, 'two upcoming events'); await p.click('[data-reg="e1"]'); await p.waitForTimeout(300); ok((await db(p, 'event_registrations')).length === 1, 'registration inserted'); ok(await p.locator('[data-cancel="e1"]').count() === 1, 'button flips to cancel');
  await p.click('[data-c="Workshop"]'); ok(await p.locator('.ev-card').count() === 1, 'category filter'); await p.click('[data-w="past"]'); ok(/No past events/.test(await p.locator('#list').innerText()), 'past empty state'); });
await t('events.html', null, async (p) => ok(await p.locator('a', { hasText: 'Sign in to register' }).count() === 2, 'anon sees sign-in CTA'));
await t('events.html', 'student', async (p) => ok(await p.locator('#list .state.error').count() === 1, 'error state on failure'), { fail: { events: true } });
await t('opportunities.html', null, async (p) => { ok(await p.locator('#list .card').count() === 1, 'opportunity listed'); ok(await p.locator('a[href="https://example.com/apply"][rel*=noopener]').count() === 1, 'apply link is noopener'); await p.fill('#oq', 'zzz'); await p.waitForTimeout(300); ok(/No opportunities match/.test(await p.locator('#list').innerText()), 'filter empty state'); });
await t('projects.html', 'student', async (p) => { ok(await p.locator('.proj-card').count() === 1, 'showcase lists published only'); await p.click('[data-like]'); await p.waitForTimeout(300); ok((await db(p, 'project_likes')).length === 1, 'like stored');
  await p.click('#submitBtn'); await p.fill('#pt', 'Campus Maps'); await p.fill('#ps', 'Indoor navigation for the campus.'); await p.fill('#pg', 'Maps, Flutter'); await p.click('#pf [type=submit]'); await p.waitForTimeout(500);
  const rows = await db(p, 'projects'); ok(rows.some((r) => r.title === 'Campus Maps' && r.status === 'pending'), 'submission stored as pending'); ok(/Awaiting approval/.test(await p.locator('#list').innerText()), 'my submissions shows pending'); });
await t('notifications.html', 'student', async (p) => { ok(await p.locator('.n-group').count() > 0, 'grouped notifications'); await p.click('#markRead'); await p.waitForTimeout(200); ok(await p.locator('.badge', { hasText: 'New' }).count() === 0, 'mark all read clears New'); });
await b.close(); server.close(); process.exit(fail ? 1 : 0);
