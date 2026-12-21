# Raisoni Nexus — Implementation Plan

## Phase A — Audit and safety baseline

- [x] Inspect repository structure and technologies.
- [x] Inspect Supabase schema, RLS, Edge Functions, and frontend data flows.
- [x] Document architecture, bugs, and findings.
- [x] Verify the deployed Supabase bucket and platform-table baseline; resource data and storage settings were preserved.

## Phase B — Security and access control

1. [x] Inventory production storage read-only; the bucket is private and existing resource URLs are object paths. A broad authenticated read policy needs removal.
2. [x] Validate upload restrictions and confirm uploads store private object paths rather than public URLs.
3. Test every admin mutation through RLS and Edge Function authorization.
4. [x] Add baseline Vercel security headers.
5. Add server-side input validation and storage-enforced file-size/type limits; client-side validation and migration `202612070005` are prepared, but production application is pending.
6. Add rate limiting where Supabase or Edge Function infrastructure supports it.
7. [x] Apply and verify the corrected storage-policy migration after approval.

## Phase C — Core resource experience

1. [x] Add unit/academic-year fields; normalized category taxonomy remains open.
2. [x] Implement paginated resource queries with server-side search and filters.
3. [x] Add sort options, unit/year/date filters, result count, URL query state, and clear-all behavior.
4. [x] Add resilient loading/empty/error/retry states for the paginated listing. Grid/list remains open.
5. [x] Remove duplicate generic download/bookmark handlers.
6. [x] Add resource-view tracking and reporting tables with RLS; bookmark views remain open.
7. Preserve existing route and category compatibility.

## Phase D — Student experience

1. Improve dashboard personalization and recent resources.
2. [x] Add saved/recent resource sections to the student profile.
3. [x] Add authenticated resource reporting with a role-restricted admin review queue.
4. Add notification preferences and account controls.
5. Add study planner, countdown, and progress tracking only after schema design.
6. [x] Add a PWA manifest and service worker with a static public app shell.

## Phase E — Admin experience

1. Split `admin.js` into focused modules.
2. Complete bulk operations and confirmation flows.
3. [x] Add admin audit log writes for content, notice, report, and user-management mutations.
4. Add duplicate detection and resource versioning.
5. [x] Add the report inbox UI and platform settings/report tables; verify authenticated report flows before production use.
6. Add analytics queries that use real database aggregates.

## Phase F — Nexus AI

1. [x] Implement the server-side Gemini/Hugging Face provider abstraction.
2. [x] Keep provider credentials server-side.
3. [x] Show setup guidance when no provider is configured.
4. [x] Restrict resource context to a published resource explicitly supplied to the server.
5. [x] Add persistent owner-scoped chat history, new/delete controls, copy, and error states.
6. Add streaming if supported; verify authenticated provider conversations after provider setup.

## Phase G — Quality and delivery

1. [x] Introduce package scripts for static validation.
2. [x] Add unit tests for resource-filter logic and admin-role helpers.
3. Add integration tests for Supabase migrations and RLS.
4. Add Playwright smoke tests for critical student/admin journeys.
5. Run a production static build or validation pipeline.
6. Create deployment, test, admin, and final implementation reports.
