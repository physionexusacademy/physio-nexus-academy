# Results on the real staging project (pna-staging)

Project: `pna-staging` (Supabase, free plan, region ap-southeast-1), created 2026-12-04, separate from production. Synthetic data only. Production was not touched.

## Done (real Supabase, not PGlite)
| Check | Result |
|---|---|
| Base objects (`profiles`, `is_admin`) then all 26 migration files in `createDb` order (including the 5 trial migrations) | PASS: applied with no error |
| Schema parity with the local test database: 185 functions and 58 tables, function bodies, function permissions, table permissions, columns, constraints, indexes, triggers, row security | PASS: identical (only difference: a `profiles` policy that exists on the real project but is not in the local stub) |
| Security advisor (staging) | No trial function is callable by `anon`. Only `is_admin` and `site_access_mode` (old, not trial) are. 11 functions have a mutable search_path: 9 are old; 2 are trial helpers `rehab_study__sus_score`, `rehab_study__sus_answers` (pure, immutable, no table access, not executable by API roles). Not fixed, low risk, noted for the reviewer |
| Rollback rehearsal on real staging: the five down scripts newest first, then the five migrations again | PASS: after the rollback the schema is identical to the pre-trial schema (old 3-argument `rehab_admin_study_enrol` is back); after re-applying it is identical to the first apply. Staging was empty (no rows), so the data guard was not exercised on the real project |
| Real-role smoke test (rolled back): anon refused on the AI gate and the study overview; a signed-in stranger refused on study overview, key-holder export, SUS and the therapist timer; `rehab_staff_time` and `rehab_study_baseline` unreadable by API roles; the 5 key triggers exist | PASS |

## NOT done yet (still CANNOT TELL)
* STAGING_CHECKLIST.md sections B (Group A/B screenshots), C (AI gate with the real app), D (role testing with real JWTs on every endpoint), F (therapist timer in a real browser), G (rules through the app): need the app running against staging. Needs the staging Worker (Cloudflare access) or a local run with the staging service key; neither is available to the developer.
* E (encryption at rest, backup retention, who holds keys): only the owner can read these in the Supabase settings.
* The rollback data guard (a table with rows refusing the rollback) was proved on the local database only, not on the real project.
* The app (Next.js) was not run against staging: the sandbox network blocks the staging Supabase host and the owner has not allowed it.
* Production backup (PRODUCTION_STEPS step 0): not done.
