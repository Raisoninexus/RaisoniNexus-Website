# Raisoni Nexus — Test Report

## Tests performed

| Check | Result | Notes |
|---|---|---|
| JavaScript syntax: `node --check assets/js/*.js` | Passed | All existing frontend JavaScript files parsed successfully |
| Static server: `/` | Passed | HTTP 200 |
| Static server: `/resources.html` | Passed | HTTP 200 |
| Static server: `/admin/dashboard.html` | Passed | HTTP 200 |
| Git working-tree diff review | Passed | Reviewed implementation changes and generated artifacts |
| Focused Node unit tests | Passed | Three tests cover combined resource filters, subject-slug/bookmark filtering, and allowed admin roles |
| Static validation: `node scripts/test-static.mjs` | Passed | Validated 18 JavaScript files and 33 HTML files |
| Homepage local smoke test | Passed | HTTP 200 |
| Resources page local smoke test | Passed | HTTP 200 |
| Admin dashboard local smoke test | Passed | HTTP 200 |
| PWA manifest local smoke test | Passed | HTTP 200 |
| Service worker local smoke test | Passed | HTTP 200 |
| Live resources page pagination | Passed | Loaded 12 of 260 published resources |
| Category filtering | Passed | PYQ filter returned only PYQ cards (145 results) |
| Load-more pagination | Passed | Increased displayed rows from 12 to 24 without duplicate resource IDs |
| Search | Passed | “Digital Logic Design” returned 18 server-matched resources |
| Combined filters | Passed | Branch + semester + category returned 15 matching resources |
| Popularity sorting | Passed | Displayed download counts in descending order |
| Responsive overflow check | Passed | No horizontal overflow at 375px, 768px, or 1280px |
| Clear-all filters | Passed | Query parameters cleared and listing reset |
| Category page pagination | Passed | Notes: 12 of 71, PYQs: 12 of 145; load-more grew to 24 with no duplicate IDs |
| Subject resource filtering | Passed | Engineering Physics subject showed exactly 11 resources for its subject ID |
| Global search | Passed | Search returned 18 matches; pagination displayed all 18 with no duplicates |
| Profile resource collections | Static validation passed | UI and authenticated RLS queries added; requires a signed-in test user and new migration for runtime verification |
| Academic-year filter | Passed | Selected 2025-26 and returned 21 matches |
| Upload date range | Passed | URL-restored 2026-12-06 range returned 12 of 29 matching resources |
| Invalid upload date range | Passed | Start date after end date showed validation feedback without a request |
| Unit filter before migration | Passed | Disabled selector shown; Supabase confirmed missing `resources.unit` column (`42703`) |
| Filter clear-all after new filters | Passed | Year/date fields and URL parameters cleared; listing reset to 12 of 260 |
| Responsive filter layout | Passed | No horizontal overflow at 375px, 768px, or 1280px |
| Resource reporting workflow | Partial | Student submission and role-limited admin review are implemented; authenticated submission and status updates still need authorized test accounts |
| Production migration `202612070003` | Passed | Applied with approval; verified six created tables have RLS enabled, two report policies exist, and the audit RPC is present |
| Production migration `202612070004` | Passed | Applied with approval; verified `resources.unit` and its index exist |
| Production resources page after migration | Passed | Unit selector is enabled; 12 of 260 resources load and report actions render |
| Production storage migration `202612070002` | Passed | Applied with approval; removed broad authenticated object reads, preserved public-asset reads, and retained admin-only resource object reads; `resources` remains private |
| Production AI conversation access | Passed read-only | Both tables have RLS enabled and policies restrict all access to the owning authenticated user; grants alone do not bypass RLS |
| Production storage policy inventory | Passed | Verified the broad authenticated SELECT policy is gone, public-asset and admin-resource policies remain, and the `resources` bucket is private |
| Nexus AI chat history UI | Passed | Widget opens, new-chat reset works, and controls render; panel fits 320px, 375px, 768px, and 1280px viewports. Authenticated history flows still need verification |
| Production Edge Function inventory | Partial | `admin-users`, `download-resource`, `smooth-api`, `welcome-email`, and `nexus-ai` are deployed. Unauthenticated `nexus-ai` invocation returns the expected 401 and the production-site CORS preflight passes; authenticated journeys still need verification |
| Production admin-user function update | Passed | Successful admin invitations and student-account removals now write audit events; unauthenticated invocation returns the expected 401; authenticated mutation tests still require authorized accounts |
| Deployed resource-download function source | Passed read-only | Verified authentication and service-role creation of 5-minute signed URLs; no function was modified |

## Not yet executable in this workspace

- Live Supabase RLS integration tests require project credentials and database access.
- Admin role journeys require live Supabase users.
- Edge Function tests require deployed Deno functions and environment variables.
- The production `nexus-ai` function is deployed, but provider-response tests need an administrator to configure an AI provider secret and an authorized test account.
- The latest admin frontend audit-event changes are local and require the website deployment; the `admin-users` function audit changes are live.
- Storage-enforced resource upload limits are staged in migration `202612070005` and have not been applied to production.
- Automated Playwright tests are not wired into the project; browser journeys were manually verified using the integrated browser.
- Production Vercel deployment verification requires deployment credentials.

## Known validation gaps

- Authenticated student downloads and admin resource-object reads still need end-to-end verification after the storage policy change.
- Authenticated report submission and admin status updates still need end-to-end verification with authorized test accounts.
- The Supabase dashboard showed no tracked migration history after the SQL Editor runs; reconcile migration tracking before CLI deployments.
- No public URL values were found among the 260 inspected production `file_url` entries.
- Automated unit and integration tests do not exist in the repository.
