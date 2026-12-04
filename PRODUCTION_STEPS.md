# Production changes for the trial: NOT applied (waiting for the owner's approval)

Nothing below is to be run on production until the owner says so. Staging is created first (steps further down).

Nothing in this repository has been applied to the production database. Staging comes first.

## Migrations to apply, in this order (each is additive; none edits or deletes patient data)

1. `supabase/migrations/20261208120000_rehab_ai_gate.sql`: AI gate function and refusal log (no message text).
2. `supabase/migrations/20261208130000_rehab_ai_config.sql`: frozen AI configuration register; recruiting cannot start without one; AI turns store the configuration; replaces `rehab_ai_append_turn` with two extra optional arguments.
3. `supabase/migrations/20261208140000_rehab_study_baseline.sql`: baseline table; allocation refused without eligibility, consent and baseline; `rehab_admin_study_enrol` gets a required `p_baseline` argument (the old 3-argument version is dropped); the running split by group is hidden in the overview while recruiting.
4. `supabase/migrations/20261209120000_rehab_trial_measures.sql`: withdrawal register (AI only / whole study, AI cannot be switched on again), server-measured therapist review time, SUS (patient week 12, therapist once), outside-AI question (weeks 2/6/12), one adherence function, key-holder role and the coded X/Y export; the older research export no longer shows the group of trial participants.
5. `supabase/migrations/20261210120000_rehab_trial_safety_flags.sql`: the primary outcome can be the therapist's time; stop rules and the retention period are part of the frozen study rules, and recruiting is refused until every stop rule has a threshold; the camera and the Roman Urdu AI stay off for participants until a validation record is written (and Roman Urdu readers cannot be enrolled meanwhile); the AI accuracy audit; staff can see a withdrawal; the go-live facts; replaces `rehab_ai_gate`, `rehab_study__check_config`, `rehab_study_config_guard`, `rehab_admin_study_patient` and `rehab_admin_study_monitor`.

Note: file names in `supabase/migrations` do not match the version numbers recorded in production (reported earlier). Apply by content, through the owner-approved route, not by file name.

## Staging first: how to create it (about 30 minutes, free plan is enough)

1. In the Supabase dashboard make a **new project** named for example `pna-staging` (a different project, not a branch of production). Use a database password that is not used anywhere else.
2. In that project open the SQL editor and apply the whole `supabase/migrations` folder, oldest first (or use `supabase db push` against the staging project reference). Apply by content, not by the version numbers recorded in production.
3. Create a second Cloudflare Worker (or a preview deployment) that points to the **staging** Supabase URL and keys: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. Do not reuse production keys. Give the developer only these keys.
4. In staging only, use **synthetic** accounts (names such as "Synthetic A"). Never copy production patients.
5. On staging, check by hand: (a) a synthetic Group B participant cannot reach any AI (public assistant button absent, `/api/physio-nexus-ai` refused); (b) the enrolment form refuses without a baseline; (c) the participant study page, withdrawal and SUS; (d) the key holder page downloads the coded files; (e) the Research Room "Go-live checklist" lists what is still needed.
6. Staging settings to confirm and write down (these are CANNOT TELL from the code): that the project is encrypted at rest and uses TLS (Supabase settings page), the backup retention of the plan, who has dashboard access, and who holds the service-role key. Put the answers in OPEN_ITEMS.md rows 6 and 13.

## Steps after staging

1. Owner approves. Then apply migrations 1 to 5 to production in order, in a quiet period. The app code and the migrations must go live together: the new `enrolAction` sends `p_baseline`, and the old enrolment form would be refused.
2. Supply the exact dated model ID (OPEN_ITEMS 1), register configuration v1 in the Research Room, record the stop-rule thresholds and the retention period, name the assessor and the key holder, and only then start recruiting.
3. Camera and Roman Urdu AI stay off: they need a validation record written in the Research Room.

## Rollback

No data is removed by these migrations. If needed, the new tables can stay unused; the previous app version still works except enrolment (it calls the old 3-argument function), so roll back app and database together.
