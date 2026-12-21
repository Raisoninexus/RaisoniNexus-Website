# Deployment guide (Vercel + Supabase)

## 1. Database (Supabase)
1. Back up: Dashboard → Database → Backups (or `pg_dump`).
2. Apply migrations in order; the new one is `supabase/migrations/202612200001_nexus_2_features.sql` (SQL editor or `supabase db push`). It only adds columns, tables, functions and policies (`IF NOT EXISTS` / idempotent) and never deletes rows. It requires the earlier migrations (`admin_role()`, `can_manage_content()`, `can_support_students()`, `record_admin_audit()`, `platform_settings`, `admin_audit_logs`, `resource_views`).
3. What it adds: `profiles.is_active`, `admin_set_student_active`, `events`, `event_registrations`, `opportunities`, `projects`, `project_likes`, `discussions`, `discussion_replies`, `study_tasks`, `daily_goals`, `focus_sessions`, count RPCs, `get_admin_analytics`, public-read policy for two `platform_settings` keys.
4. Verify: sign in as a student; open `events.html` and `dashboard.html` (no "setup" banner); sign in as admin; open Admin → Analytics.

## 2. Edge Functions
```bash
supabase functions deploy download-resource
supabase functions deploy admin-users      # unchanged, deploy if not yet deployed
supabase secrets set SITE_URL=https://your-domain
```
`SUPABASE_SERVICE_ROLE_KEY` is injected by Supabase; never put it in client code or Vercel public variables.

## 3. Vercel
- Framework preset: **Other**. Build command: *(empty)* (or `node scripts/generate-config.mjs` if you set `SUPABASE_URL`/`SUPABASE_ANON_KEY` env vars). Output directory: `.`
- `.vercelignore` excludes `src`, `tests`, `legacy`, `docs`, `scripts`.
- `vercel.json` provides extensionless routes, security headers and a CSP (allows jsDelivr, Google Fonts, `*.supabase.co`). If you add a third-party script/host, extend the CSP.
- Update `sitemap.xml`/`robots.txt` host if your domain differs from `raisoninexus-website.vercel.app`.
- Supabase Auth → URL configuration: add your production URL and `/login.html`, `/register.html`, `/forgot-password.html` to redirect URLs.

## 4. After deploy checklist
Anonymous download redirects to login · student can preview/download · admin login lands on `/admin/dashboard.html` · deactivated student cannot sign in or download · content_manager cannot open Students/Audit log.

## Rollback
Redeploy the previous Vercel build. The migration is additive; leaving it applied is harmless to the old site.
