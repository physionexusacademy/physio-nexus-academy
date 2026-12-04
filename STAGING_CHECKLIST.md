# What to verify on staging (synthetic participants only, never real patients)

Mark each line PASS / FAIL / CANNOT TELL with date and who checked. Status as of 2026-12-04: the DATABASE side has been run on the real Supabase staging project `pna-staging` (migrations, schema parity, role smoke test, rollback rehearsal: see STAGING_RESULTS.md). The APP side (sections B, C, D, F, G below) has not been run against staging yet. The automated test suites themselves run on a local Postgres 17 copy (PGlite), which is similar to, but not the same as, Supabase.

## A. Setup
- [ ] Staging project and staging Worker exist, keys are not the production keys (PRODUCTION_STEPS.md steps 1–2).
- [ ] All migrations applied without error; `select count(*) from rehab_ai_config_log` works.
- [ ] Registered: AI configuration v1 (with the real dated model ID once supplied); stop rules with a test threshold (staging only); retention set; keyholder, assessor, two clinicians (therapists) named.
- [ ] Go-live checklist in the Research Room shows `auto_release_off` and `english_only_rule` as ticked.

## B. Group A vs Group B: screenshots side by side
Create 3 synthetic participants per arm (use the allocation list so both arms occur). Take the same screenshots for one Group A and one Group B participant, phone width and desktop width, and put them next to each other:
- [ ] Participant: home/dashboard, study page, daily programme day, feedback form, check-in, SUS page, outside-AI question. Only the AI features may differ (Group B has no AI button, no AI check-in chat). Compare against UI_DIFFERENCES.md; list any difference not in that file as a FAIL.
- [ ] Clinician: patient record, session review (with the safety-read tick), history review, programme builder. Same layout for both arms; no AI counts shown; no "Polish with AI" button for Group B (and not for Group A beyond what UI_DIFFERENCES.md states).
- [ ] The word "AI" or "Group" does not leak into the Group B participant's screens beyond the consent text.

## C. AI gate
- [ ] Group B participant: every AI entry (intake, coach, check-in, camera, public assistant, clinician polish) is refused, and a row is written in the gate log with no message text.
- [ ] Group A participant: AI works with the registered model; each turn stores config version and hash.
- [ ] With the model ID placeholder in place, every study AI feature is off (fails closed).
- [ ] Kill switch / provider failure: the participant sees the scripted fallback; the failure is logged.
- [ ] Camera and Roman Urdu AI stay off until a validation record is written, then switch on for Group A only.
- [ ] Public AI button is absent on the study pages and `/api/physio-nexus-ai` refuses a participant.
- [ ] A participant cannot change their own group from the browser console (call the RPC directly).

## D. Role testing (log in as each, try each page and each action)
- [ ] Patient, clinician, admin, blinded assessor, key holder, developer/service. Each can reach only their own endpoints; refused attempts are 401/403, not data.
- [ ] Assessor never sees group, scores or AI counts. Key holder sees coded export only. Developer account sees no outcomes.
- [ ] Re-run `npm run validate:roles-db` and compare with what the real project allows (execute the same calls over the REST API with real JWTs for 2–3 roles).

## E. Encryption and data protection (CANNOT TELL until checked)
- [ ] Supabase project: encryption at rest and TLS enforced (settings page screenshot).
- [ ] Backup retention of the plan; point-in-time recovery yes/no.
- [ ] Who has dashboard access; who holds the service-role key; whether the developer can read outcome tables directly (OPEN_ITEMS rows 13, 17).
- [ ] Exported CSV contains codes X/Y only, no names, phone, email.

## F. Therapist time (server timer)
- [ ] Open a daily review and leave the tab visible and active: minutes rise in steps matching the 30-second heartbeat.
- [ ] Switch tab / leave idle more than 60 s: heartbeat stops; a gap longer than 90 s is not counted.
- [ ] Leave one item open for hours: counted at most 60 minutes.
- [ ] Change the computer clock by ten minutes: the stored time does not change (server clock).
- [ ] The same timer runs for Group A and Group B reviews (history review included); no AI-related task adds time to one group only (AI accuracy audit is untimed).
- [ ] Close the browser abruptly: the item is closed by the next ping/close or capped, not left open.

## G. Rules in the trial
- [ ] Auto-release is off: in the programme builder the option is disabled for a participant; trying to set it through the API is refused.
- [ ] Continue decision without the safety-read tick is refused by the database as well as the screen.
- [ ] Roman Urdu reader cannot be enrolled before a validation record; can be after.
- [ ] Recruiting cannot start with a stop rule that has no threshold or with placeholder wording.
- [ ] Withdrawal (AI only / whole study) works with a reason ≥ 5 characters; AI stays off afterwards; withdrawn participant shown to staff.
- [ ] Enrolment is refused without baseline, consent or eligibility; the allocation list is untouched after a refusal.
- [ ] RMDQ-24 baseline/2/6/12 weeks scored by the server and cannot be edited; SUS once; outside-AI question at 2/6/12.

## H. Rollback rehearsal
- [x] On staging, run the five down scripts newest first (ROLLBACK_STEPS.md), then apply the migrations again. PASS 2026-12-04, database level only (schema identical both ways). Still to do: open the old app against the rolled-back database.
