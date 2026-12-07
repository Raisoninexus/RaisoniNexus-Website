# Raisoni Nexus — Deployment Guide

## Static frontend

1. Configure `assets/js/supabase-config.js` or your deployment configuration with the Supabase project URL and publishable key.
2. Deploy the repository root to Vercel or another static host.
3. Preserve `vercel.json` clean URL and security-header configuration.
4. Verify `/login.html`, `/resources.html`, `/search.html`, and `/admin/dashboard.html`.

## Supabase database

1. Apply `database/schema.sql`.
2. Apply `database/seed.sql` only when sample or baseline records are appropriate.
3. Apply `supabase/rls.sql`.
4. Apply `supabase/migrations/202610270001_admin_access_roles.sql`.
5. `202612070002_protect_resource_storage.sql` was applied to the connected production project on 2026-12-07 after approval and policy review.
6. `202612070003_platform_features.sql` and `202612070004_resource_unit_filter.sql` were applied to the connected production project on 2026-12-07 and verified.

## Connected project status — 2026-12-07

- Migrations `202612070002`, `202612070003`, and `202612070004` were applied in the Supabase SQL Editor after approval.
- Migration `202612070005_resource_upload_limits.sql` is prepared locally but not applied. Deploy the updated admin frontend first, then apply the bucket's 20 MiB and MIME-type limits; the migration tracking discrepancy must be reconciled before using `supabase db push`.
- Verified the six platform tables have RLS enabled, the report policies and audit RPC exist, and `resources.unit` plus its index are present.
- The `resources` bucket was already private and all 260 existing `file_url` values were object paths. Read-only policy inspection found an existing SELECT policy that permitted any signed-in user to read objects from all four buckets. Migration `202612070002` removed that policy, preserved public-asset reads, and limited resource-object reads to content admins; read-only verification confirmed the resulting policies and bucket flags.
- The Supabase project overview showed no tracked migration history. Reconcile migration history before using `supabase db push`; do not assume the manual SQL Editor runs were recorded by the CLI.

## Edge Functions

Deploy:

- `supabase/functions/download-resource`
- `supabase/functions/admin-users`
- `supabase/functions/nexus-ai`

As of 2026-12-07, production has `admin-users`, `download-resource`, `smooth-api`, `welcome-email`, and `nexus-ai`. The `admin-users` function was redeployed with audit events for successful admin invitations and student-account removals. The deployed `nexus-ai` endpoint passed an unauthenticated smoke test by returning the expected 401 response, and its CORS preflight returned 200 for the production site origin. No AI provider key is configured yet, so add one through Supabase Function Secrets before testing AI replies. The deployed `download-resource` source was verified to validate the user and create 5-minute signed URLs with the service role.

Configure server-side environment variables:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SITE_URL`
- `GEMINI_API_KEY` or `HUGGINGFACE_API_TOKEN` (at least one to enable AI responses)
- `HUGGINGFACE_MODEL` (optional; defaults to `Qwen/Qwen2.5-7B-Instruct`)

Never place `SUPABASE_SERVICE_ROLE_KEY` in frontend code.
The Nexus AI function uses the authenticated user's token and anon key; do not send provider API keys to the browser. The AI conversation tables and RLS policies are part of migration `202612070003`.

## Storage

- `resources`: private
- `thumbnails`: public if needed
- `avatars`: public or restricted according to product policy
- `notices`: public if needed

Resource downloads should use the `download-resource` Edge Function and short-lived signed URLs.
