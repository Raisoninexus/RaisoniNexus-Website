# Raisoni Nexus — Modern EdTech Experience v3

This rebuild replaces the previous homepage with a new student-first learning experience and applies a consistent design system to the existing student-facing pages and admin workspace.

## Visual direction
- White and soft-cloud backgrounds with royal-purple, electric-blue, mint and warm-orange accents.
- Manrope / DM Sans typography, editorial hierarchy, spacious layouts and responsive bento resource cards.
- New hero composition with a CSS-built student learning dashboard visual, search, shortcuts and floating UI details.
- Shared navigation, buttons, inputs, cards, page headers, filters, resource cards, profile panels, footer and admin workspace styling.
- Responsive layouts for desktop, tablet and Android/iPhone-sized screens; reduced-motion preferences are respected.

## Homepage structure
1. Learning-focused hero and search.
2. Academic toolkit strip with live resource/branch counters.
3. Four visual resource pathways: notes, PYQs, question bank and lab manuals.
4. Branch discovery using the existing live branch renderer.
5. Latest resources using the existing resource renderer.
6. Three-step learning journey.
7. Campus noticeboard using the existing notices renderer.
8. Student sign-in and resource-library call to action.

## Preserved integrations
- Existing Supabase client/configuration and database schema.
- Existing authentication and session handling.
- Existing protected resource-download flow and bookmarks.
- Existing catalog, search, notice, profile, admin and material-request scripts.
- Existing page URLs, page-specific IDs and data hooks used by the current scripts.

No database migration or backend replacement is included. Run the project tests before deployment and test sign-in, protected downloads, admin actions and responsive navigation in a browser connected to the intended Supabase project.
