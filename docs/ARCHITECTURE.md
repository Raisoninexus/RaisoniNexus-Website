# Raisoni Nexus — Architecture

## Current architecture

Raisoni Nexus is a static, multi-page web application deployed without a framework-specific build. It uses browser JavaScript and Supabase services.

```text
Browser
  -> static HTML/CSS/Vanilla JavaScript
  -> Supabase JS client
       -> Supabase Auth
       -> PostgreSQL with RLS
       -> Supabase Storage
       -> Supabase Edge Functions
```

## Frontend structure

- Public pages are top-level `.html` files.
- Admin pages are under `admin/`.
- Shared CSS is under `assets/css/`.
- Shared browser modules are under `assets/js/`.
- Browser modules communicate through `window.rnSupabaseClient`, `window.rnSupabaseUtils`, custom DOM events, and browser local storage.

## Key modules

| Module | Responsibility |
|---|---|
| `assets/js/supabase-config.js` | Supabase project URL and publishable key |
| `assets/js/supabase.js` | Supabase client initialization and common session/profile helpers |
| `assets/js/resources.js` | Resource loading, filtering, bookmarks, preview, and download actions |
| `assets/js/catalog.js` | Branch, semester, subject, and home statistics |
| `assets/js/search.js` | Global resource search filters |
| `assets/js/auth.js` | Student authentication and password recovery |
| `assets/js/admin-auth.js` | Admin login |
| `assets/js/admin.js` | Admin dashboard, CRUD, upload, users, analytics |
| `assets/js/profile.js` | Student profile |
| `assets/js/theme.js` | Theme persistence |
| `assets/js/animations.js` | Reveal, counter, and scroll effects |

## Supabase data model

Core tables:

- `profiles`
- `branches`
- `semesters`
- `subjects`
- `resources`
- `bookmarks`
- `downloads`
- `notices`
- `material_requests`

Core relationships:

- A profile belongs to a branch and semester.
- A subject belongs to a branch and semester.
- A resource belongs to a branch, semester, subject, and uploader.
- A bookmark belongs to a user and resource.
- A download belongs to a user and resource.

## Authorization model

Roles:

- `student`
- `admin`
- `content_manager`
- `student_support`
- `admin_readonly`

Frontend checks improve navigation and UI behavior but are not authorization boundaries. PostgreSQL RLS and Edge Function role checks are the enforced boundaries.

The migration defines:

- `admin_role()`
- `can_manage_content()`
- `can_support_students()`
- `can_view_admin_data()`
- `get_admin_dashboard_metrics()`

## File access architecture

The intended protected download flow is:

1. Student opens preview/download.
2. Frontend checks for a Supabase session.
3. Frontend invokes `download-resource`.
4. Edge Function validates bearer token and resource status.
5. Edge Function creates a short-lived signed URL.
6. Edge Function records the download.

This flow must be paired with a private resource bucket; otherwise public storage URLs may bypass it.

## Recommended target architecture

The repository does not need an immediate framework migration. Prefer a low-risk incremental structure:

```text
RaisoniNexus/
  docs/
  public/ or static root/
  assets/
    css/
    js/
      api/
      auth/
      resources/
      admin/
  database/
  supabase/
    functions/
    migrations/
  tests/
  scripts/
  .github/workflows/
```

For substantial growth, introduce TypeScript or a lightweight module bundler while preserving existing routes and static deployment compatibility.
