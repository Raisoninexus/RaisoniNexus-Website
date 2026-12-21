# Raisoni Nexus 2.0 — status

## Delivered
- **Design system & shell:** white/lavender bento design, dark theme (no flash), responsive header, drawer and mobile bottom nav, skeleton/empty/error states everywhere, `prefers-reduced-motion` respected, lazy images, no new dependencies.
- **Public/student pages (30):** home, Study Hub (hub, notes, PYQ, question bank, assignments, lab manuals, syllabus), branches → semester → subject → resource detail (inline PDF preview), search, login/register/forgot password, profile, settings, notices, about/contact/privacy/terms, dashboard, events, opportunities, projects, community, notifications.
- **Study Hub:** URL-synced filters (type/branch/semester/subject/search), load-more, bookmarks (DB when signed in, local otherwise), popular items from real download counts, previews and downloads **only** via the `download-resource` Edge Function (signed URL, session required, deactivated students blocked, previews not counted as downloads).
- **Dashboard:** real data only — planner tasks, daily goals, Pomodoro timer (persisted), recents, saved resources, events, announcements. Missing-table state if the migration is not applied.
- **Admin workspace (17 pages):** sidebar shell, KPI cards, dependency-free SVG charts, analytics with 7/30/90/365-day range and CSV export, students (search/filter/export, activate/deactivate via RPC), resources, upload, branches/semesters/subjects, announcements, reports, events and opportunities CRUD, community moderation (hide/approve, never delete), audit-log viewer, resource-category management, settings. Role pages: admin, content_manager, student_support, admin_readonly.
- **Security:** authorisation is enforced by RLS and SECURITY DEFINER RPC role checks; hidden buttons are cosmetic. CSV exports neutralise spreadsheet formulas. CSP and security headers in `vercel.json`. No secrets in the repo (the committed Supabase URL/publishable key are public by design).
- **Preserved:** accounts, data, auth (incl. Google OAuth), welcome-email flow, protected downloads, admin access and roles, all routes.

## You must do (cannot be done from here)
1. Run `supabase/migrations/202612200001_nexus_2_features.sql` on your Supabase project (take a backup first).
2. Redeploy the `download-resource` Edge Function (`supabase functions deploy download-resource`).
3. Deploy to Vercel. See `DEPLOYMENT_GUIDE.md`.

## Not done / honest limitations
- **Nothing was run against a live Supabase project.** All tests use an offline fake client, so RLS policies, the migration SQL and the Edge Function change are reviewed but **untested live**.
- **Lighthouse and real-device performance were not measured** (no Lighthouse available in the build environment). Performance work is design-level only: no framework, deferred scripts, SVG sprite, lazy images, no heavy libraries.
- **AI study assistant:** the old floating assistant is not part of the 2.0 UI (its script is archived in `legacy/js/ai-assistant.js`; the `nexus-ai` function is untouched). It needs your own API key; re-adding it is a separate task.
- Resource-report and material-request pages reuse the original admin logic restyled, not rewritten.
- Hardcoded fallback list of six resource types remains if `platform_settings` has no `resource_types` row.
