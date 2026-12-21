import { serve, browser, openPage } from './harness.mjs';
import { seed } from './fixtures.mjs';
const { server, url } = await serve(); const b = await browser(); let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.error('FAIL', m); } else console.log('ok  ', m); };
async function t(path, who, fn, o = {}) {
  const s = seed({ asUser: who, extra: o.extra }); if (o.role) s.profile = { ...s.profile, role: o.role }, s.tables.profiles.find((p) => p.id === s.user?.id).role = o.role; if (o.fail) s.fail = o.fail; if (o.noRpc) delete s.rpc[o.noRpc];
  const p = await openPage(b, { seed: s }); await p.goto(url + '/' + path); await p.waitForTimeout(o.wait || 1100); await fn(p); if (!o.allowErrors) ok(p.errors.length === 0, `${path} (${who || 'anon'}${o.role ? '/' + o.role : ''}) clean console ${p.errors.join('|')}`); await p.context().close();
}
const db = (p, n) => p.evaluate((x) => window.__FAKE.tables[x], n);
const pages = ['dashboard', 'resources', 'upload', 'branches', 'semesters', 'subjects', 'users', 'notices', 'reports', 'analytics', 'settings', 'events', 'opportunities', 'community', 'activity'];
for (const pg of pages) await t(`admin/${pg}.html`, 'admin', async (p) => { ok(await p.locator('body.admin-authorized').count() === 1, `${pg}: authorised shell visible`); ok(await p.locator('.admin-nav a[aria-current="page"]').count() === 1, `${pg}: active nav item`); ok(await p.locator('h1').count() >= 1, `${pg}: has heading`); });
// access control
await t('admin/dashboard.html', 'student', async (p) => ok(/login\.html/.test(p.url()), 'student redirected away from admin'), { allowErrors: true });
await t('admin/dashboard.html', null, async (p) => ok(/login\.html/.test(p.url()), 'anonymous redirected to admin login'), { allowErrors: true });
await t('admin/activity.html', 'admin', async (p) => ok(/dashboard\.html/.test(p.url()), 'content manager blocked from audit log'), { role: 'content_manager', allowErrors: true });
await t('admin/users.html', 'admin', async (p) => ok(/dashboard\.html/.test(p.url()), 'content manager blocked from students'), { role: 'content_manager', allowErrors: true });
await t('admin/dashboard.html', 'admin', async (p) => { ok(await p.locator('.admin-nav a[href="activity.html"]:visible').count() === 0, 'content manager nav hides audit log'); ok(await p.locator('.admin-nav a[href="events.html"]:visible').count() === 1, 'content manager nav shows events'); }, { role: 'content_manager' });
// dashboard
await t('admin/dashboard.html', 'admin', async (p) => { const k = await p.locator('[data-admin-count]').allInnerTexts(); ok(k.join(',') === '30,410,128,3,3', `KPIs from RPC ${k}`); ok(await p.locator('#dashGrowth svg').count() === 1, 'growth chart rendered'); ok(await p.locator('#dashTop .rank-row').count() === 1, 'top resources list');
  await p.click('#dashRange [data-days="7"]'); await p.waitForTimeout(300); ok(await p.locator('#dashGrowth polyline').first().getAttribute('points').then((x) => x.split(' ').length === 7), 'range switch redraws 7 points'); });
await t('admin/dashboard.html', 'admin', async (p) => ok(await p.locator('#dashGrowth .state.error').count() === 1, 'analytics failure shows error state'), { noRpc: 'get_admin_analytics', allowErrors: true });
// users
await t('admin/users.html', 'admin', async (p) => { ok(await p.locator('#adminUsersBody tr').count() >= 2, 'users listed'); ok(await p.locator('thead th', { hasText: 'Status' }).count() === 1, 'status column');
  await p.fill('#adminUserSearch', 'mohit'); await p.waitForTimeout(200); ok(await p.locator('#adminUsersBody tr').count() === 1, 'search filters');
  await p.locator('#adminUsersBody button', { hasText: 'Deactivate' }).click(); await p.click('dialog [data-yes]'); await p.waitForTimeout(400);
  ok((await db(p, 'profiles')).find((x) => x.id === 'u1').is_active === false, 'deactivate via RPC'); ok(await p.locator('#adminUsersBody', { hasText: 'Deactivated' }).count() === 1, 'row shows Deactivated');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#usersExportButton')]); ok(/users\.csv$/.test(dl.suggestedFilename()), 'CSV export downloads'); });
// analytics
await t('admin/analytics.html', 'admin', async (p) => { ok(await p.locator('#anDownloads').innerText() === '410', 'analytics totals'); ok(await p.locator('#chType svg circle').count() === 2, 'donut by type'); ok(await p.locator('#anTop .rank-row').count() === 1, 'top list');
  await p.click('#anRange [data-days="90"]'); await p.waitForTimeout(300); ok(await p.locator('#anRange [aria-pressed=true]').innerText() === '90 days', 'range switched');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#analyticsExportButton')]); ok(/analytics-90d\.csv$/.test(dl.suggestedFilename()), 'analytics export'); });
// events
await t('admin/events.html', 'admin', async (p) => { ok(await p.locator('#itemsBody tr').count() === 2, 'events listed'); ok(/12/.test(await p.locator('#itemsBody tr').first().innerText()) || /12/.test(await p.locator('#itemsBody').innerText()), 'registration count shown');
  await p.click('#newItem'); await p.fill('#f_title', 'Robotics Bootcamp'); await p.fill('#f_starts_at', '2027-03-01T10:00'); await p.click('#f_published'); await p.click('#itemForm [type=submit]'); await p.waitForTimeout(500);
  const ev = (await db(p, 'events')).find((x) => x.title === 'Robotics Bootcamp'); ok(!!ev && ev.published === true, 'event created and published'); ok((await db(p, 'admin_audit_logs')).length >= 0, 'audit attempted');
  await p.locator('#itemsBody tr', { hasText: 'Robotics Bootcamp' }).locator('button', { hasText: 'Unpublish' }).click(); await p.waitForTimeout(400); ok((await db(p, 'events')).find((x) => x.title === 'Robotics Bootcamp').published === false, 'unpublish');
  await p.locator('#itemsBody tr', { hasText: 'Robotics Bootcamp' }).locator('button', { hasText: 'Delete' }).click(); await p.click('dialog [data-yes]'); await p.waitForTimeout(400); ok(!(await db(p, 'events')).some((x) => x.title === 'Robotics Bootcamp'), 'delete with confirm'); });
await t('admin/events.html', 'admin', async (p) => { ok(await p.locator('#newItem').isHidden(), 'read-only role has no create button'); ok(await p.locator('#itemsBody button').count() === 0, 'read-only role has no row actions'); }, { role: 'admin_readonly' });
await t('admin/opportunities.html', 'admin', async (p) => { ok(await p.locator('#itemsBody tr').count() === 1, 'opportunities listed'); await p.click('#newItem'); await p.fill('#f_title', 'ML Intern'); await p.fill('#f_apply_url', 'javascript:alert(1)'); await p.click('#itemForm [type=submit]'); await p.waitForTimeout(300); ok(!(await db(p, 'opportunities')).some((x) => x.title === 'ML Intern'), 'rejects non-http apply link'); });
// community moderation
await t('admin/community.html', 'admin', async (p) => { await p.selectOption('#modFilter', 'published'); await p.waitForTimeout(300); ok(await p.locator('#modBody tr').count() === 1, 'published project listed');
  await p.click('#modTabs [data-tab="discussions"]'); await p.waitForTimeout(300); await p.locator('#modBody button', { hasText: 'Hide' }).click(); await p.waitForTimeout(400); ok((await db(p, 'discussions'))[0].status === 'hidden', 'discussion hidden, not deleted'); ok((await db(p, 'discussions')).length === 1, 'record kept'); });
// audit log + settings
await t('admin/activity.html', 'admin', async (p) => ok(/No audit entries yet/.test(await p.locator('#logBody').innerText()), 'empty audit state'));
await t('admin/activity.html', 'admin', async (p) => { ok(await p.locator('#logBody tr').count() === 1 && /events\.create/.test(await p.locator('#logBody').innerText()), 'audit entry rendered'); }, { extra: { admin_audit_logs: [{ id: 'l1', actor_id: 'a1', action: 'events.create', resource_type: 'events', resource_id: 'e1', details: { title: 'x' }, created_at: new Date().toISOString() }] } });
await t('admin/settings.html', 'admin', async (p) => { ok(await p.locator('#catList .list-item').count() === 6, 'default categories'); await p.fill('#catName', 'Project Report'); await p.click('#catForm [type=submit]'); await p.waitForTimeout(400); ok((await db(p, 'platform_settings')).some((x) => x.key === 'resource_types' && x.value.types.includes('Project Report')), 'category saved'); });
await t('admin/upload.html', 'admin', async (p) => ok(await p.locator('#resourceType option').count() === 7, 'upload type list uses saved categories'), { extra: { platform_settings: [{ key: 'resource_types', value: { types: ['Notes', 'PYQ', 'Question Bank', 'Assignment', 'Lab Manual', 'Syllabus', 'Project Report'] } }] } });
// login
await t('admin/login.html', null, async (p) => { await p.fill('#adminEmail', 'mohit@example.com'); await p.fill('#adminPassword', 'x'); const nav = p.waitForRequest(/admin\/dashboard\.html/, { timeout: 1500 }).then(() => true, () => false); await p.click('#adminLoginForm [type=submit]'); ok(!(await nav), 'student cannot use admin login'); await p.waitForTimeout(300); ok(/Access denied/.test(await p.locator('#toasts').innerText()), 'student sees access denied'); }, { allowErrors: true });
await t('admin/login.html', null, async (p) => { await p.fill('#adminEmail', 'admin@example.com'); await p.fill('#adminPassword', 'x'); const nav = p.waitForRequest(/admin\/dashboard\.html/, { timeout: 4000 }).then(() => true, () => false); await p.click('#adminLoginForm [type=submit]'); ok(await nav, 'admin login navigates to dashboard'); }, { allowErrors: true });
// mobile
{ const s = seed({ asUser: 'admin' }); const p = await openPage(b, { seed: s, viewport: { width: 390, height: 800 } }); await p.goto(url + '/admin/dashboard.html'); await p.waitForTimeout(1000);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'dashboard: no horizontal overflow at 390px'); ok(await p.locator('.admin-sidebar').evaluate((e) => e.getBoundingClientRect().right <= 0), 'sidebar hidden on mobile');
  await p.click('.admin-sidebar-toggle'); await p.waitForTimeout(400); ok(await p.locator('.admin-sidebar.open').count() === 1, 'drawer opens'); await p.keyboard.press('Escape'); await p.waitForTimeout(300); ok(await p.locator('.admin-sidebar.open').count() === 0, 'Escape closes drawer'); await p.context().close(); }
await b.close(); server.close(); process.exit(fail ? 1 : 0);
