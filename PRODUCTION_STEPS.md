# Production changes for the trial: NOT applied (waiting for the owner's approval)

Nothing below is to be run on production until the owner says so. Nothing in this repository has been applied to the production database. The order is fixed: **backup, staging project, staging Worker, staging migrations, staging verification (STAGING_CHECKLIST.md), owner approval, production.**

## Step 0: production backup (FIRST, before anything else)

1. Supabase dashboard > production project > Database > Backups: take a fresh backup (or note the latest daily backup time and its retention; on the free plan there may be none: then use step 2).
2. Make an own copy: Dashboard > Database > Connect > use `pg_dump` with the connection string (owner runs it; the developer does not need the password): `pg_dump --schema=public --no-owner -Fc -f pna-production-before-trial.dump "<connection string>"`. Store the file on the owner's device, not in this repository.
3. Write down: date and time of the backup, who took it, where it is stored, and that a test restore into the staging project worked (restore the dump into `pna-staging` and count rows of `rehab_patients`).
4. Do not continue to production until this is written in OPEN_ITEMS.md row 17.

## Step 1: create the staging project (about 30 minutes, free plan is enough)

1. Supabase dashboard: a **new project** `pna-staging` (not a branch of production). Own database password, used nowhere else.
2. Apply the whole `supabase/migrations` folder in file order (SQL editor, or `supabase db push` against the staging project reference). Apply by content, not by the version numbers recorded in production.
3. Staging uses **synthetic** accounts only ("Synthetic A"). Never copy production patients.

## Step 2: staging Cloudflare Worker

1. Create a second Worker (name e.g. `pna-staging`) from the branch `trial/rehabverse-integrity`. Build: `npx opennextjs-cloudflare build`; check size `npx wrangler deploy --dry-run --outdir /tmp/wd` (limit 3072 KiB gzip; last measured 2979.69 KiB before this work: re-measure).
2. Set only the staging values: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, plus the AI key if the AI is to be tested. Never reuse production keys. Not the production domain.
3. Smoke test: the site opens, a synthetic patient can sign in.

## Step 3: staging verification

Run through STAGING_CHECKLIST.md and write the results next to each line. Anything marked CANNOT TELL stays CANNOT TELL until someone checks it.

## Step 4: owner approval (stop)

The owner reads the pull request and the staging results and says in writing to proceed. No merge before this.

## Step 5: production, in this order, in a quiet period

### Migrations, in this order (they replace some old database functions: see PULL_REQUEST.md)

1. `supabase/migrations/20261208120000_rehab_ai_gate.sql`: AI gate function and refusal log (no message text).
2. `supabase/migrations/20261208130000_rehab_ai_config.sql`: frozen AI configuration register; recruiting cannot start without one; AI turns store the configuration; replaces `rehab_ai_append_turn` with two extra optional arguments.
3. `supabase/migrations/20261208140000_rehab_study_baseline.sql`: baseline table; allocation refused without eligibility, consent and baseline; `rehab_admin_study_enrol` gets a required `p_baseline` argument (the old 3-argument version is dropped); the running split by group is hidden in the overview while recruiting.
4. `supabase/migrations/20261209120000_rehab_trial_measures.sql`: withdrawal register (AI only / whole study, AI cannot be switched on again), server-measured therapist review time, SUS (patient week 12, therapist once), outside-AI question (weeks 2/6/12), one adherence function, key-holder role and the coded X/Y export; the older research export no longer shows the group of trial participants.
5. `supabase/migrations/20261210120000_rehab_trial_safety_flags.sql`: the primary outcome can be the therapist's time; stop rules and the retention period are part of the frozen study rules, and recruiting is refused until every stop rule has a threshold; the camera and the Roman Urdu AI stay off for participants until a validation record is written (and Roman Urdu readers cannot be enrolled meanwhile); the AI accuracy audit; staff can see a withdrawal; the go-live facts; automatic release of the next day is refused for participants (triggers) and a continue decision needs the safety-read tick; English-only enrolment rule; replaces `rehab_ai_gate`, `rehab_study__check_config`, `rehab_study_config_guard`, `rehab_admin_study_patient` and `rehab_admin_study_monitor`.

Note: file names in `supabase/migrations` do not match the version numbers recorded in production (reported earlier). Apply by content, through the owner-approved route, not by file name.


1. Apply migrations 1 to 5 above, one at a time, checking for errors after each. The app code and the migrations go live together: the new `enrolAction` sends `p_baseline`, the old enrolment form would be refused.
2. Deploy the Worker built from the merged branch.
3. Supply the exact dated model ID (OPEN_ITEMS 1), register configuration v1, record the stop-rule thresholds and the retention period, name the assessor and the key holder, and only then start recruiting.
4. The camera and the Roman Urdu AI stay off: they need a validation record in the Research Room.

## Rollback

See ROLLBACK_STEPS.md and `supabase/rollbacks/` (one down script per migration, proved by `npm run validate:rollbacks-db`). Run them newest first. Roll the app back together with the database.
