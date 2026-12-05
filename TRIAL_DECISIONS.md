# RehabVerse trial: decision sheet (updated 2026-12-05)

Status of the whole trial: **recruitment is NOT enabled and stays off.** No study record exists in production, and the database refuses to start recruiting until every stop rule has a threshold and an AI configuration is registered. Nothing on this sheet is entered into a live system yet. Items marked **PROPOSED** are for supervisor / ERC review; they become fixed only after written approval.

## 1. Research roles (nominated)

| Role | Person | Notes |
|---|---|---|
| Allocation key holder | Dr. Hafiz Wajahat PT | Holds the allocation list and the group-code key (X/Y). Outside the analysis. Is given the "key holder" role in Research Room > Study roles only when recruiting is approved. |
| Statistician | Dr. Saleem Zafar PT | Analyses the coded export. Does not receive the allocation key. |

Allocation concealment: Group A/B is never shown to assessors. The recruiter sees only the participant code and the outcome of the allocation at the moment it is made; the running split is hidden while recruiting; assessor screens show no group (checked in the browser test, `e2e-trial-compare.cjs`).

Conflict-of-interest note: the developer does not receive outcomes by group.

## 2. Primary outcome

**Unchanged: therapist minutes per patient per week** (measured by the server clock), as already fixed in the configuration. The separate question "RMDQ or ODI as the clinical outcome" stays **open until supervisor approval**; neither is locked, and ODI is not added to the participant questionnaires. RMDQ-24 is collected as before (baseline, 2, 6 and 12 weeks).

## 3. Stop rules: PROPOSED thresholds (for supervisor review, not locked, not entered)

| Id | Proposed rule | Proposed threshold | Action |
|---|---|---|---|
| `pain_rise` | Pain increase of 2 or more points on the 0 to 10 scale | 2 | Pause the exercise and reassess |
| `aggravation_24h` (new rule) | Aggravation lasting more than 24 hours | 24 (hours) | Therapist review |
| `new_neuro_sign` | New or progressive neurological deficit | no number (any) | Stop the exercise and refer appropriately |
| `red_flag` | Cauda equina red flags (saddle numbness, new bladder or bowel change) | no number (any) | **Emergency referral is mandatory** |
| `serious_related_ae` | Serious related adverse event | not proposed yet | Supervisor to define |

- Final thresholds are locked only after supervisor / clinical-safety approval. Until then the stop rules in the study configuration stay empty, so **the database refuses recruiting**.
- The interim manual-review rule (OPEN_ITEMS, "Interim rule") stays in force: the physiotherapist reads pain, symptom note and flags before opening the next day, and ticks the safety-read box.
- The site's own symptom checker already sends cauda equina features to emergency care (Rescue 1122 / Edhi 115); the same wording is used in the AI assistant.

## 4. Consent and measures (bilingual, subject to ERC approval)

- The consent process is bilingual: English text and an Urdu explanation. Required content: purpose of the study, random allocation, the AI-assisted and the non-AI-assisted group, possible risks, benefits, confidentiality, voluntary participation and the right to withdraw.
- The sentence naming the outside AI provider is generated from the frozen AI configuration.
- SUS: the original validated 10 items (Brooke, 1996) are used, with no changes of wording. Patient version at week 12, therapist version once.
- The 0 to 10 expectation question: neutral wording, identical for both groups.
- **Nothing is activated until ERC approval.** The consent text and the expectation wording remain visible placeholders until Dr. Raza supplies the ERC-approved documents.

## 5. McKenzie-based programme (design requirements)

- Baseline: repeated-movement assessment; **directional preference (DP)**, **centralization** and **peripheralization** are documented.
- DP-positive participants receive individualized directional exercises.
- No-DP participants receive a standardized alternative active-rehabilitation programme. They are **not** forced into an extension or flexion programme.
- Reporting: therapist qualifications are reported accurately. If the therapists are not credentialed, the intervention is described as "McKenzie-informed".
- Final clinical content: approved by Dr. Raza.
- Built so far: the programme structure now has two pathways (`dp_positive` families and one `no_dp` family) and the readiness check requires both. The content is still placeholders.
- **DRAFT built (for Dr. Raza to review, not applied to production):** migration `supabase/migrations/20261211120000_rehab_dp_assessment.sql` and a clinician form ("Baseline McKenzie-based assessment, DRAFT for review") on the record of an enrolled participant. It records: the repeated movements tested (pain before and after, 0 to 10, and the effect: better, worse, no change, centralizing, peripheralizing), directional preference (extension, flexion, lateral left, lateral right, none), centralization and peripheralization (yes, no, not assessed), the most distal symptom before and after, and how the assessing therapist is qualified (McKenzie credentialed, diploma, trained but not credentialed, not trained). The database works out the pathway (a directional preference gives `dp_positive`, none gives `no_dp`); the browser's word is not used. Records are append-only (a correction is a new revision). The form shows no group. If the therapist is not credentialed, the form tells staff to describe the intervention as "McKenzie-informed".
- Checked: 40 database checks (`npm run validate:dp-assessment-db`), 12 browser checks on a local backend (`scripts/rehabverse-local/e2e-dp-form.cjs`), a proved rollback (`supabase/rollbacks/20261211120000_rehab_dp_assessment.down.sql`).
- Not decided yet (Dr. Raza): the list of movements and the wording of the options; whether the assessment must be saved before the first programme day (today it is optional and does not block allocation or the programme); how the pathway chooses the study programme family.

## 6. AI

- The patient-facing AI on the live site stays on Groq, unchanged.
- The study uses a separate, versioned configuration (v1): provider and model (`claude-haiku-5-5`), prompt version, safety rules and a configuration hash, shown in Research Room. After v1 is registered (frozen), any change goes through the controlled change process in `AI_CHANGE_PROCEDURE.md`, which creates a new version.
- The Anthropic key is a server-side secret only (Cloudflare Worker secret `ANTHROPIC_API_KEY`). It is never in the source code or in a browser-side variable (`NEXT_PUBLIC_*`). The key has not been created or set yet.
- v1 is **not registered yet.** It needs the supervisor-approved safety rules first, and it can only be registered by a signed-in admin in Research Room.

## 7. Languages

English and Roman Urdu both exist in RehabVerse; the patient chooses. Both randomized groups get the same language options and the same clinical instructions. Roman Urdu content is frozen after clinical review. Until a Roman Urdu validation record exists, study enrolment stays English-only (frozen rule `english_only_until_roman_urdu_validated`) and the Roman Urdu AI stays off for participants.

## 8. Data retention and protection

- **PROPOSED:** 5 years after study completion, subject to Ziauddin ERC and institutional policy approval. Not entered in the frozen rules yet (the field stays empty until approved).
- Identifiable patient data and coded research data are held separately (the coded export has no names; the key holder holds the group key). After the retention period: secure archival or deletion.
- Production Supabase checks to perform (not done yet; a read-only look at the dashboard, no setting changed before the current state is written down): encryption at rest, TLS in transit, automated backups (**the free plan has none**, so a recurring manual export is the only copy), backup retention, who has dashboard access, and a recovery procedure. A restore test is done on staging, never on production.

## 9. Production smoke test (plan only, not run)

- Separate test accounts and dummy participants, clearly tagged (`SMOKE-TEST-…`). The existing six patient records are not changed or deleted.
- Full path: eligibility, consent, baseline, allocation, treatment day, follow-up, coded export.
- Afterwards the dummy records are removed or retained under a tag, as decided; nothing is done to real records.
- This needs production database access, which has been closed again (the token was revoked). It will be run only on a written go-ahead and a new project-scoped token.

## 10. Still open

Supervisor approval of the stop-rule thresholds; ERC approval of the consent, SUS and expectation documents and of the retention period; Dr. Raza's McKenzie content and the DP baseline fields; the serious-related-AE rule; supervisor decision RMDQ versus ODI; the Anthropic key and credit; the Roman Urdu validation; the Supabase security checks; the production smoke test.
