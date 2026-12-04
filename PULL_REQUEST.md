# RehabVerse two-arm trial platform (staging first, nothing applied to production)

**Do not merge. Do not deploy.** Base `cloudflare-deploy`, head `trial/rehabverse-integrity`. Waiting for the owner's review and for staging results (STAGING_CHECKLIST.md).

Trial: adults with chronic non-specific low back pain; Group A = study AI on, Group B = AI off; everything else identical. Outcomes: (1) primary: therapist minutes per patient per week (server clock); (2) SUS (patient week 12, therapist at the end); (3) RMDQ-24 at baseline/2/6/12 weeks (secondary, server-scored); (4) adherence from one server function. Also safety/adverse events, AI accuracy audit (Group A), outside-AI question (weeks 2/6/12), 0–10 expectation at baseline. No NPRS/PSFS/GROC/NASA-TLX/CSQ-8 added. Clinical content is left as `[CLINICAL CONTENT: Dr. Raza to supply]` placeholders.

## Decisions built in (owner's latest answers)
* **Auto-release of the next day: OFF** for participants, both groups. Frozen in the study rules (`auto_release: false`) and enforced by database triggers. The physiotherapist opens every day.
* **Roman Urdu enrolment:** until a Roman Urdu AI validation record exists only English readers are enrolled (flag `enrolment_language = english_only_until_roman_urdu_validated`). Recorded in OPEN_ITEMS.md as *still under consideration*.
* **Interim safety rule** for pain and neurological stop rules: the physiotherapist must tick that they read the pain scores, symptom note and safety flags before any continue decision (screen + database). No thresholds invented.

## What changed (by layer)
**Database (5 new migrations, none applied anywhere):** `20261208120000_rehab_ai_gate`, `…130000_rehab_ai_config`, `…140000_rehab_study_baseline`, `20261209120000_rehab_trial_measures`, `20261210120000_rehab_trial_safety_flags`. New tables: AI gate log, AI config register, baseline, withdrawals, staff time, SUS, outside-AI answers, key holders, feature validations, AI accuracy audits. Rollback script for each in `supabase/rollbacks/` (ROLLBACK_STEPS.md).
**App:** participant study page (consent, withdrawal, SUS, outside-AI question, RMDQ), clinician screens (withdrawal buttons, server review clock, AI accuracy audit, readiness panel, study setup with stop rules/retention), key holder page and coded X/Y export, role panel, study-only programme structure.
**Docs:** AI_BOUNDARY, AUDIT_REPORT, OPEN_ITEMS, PRODUCTION_STEPS (backup first), ROLLBACK_STEPS, STAGING_CHECKLIST, UI_DIFFERENCES, DATA_DICTIONARY, TRIAL_CONFIG.
**Tests (all passing locally):** ai-gate 125, ai-gate-db 53, ai-config 48/39, baseline 27, trial-measures 121, trial-safety 87, roles 464 (97 endpoints × 6 roles), trial-app 47, steps789 75, rollbacks 21, plus the old research-room/phase2/phase3/rehabverse suites; `tsc` and `next build` clean.

## ⚠ Parts that can touch OLD production features (review these first)
1. **Patched existing database functions** (replaced with `create or replace` / drop+create; bodies were produced by a script from the earlier definitions and then edited): `rehab_ai_append_turn` (9→11 args), `rehab_admin_study_enrol` (old 3-arg version **dropped**, new 4-arg needs `p_baseline`), `rehab_admin_study_overview`, `rehab_admin_engagement`, `rehab_log_engagement`, `rehab_outcome_save`, `rehab_admin_research_export` (trial participants' group hidden), `rehab_study__check_config`, `rehab_study_config_guard`, `rehab_ai_gate`, `rehab_admin_study_patient`, `rehab_admin_study_monitor`.
2. **New triggers on existing tables:** `rehab_patients` (withdrawn → AI cannot be switched on), `rehab_study_allocations` (baseline needed, language rule, no auto-release), `rehab_programmes` (no auto-release for participants), `rehab_reviews` (safety-read tick for participants), `rehab_outcome_responses` (no delete), `rehab_studies` (config guard). New columns on `rehab_ai_conversations`.
3. **Old tests changed** (because behaviour intentionally changed): `validate-research-room.ts`, `validate-research-room-db.mjs`, `validate-research-phase2-db.mjs`, `validate-research-phase3-db.mjs` (configs now need stop rules, primary outcome, new flags; history review uses the server clock; camera `validated`), `validate-ai-gate-db.mjs` (camera refused until validated), `validate-rehabverse-ai/checkin/claude/coach.ts` and `validate-formcheck-wiring.ts` (calls go through the gate).
4. **Removed/hidden public AI button:** `PhysioNexusAILauncher` replaced in `layout.tsx` by `StudyAwareAiLauncher`; the public assistant is hidden for, and `/api/physio-nexus-ai` refuses, accounts enrolled in a study. Anonymous visitors and non-participants are unchanged (CANNOT TELL until checked on staging).
5. **Changed shared app files:** `ai-actions.ts`, `formcheck-actions.ts`, `physio-nexus-ai/route.ts`, `selftest/route.ts`, `ai-access.ts`, `ai/model.ts`, `ai/notices.ts` (every AI call now passes the gate and logs refusals); `ProgrammeBuilder.tsx`, `templates.ts` (generic templates hidden and auto-release disabled for participants); `HistoryReview.tsx` (review time from the server clock; AI counts line removed); `SessionReview.tsx`; `PatientDashboard.tsx`; `me/page.tsx`, `me/day/[id]/page.tsx`.
6. **Worker size:** last measured 2979.69 KiB of 3072 KiB before this branch's final changes: re-measure.

## Not verified (see the end of the review report)
Real Supabase behaviour (tests ran on PGlite), encryption/backups/key access (CANNOT TELL), real browser timing of the 30 s heartbeat, the model ID, Roman Urdu wording, stop-rule thresholds.

## Old production functions changed by this branch

See `PATCHED_FUNCTIONS.md` (generated by `scripts/build-patched-diff.mjs`): a line-by-line diff of the 12 existing functions that the trial migrations change.
