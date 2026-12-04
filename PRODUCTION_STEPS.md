# Production changes for the trial: NOT applied (waiting for the owner's approval)

Nothing in this repository has been applied to the production database. Staging comes first.

## Migrations to apply, in this order (each is additive; none edits or deletes patient data)

1. `supabase/migrations/20261208120000_rehab_ai_gate.sql`: AI gate function and refusal log (no message text).
2. `supabase/migrations/20261208130000_rehab_ai_config.sql`: frozen AI configuration register; recruiting cannot start without one; AI turns store the configuration; replaces `rehab_ai_append_turn` with two extra optional arguments.
3. `supabase/migrations/20261208140000_rehab_study_baseline.sql`: baseline table; allocation refused without eligibility, consent and baseline; `rehab_admin_study_enrol` gets a required `p_baseline` argument (the old 3-argument version is dropped); the running split by group is hidden in the overview while recruiting.
4. `supabase/migrations/20261209120000_rehab_trial_measures.sql`: withdrawal register (AI only / whole study, AI cannot be switched on again), server-measured therapist review time, SUS (patient week 12, therapist once), outside-AI question (weeks 2/6/12), one adherence function, key-holder role and the coded X/Y export; the older research export no longer shows the group of trial participants.

Note: file names in `supabase/migrations` do not match the version numbers recorded in production (reported earlier). Apply by content, through the owner-approved route, not by file name.

## Steps

1. Create the staging project (own URL, own keys). Apply the whole migration folder there first.
2. On staging: run the validators' scenarios by hand once (enrol a synthetic participant; check Group B cannot reach any AI).
3. Owner approves. Then apply 1 to 3 to production in order, in a quiet period. The app code and these migrations must go live together: the new `enrolAction` sends `p_baseline`, and the old enrolment form would be refused.
4. Supply the model ID (OPEN_ITEMS 1), register configuration v1 in the Research Room, and only then start recruiting.

## Rollback

No data is removed by these migrations. If needed, the new tables can stay unused; the previous app version still works except enrolment (it calls the old 3-argument function), so roll back app and database together.
