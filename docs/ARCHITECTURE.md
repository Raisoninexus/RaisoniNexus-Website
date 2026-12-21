# Architecture

Static pages built from `src/` by `scripts/build-pages.mjs` (front matter: `title, description, active, css, js, layout, body, noindex`; layouts `site`, `bare`, `admin`, `admin-bare`). Each page loads `nexus.css` (+ page CSS), `theme-init.js` (blocking, avoids theme flash), then deferred: supabase-js, `supabase-config.js`, `nx.js`, and page modules.

- `NX` (nx.js): escaping, toasts/dialogs, loading/empty/error states, Supabase client, session/profile, header hydration.
- `NX.res` (nx-resources.js): taxonomy, resource queries, bookmarks, signed download/preview through the Edge Function.
- Admin: `admin.js` (original management logic, page-agnostic loaders), `admin-kit.js` (access-ready promise, audit helper), per-page modules, `nx-charts.js` (SVG line/bar/donut).
- Data access is always through Supabase with RLS; no service keys in the browser. Author names on community content are stamped server-side by trigger.
- Design tokens: purple #7047EB, blue #2878F0, orange #FF8B42, mint #16BFA4, coral #FF5E91, background #F7F8FC, text #17152D; dark theme via `:root[data-theme=dark]`.
