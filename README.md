# Raisoni Nexus 2.0

Learn. Connect. Grow. — the student ecosystem for G.H. Raisoni College: a Study Hub (notes, PYQs, question banks, assignments, lab manuals, syllabus), a personal dashboard, events, opportunities, project showcase, community discussions, and a full admin workspace.

**Stack (unchanged):** static multi-page HTML + vanilla JS + Supabase (Auth, Postgres with RLS, Storage, Edge Functions), hosted on Vercel. No framework, no bundler, no runtime dependencies. The only third-party script is `supabase-js` from jsDelivr.

## Layout
| Path | What |
|---|---|
| `src/pages/**` | Page sources (front matter + content). `src/partials/` = head, header, footer, layouts |
| `scripts/build-pages.mjs` | Compiles `src/` into the root `*.html` and `admin/*.html` (generated files are committed) |
| `assets/css/nexus*.css` | Design system, page, feature and admin styles |
| `assets/js/nx.js`, `nx-resources.js`, `nx-charts.js` | Core helpers/Supabase client, Study Hub data layer, SVG charts |
| `assets/js/admin*.js` | Admin modules (`admin.js` = original management logic, `admin-kit.js` shared helpers) |
| `supabase/migrations/` | SQL migrations. Nexus 2.0 adds `202612200001_nexus_2_features.sql` (additive, idempotent) |
| `supabase/functions/` | Edge Functions (`download-resource`, `admin-users`, `nexus-ai`) |
| `tests/` | Offline browser tests (Playwright + fake Supabase) |
| `legacy/` | Archived pre-2.0 CSS/JS, kept for reference, not deployed (`.vercelignore`) |
| `docs/` | Status, architecture, admin guide, deployment, test report, migration notes |

## Develop
```bash
node scripts/build-pages.mjs     # after editing src/
node scripts/test-static.mjs     # syntax + link check
npm test                         # static check + all browser suites (needs Playwright + Chromium)
python3 -m http.server 8080      # any static server works
```
Edit `src/`, never the generated root HTML.

See `docs/DEPLOYMENT_GUIDE.md` to ship, `docs/NEXUS2_STATUS.md` for what is done and what is not.
