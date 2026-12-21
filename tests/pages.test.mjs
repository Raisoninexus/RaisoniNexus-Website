import { serve, browser, openPage } from './harness.mjs';
import { seed } from './fixtures.mjs';
const { server, url } = await serve(); const b = await browser(); let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.error('FAIL', m); } else console.log('ok  ', m); };
async function t(path, who, fn) { const s = seed({ asUser: who }); const p = await openPage(b, { seed: s }); await p.goto(url + '/' + path); await p.waitForTimeout(700); await fn(p, s); ok(p.errors.length === 0, `${path} (${who || 'anon'}) clean console ${p.errors.join('|')}`); await p.context().close(); }
await t('login.html', null, async (p, s) => { await p.fill('#email', 'mohit@example.com'); await p.fill('#password', 'password1'); await p.click('button[type=submit]'); await p.waitForTimeout(800); ok(/dashboard/.test(p.url()), 'login redirects to dashboard'); });
await t('login.html', null, async (p) => { await p.fill('#email', 'nobody@example.com'); await p.fill('#password', 'password1'); await p.click('button[type=submit]'); await p.waitForTimeout(400); ok(/Invalid/.test(await p.locator('.form-msg').innerText()), 'bad login shows error'); });
await t('register.html', null, async (p, s) => { await p.fill('#name', 'New Student'); await p.fill('#email', 'new@example.com'); await p.fill('#password', 'password1'); await p.click('button[type=submit]'); await p.waitForTimeout(500); ok(/Check your email/.test(await p.locator('.state').innerText()), 'signup shows confirm-email state'); ok((await p.evaluate(() => window.__FAKE.signups)).length === 1, 'signup called'); });
await t('forgot-password.html', null, async (p) => { await p.fill('#email', 'a@b.co'); await p.click('button[type=submit]'); await p.waitForTimeout(400); ok(/reset email/.test(await p.locator('.form-msg').innerText()), 'reset confirmation'); });
await t('login.html', 'admin', async (p) => { await p.waitForTimeout(500); ok(/admin\/dashboard/.test(p.url()), 'admin routed to admin panel'); });
await t('profile.html', null, async (p) => { await p.waitForTimeout(800); ok(/login\.html\?next=/.test(p.url()), 'profile requires login'); });
await t('profile.html', 'student', async (p) => { ok(/Mohit/.test(await p.locator('#pHead').innerText()), 'profile shows student name'); ok(await p.locator('#pStats .card').count() === 3, 'profile stats'); });
await t('settings.html', 'student', async (p) => { await p.fill('#sName', 'Mohit R'); await p.click('#fProf button[type=submit]'); await p.waitForTimeout(500); ok(/Saved/.test(await p.locator('#fProf .form-msg').innerText()), 'settings save works'); });
await t('notices.html', null, async (p) => ok(await p.locator('#nList .list-item').count() === 2, 'notices list'));
await t('contact.html', null, async (p) => { await p.fill('#requesterName', 'Test'); await p.fill('#requesterEmail', 't@t.co'); await p.fill('#requestedMaterial', 'DLD notes'); await p.click('#materialRequestForm [type=submit]'); await p.waitForTimeout(500); ok((await p.evaluate(() => window.__FAKE.tables.material_requests)).length === 1, 'material request stored'); });
for (const f of ['about', 'privacy', 'terms']) await t(`${f}.html`, null, async (p) => ok(await p.locator('h1').count() === 1, `${f} renders`));
await b.close(); server.close(); process.exit(fail ? 1 : 0);
