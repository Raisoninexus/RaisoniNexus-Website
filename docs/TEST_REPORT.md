# Test report — Raisoni Nexus 2.0

Environment: headless Chromium (Playwright) against a static server, with `@supabase/supabase-js` replaced by an in-repo fake (`tests/fake-supabase.js`) seeded from `tests/fixtures.mjs`. **No live Supabase project was contacted.**

| Suite | Checks | Result |
|---|---|---|
| `scripts/test-static.mjs` (JS syntax, local links/scripts) | 28 JS, 48 HTML files | pass |
| `tests/study.test.mjs` (Study Hub, detail, protected download, 390px overflow) | 26 | pass |
| `tests/pages.test.mjs` (auth, profile, settings, static pages) | 28 | pass |
| `tests/features.test.mjs` (dashboard) | 18 | pass |
| `tests/features2.test.mjs` (events, opportunities, projects, community, notifications) | 28 | pass |
| `tests/admin.test.mjs` (15 admin pages, role redirects, KPIs, charts, CSV export, deactivate, event CRUD, moderation, categories, login, mobile drawer) | 119 | pass |

Every suite also asserts a clean browser console. Screenshots of home, Study Hub (mobile), dashboard and admin (desktop and 390px) were reviewed by eye.

## Not tested
- Live Supabase: migration SQL, RLS policies, RPC role checks and the `download-resource` change are code-reviewed only. Run the deployment checklist on staging.
- Lighthouse / Core Web Vitals / real mid-range Android: **not measured; no scores are claimed.**
- Cross-browser (only Chromium), screen readers, email flows, Google OAuth round-trip.
- The fake client cannot prove security; it only proves UI behaviour.
