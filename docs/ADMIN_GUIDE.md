# Admin guide

Sign in at `/admin` (admin accounts only; students are rejected).

| Role | Pages |
|---|---|
| admin | everything, including Students, Settings, Audit log |
| content_manager | Dashboard, Analytics, Resources, Upload, taxonomy, Announcements, Events, Opportunities, Moderation |
| student_support | Dashboard, Students, Reports, Moderation |
| admin_readonly | all content/analytics/students/settings/audit pages, view only |

Highlights: **Students** – search, filter, export CSV, edit profile, deactivate/reactivate (blocks sign-in and downloads; nothing is deleted). **Events/Opportunities** – create, edit, publish/unpublish, delete, export registrants. **Moderation** – approve/reject projects, hide/restore discussions and replies. **Analytics** – range 7/30/90/365 days, CSV export. **Audit log** – every sensitive action, filterable, exportable. **Settings → Resource categories** – controls upload form and Study Hub types.

Permissions are enforced in the database (RLS and RPC role checks); the UI only hides what you cannot use.
