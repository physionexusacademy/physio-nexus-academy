# Rollback steps for the five trial migrations

Scripts: `supabase/rollbacks/<migration>.down.sql`, one for each trial migration. They were generated from a before/after schema snapshot (`node scripts/build-rollbacks.mjs`) and proved by `npm run validate:rollbacks-db`: after migrations 1 to 5 and the five down scripts (newest first) the database schema is identical to the one before the trial work (function source and permissions, tables, columns, constraints, indexes, triggers, row security), and up, down, up is stable. This was proved on PGlite (Postgres 17), not yet on a real Supabase project: do it on staging first.

## When to use
Only if staging or production shows a fault that cannot be fixed forward. Rolling back removes the trial features (AI gate, baseline, withdrawal, therapist timer, SUS, audit, safety flags). The old production features come back exactly as before.

## Steps
1. **Stop the study.** If real participants exist, do not roll back without the owner and Dr. Raza: the down scripts drop the trial tables and their records.
2. **Back up** (PRODUCTION_STEPS.md step 0) and **export the trial tables** you want to keep, as CSV from the SQL editor (`rehab_ai_gate_log`, `rehab_ai_config_log`, `rehab_study_baseline`, `rehab_study_withdrawals`, `rehab_staff_time`, `rehab_sus_responses`, `rehab_outside_ai_answers`, `rehab_study_keyholders`, `rehab_feature_validation`, `rehab_ai_accuracy_audits`).
3. **Roll the Worker back** to the previous deployment (Cloudflare dashboard > the Worker > Deployments > the version before) so no code calls functions that are about to disappear. The previous app calls the old 3-argument enrolment function, which the rollback restores.
4. Run the down scripts **newest first**, one at a time in the SQL editor:
   1. `20261210120000_rehab_trial_safety_flags.down.sql`
   2. `20261209120000_rehab_trial_measures.down.sql`
   3. `20261208140000_rehab_study_baseline.down.sql`
   4. `20261208130000_rehab_ai_config.down.sql`
   5. `20261208120000_rehab_ai_gate.down.sql`
5. If a table holds rows, the script stops with "rollback refused". After the export in step 2, run `set rehab.confirm_data_loss = 'yes';` in the same session and run the script again.
6. Check: `select to_regclass('public.rehab_study_baseline')` is null; the old enrolment function `rehab_admin_study_enrol(uuid, jsonb, jsonb)` exists; sign in as a synthetic patient and a clinician.
7. Remove the migration versions from the migration history table only if the owner's route requires it (CANNOT TELL: file names and production version numbers did not match earlier).

## Known limits
* Rows in dropped tables are gone unless exported. Append-only triggers do not stop `drop table`.
* Columns added to old tables (`rehab_ai_conversations.config_version`, `config_hash`, `participant_code`) are dropped with their contents.
* Rollback of one migration without the later ones works only in newest-first order.
