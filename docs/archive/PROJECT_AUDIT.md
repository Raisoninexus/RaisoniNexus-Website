# Raisoni Nexus — Project Audit

## Audit scope

This audit covers the cloned `Raisoninexus/RaisoniNexus-Website` repository at the time of review. The project is a static HTML/CSS/Vanilla JavaScript application with Supabase Authentication, PostgreSQL, Storage, and Edge Functions.

## Executive summary

Raisoni Nexus already has substantial public and admin functionality, live Supabase integration, role-aware navigation, RLS policies, and protected download Edge Function logic. The largest architectural risk is that the public resource bucket may bypass the intended signed-download protection when it is public. The second-largest issue is that resource browsing currently downloads all published resources and applies filters in the browser, so search, filtering, pagination, and mobile performance will degrade as content grows.

## Repository inventory

- Student pages: `index.html`, `branches.html`, `branch.html`, `semester.html`, `subject.html`, `resources.html`, category pages, `search.html`, `notices.html`, `profile.html`, `login.html`, `contact.html`, `about.html`, and policy pages.
- Admin pages: `admin/dashboard.html`, `admin/resources.html`, `admin/upload.html`, `admin/users.html`, `admin/notices.html`, taxonomy pages, `admin/analytics.html`, and `admin/settings.html`.
- Frontend assets: `assets/css/*.css` and `assets/js/*.js`.
- Database: `database/schema.sql`, `database/seed.sql`, and `supabase/rls.sql`.
- Supabase migration: `supabase/migrations/202610270001_admin_access_roles.sql`.
- Edge Functions: `supabase/functions/download-resource/index.ts` and `supabase/functions/admin-users/index.ts`.

## Technology assessment

| Area | Existing implementation | Assessment |
|---|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript | Suitable for static deployment, but maintainability and testability need improvement |
| Backend | Supabase PostgreSQL and Edge Functions | Appropriate for the current scope |
| Authentication | Supabase Auth | Implemented |
| Authorization | Profiles plus RLS and Edge Function role checks | Implemented with some policy/test gaps |
| Storage | Supabase Storage | Public-resource protection needs validation |
| Deployment | Vercel static configuration | Minimal configuration, no security headers |
| Build system | None | No lint, typecheck, unit test, or production build pipeline |

## Findings

### Critical

1. **Storage bucket public access may expose protected resources**
   - Location: `supabase/rls.sql`, storage bucket creation, `supabase/functions/download-resource/index.ts`
   - Root cause: `resources` is created as a public bucket, and public object read policy is granted. The signed URL Edge Function does not prevent direct access when the public bucket URL is known.
   - Impact: Published or draft-resource files may be publicly downloadable even though the UI and download endpoint require sign-in.
   - Recommended solution: Use a private `resources` bucket or remove public resource object access after evaluating existing URLs. Update `download-resource` and migration data as needed.

### High

2. **All resources are loaded before client-side filtering**
   - Location: `assets/js/resources.js`, `assets/js/search.js`
   - Root cause: `loadResources()` fetches every published resource and then filters in browser JavaScript.
   - Impact: Slow initial loads and memory growth as resources increase; no real server-side pagination.
   - Recommended solution: Add paginated database queries, server-side text/relationship filters, stable sorting, and result counts.

3. **Misleading duplicate success actions**
   - Location: `assets/js/main.js`
   - Root cause: Generic download and bookmark handlers show success messages and mutate bookmark UI independently of resource handlers.
   - Impact: Users may see success for failed or cancelled operations.
   - Recommended solution: Remove generic resource action handlers and keep success/error feedback only in verified resource workflows.

4. **Live credential is hardcoded in frontend source**
   - Location: `assets/js/supabase-config.js`
   - Root cause: The production Supabase URL and publishable key are committed to a static config file.
   - Impact: The publishable key is designed for frontend use, but the repository no longer provides environment isolation. Production configuration cannot be separated safely from development.
   - Recommended solution: Use deployment environment injection or a generated static config, and keep service-role credentials exclusively server-side.

5. **No retry/timeout/cancellation policy**
   - Location: all Supabase calls in `assets/js/*.js`
   - Root cause: Browser calls have no centralized API client, timeout, cancellation, or retry policy.
   - Impact: Transient failures can leave blank or stale UI states.
   - Recommended solution: Create a small centralized data client with loading, error, retry, and `AbortController` support.

### Medium

6. **Resource filters do not cover all required database dimensions**
   - Location: `assets/js/resources.js`, `resources.html`
   - Root cause: UI only exposes search, branch, semester, and saved status. Category, unit, academic year, upload date, popularity, sorting, and result count are absent.
   - Impact: The student resource discovery flow is incomplete.

7. **Resource view history is newly implemented but not yet deployed**
   - Location: `supabase/migrations/202612070003_platform_features.sql`, `assets/js/resources.js`, `assets/js/profile.js`
   - Root cause: The migration adds view records and the frontend records authenticated previews, but the live database migration has not been applied.
   - Impact: Recently viewed profile data remains unavailable until deployment.

8. **Admin authorization relies on both frontend and RLS**
   - Location: `assets/js/admin.js`, `assets/js/admin-auth.js`, `supabase/rls.sql`, `supabase/migrations/...`
   - Assessment: Frontend checks are useful for UX, while RLS/Edge Function checks provide server enforcement. Role policies appear broadly consistent, but need live integration tests.
   - Recommended solution: Keep server-side checks and add authorization integration tests.

9. **Audit logging exists partially and is not yet deployed**
   - Location: `supabase/migrations/202612070003_platform_features.sql`, `assets/js/admin.js`, `assets/js/notices.js`
   - Root cause: The migration adds logs/RPC and selected resource/notice actions call it; other administrative changes are not yet logged.
   - Impact: Complete admin activity traceability requires additional call sites and live migration.

10. **Only a static validation script is present**
   - Location: `package.json`, `scripts/test-static.mjs`
   - Root cause: No unit, integration, RLS, or browser tests / CI workflow yet.
   - Impact: Static syntax/references are checked, but auth and database behavior require live manual verification.

11. **PWA support is a minimal app-shell implementation**
   - Location: `manifest.webmanifest`, `sw.js`, `index.html`
   - Impact: The app shell is cacheable, but all routes and offline data are not comprehensively verified.

12. **Nexus AI is a basic provider-backed prototype**
   - Location: `assets/js/ai-assistant.js`, `supabase/functions/nexus-ai/index.ts`
   - Impact: No streaming, chat history, supplied-file summarization, provider rate limiting, or full production verification yet.

13. **Limited accessibility safeguards**
   - Location: generated cards and actions in `assets/js/*.js`
   - Root cause: Some dynamic controls lack consistent labels, focus states, live-region handling, and keyboard behavior.
   - Impact: Accessibility and keyboard navigation are inconsistent.

14. **Deployment security headers are basic; CSP is still absent**
   - Location: `vercel.json`
   - Root cause: No CSP, frame protection, referrer policy, permissions policy, or content sniffing protection.
   - Impact: XSS and framing exposure is higher.

15. **Potential direct public resource URLs**
   - Location: `database/schema.sql`, admin upload code, storage bucket setup
   - Root cause: `file_url` can store public storage URLs from upload flows.
   - Impact: Direct URL access may bypass Edge Function authorization if the bucket is public.

16. **Category matching is not normalized consistently**
   - Location: `assets/js/resources.js`, `assets/js/catalog.js`
   - Root cause: Filter values rely on exact display strings and separate category names (`PYQ`, `Lab Manual`, `Lecture Slides`, `Reference Book`).
   - Impact: Duplicate or mismatch-prone taxonomy is possible.

17. **No database migration test or seed versioning**
   - Location: `database/` and `supabase/migrations/`
   - Root cause: Base schema, RLS, migration, and seed instructions are not run by a migration framework.
   - Impact: Repeated setup and upgrades may drift.

## Working areas

- Supabase client initialization is isolated in small frontend modules.
- Public branches, semesters, subjects, resources, and notices use Supabase data rather than hardcoded production records.
- Download tracking is implemented through an Edge Function for authenticated users.
- Bookmarks persist in Supabase for authenticated users and locally for anonymous users.
- Admin role labels and role-specific navigation are implemented.
- RLS policies are comprehensive for core tables and storage.
- The download Edge Function validates the resource ID, published status, signed URL, and authenticated session.

## Recommended implementation sequence

1. Confirm and correct resource bucket privacy.
2. Remove duplicate/fake resource action handlers.
3. Implement paginated, server-side resource filtering and URL state.
4. Add loading, empty, error, and retry states.
5. Add view tracking and resource reporting.
6. Add audit logs and settings tables.
7. Build the AI provider abstraction after core database and security work.
8. Add tests and a static deployment build pipeline.
