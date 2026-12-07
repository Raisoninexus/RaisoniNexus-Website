# Raisoni Nexus — Bug Report

## Confirmed defects and risks

| ID | Severity | Location | Root cause | Recommended fix |
|---|---|---|---|---|
| BUG-001 | Critical | `supabase/rls.sql`, storage upload code | Public `resources` bucket may expose stored files directly | Make resource bucket private and migrate direct public URLs |
| BUG-002 | High | `assets/js/main.js` | Generic bookmark/download listeners duplicate resource-specific logic | Remove generic resource mutation handlers |
| BUG-003 | High | `assets/js/resources.js` | Resource filtering has no pagination and loads the complete list | Move filtering/pagination to database queries |
| BUG-004 | High | `assets/js/resources.js` | Clear filters does not consistently clear every URL/state filter | Centralize filter state and clear all supported values |
| BUG-005 | High | `assets/js/resources.js`, `assets/js/search.js` | Branch and semester filters use display values in search but IDs in resource pages | Standardize filter values on database IDs |
| BUG-006 | Medium | `assets/js/resources.js` | No timeout, retry, cancellation, or stale-request protection | Add centralized API wrapper |
| BUG-007 | Medium | `assets/js/resources.js` | Loading state is not represented consistently | Add skeleton, loading, error, empty, and retry states |
| BUG-008 | Medium | `assets/js/main.js`, `assets/js/resources.js` | Duplicate bookmark toast/UI update can claim success before database completion | Route all success handling through one resource handler |
| BUG-009 | Medium | `assets/js/resources.js` | Resource type is accepted only through URL parameters and is not visible on the main resources page | Add real category filter and active chips |
| BUG-010 | Medium | `assets/js/resources.js` | No academic-year, unit, date, popularity, or sorting filter | Add schema-backed controls and server-side query logic |
| BUG-011 | Medium | `assets/js/resources.js` | No result count or pagination | Add count query and bounded pagination |
| BUG-012 | Medium | `assets/js/catalog.js` | Catalog fetches have only basic `try/catch` and no retry | Add shared API error handling |
| BUG-013 | Medium | `assets/js/animations.js` | Dynamic reveal code can force content visible and is not fully isolated by reduced-motion settings | Respect reduced-motion and reveal state consistently |
| BUG-014 | Medium | `vercel.json` | No security headers | Add CSP, `X-Content-Type-Options`, frame protection, and referrer policy |
| BUG-015 | Medium | admin pages and `assets/js/admin.js` | Read-only role UI is only partly disabled | Disable mutation controls and rely on RLS/Edge checks |
| BUG-016 | Medium | `assets/js/admin.js` | Large monolithic module mixes authorization, DOM, CRUD, upload, and analytics | Split modules and add focused tests |
| BUG-017 | Low | `assets/js/theme.js` | Theme defaults to light regardless of operating-system preference | Add `prefers-color-scheme` initial fallback |
| BUG-018 | Low | repository-wide | No CSP nonce/hash strategy for inline scripts and styles | Inventory inline code and introduce CSP-safe organization |

## Observed missing behavior

- No Nexus AI chat implementation or provider setup.
- No PWA manifest/service worker.
- No personal notes, study plan, exam countdown, or progress tracking.
- No resource view history or view table.
- No report-incorrect-resource workflow.
- No admin audit log table or mutation records.
- No platform settings table or maintenance mode implementation.
- No automated test suite.
