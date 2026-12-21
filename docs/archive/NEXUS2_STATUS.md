# Raisoni Nexus 2.0 — build status (PARTIAL, handoff)

This is NOT a finished rebuild. The site in this folder is still mostly the original pages plus a new foundation.
Only src/pages/index.html (a 1-line stub) has been regenerated; running `node scripts/build-pages.mjs` overwrites root index.html with that stub.
Do NOT run the page builder until real pages exist in src/pages/, or restore index.html from the original zip.

## Done and tested (smoke-tested with the offline fake-Supabase harness)
- supabase/migrations/202612200001_nexus_2_features.sql — additive, idempotent: profiles.is_active, events, event_registrations,
  opportunities, projects, project_likes, discussions, discussion_replies, study_tasks, daily_goals, focus_sessions, RLS, analytics RPCs.
  NOT yet run against any database.
- supabase/functions/download-resource — blocks deactivated students; `mode: "preview"` no longer counts as a download. Needs redeploy.
- assets/css/nexus.css (design system), assets/icons/sprite.svg, assets/js/nx.js (core), assets/js/nx-resources.js (Study Hub logic),
  assets/js/theme-init.js, scripts/build-pages.mjs + src/partials (header, footer, bottom nav, layouts).
- tests/harness.mjs, tests/fixtures.mjs, tests/fake-supabase.js (offline Playwright tests).

## Not done
Homepage, Study Hub pages, auth pages, profile/settings, dashboard, community/projects/events/opportunities/notifications,
the whole admin redesign (admin/*.html are still the OLD pages), charts, docs, Lighthouse measurements, final ZIP.
Two parallel workers were started for admin and student-feature pages; both were cut off by an account rate limit before writing anything.
