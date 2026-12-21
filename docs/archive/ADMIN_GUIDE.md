# Raisoni Nexus — Admin Guide

## Admin roles

- `admin`: full administrative access.
- `content_manager`: content and resource management.
- `student_support`: student support and material-request management.
- `admin_readonly`: read-only access to permitted dashboard sections.

## Resource reports

- The resource-report inbox is available to `admin` and `student_support` roles.
- Filter by open, reviewing, resolved, dismissed, or all reports; update a report status after review.
- Students can submit a report from a resource card after signing in; report reasons must be 3–2000 characters.
- Migration `202612070003_platform_features.sql` was applied to the connected production project on 2026-12-07. Report access is enforced by database RLS.

## Access rules

Admin navigation is role-aware, but database RLS and Edge Functions enforce authorization. Do not rely on hidden buttons or disabled frontend controls as security boundaries.

## Audit logging

- Successful content uploads, taxonomy changes/imports, resource publication/deletion, notice changes, and report-status changes write audit events from the admin UI.
- The production `admin-users` function also records successful admin invitations and student-account removals.
- Deploy the latest website files before relying on the UI events. Verify audit records with an authorized admin; authenticated mutation flows have not yet been end-to-end tested.

## Resource operations

- Upload PDF, Word, PowerPoint, or ZIP resources up to 20 MiB through the admin upload page. Production Storage enforcement is pending migration `202612070005`; until then, the current 20 MiB/type checks are client-side.
- Assign branch, semester, subject, category, academic year, and status.
- Review and publish draft resources.
- Edit or archive resources with existing file records preserved.
- Use private resource storage and signed download URLs.

## Storage migration

The production `resources` bucket was already private, and all 260 inspected `file_url` values were object paths. Migration `202612070002` was applied on 2026-12-07: it removed the broad signed-in-user SELECT policy, preserved reads for public asset buckets, and limits resource-object reads to content admins. Students must access resources through the signed-URL download function.

## Nexus AI conversations

- The AI function is deployed, but an administrator must configure a provider secret before it can generate responses. Add secrets through Supabase Function Secrets; never send them in chat or expose them in frontend code.
- Signed-in students' conversations and messages are stored under their account; RLS limits access and deletion to the conversation owner.
- Do not request provider credentials from students or place them in frontend configuration.
