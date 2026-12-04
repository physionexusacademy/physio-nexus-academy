# Open items (things only the owner / Dr. Raza / the statistician can supply)

Nothing below is guessed in the code. Each one is a visible placeholder or a switch that fails closed.

| # | Item | Why it is needed | Where it goes | Until supplied |
|---|---|---|---|---|
| 1 | **Exact AI model ID** (provider + full version string, not "latest") | Frozen AI configuration | `src/lib/rehabverse/ai/trial-config.ts` `modelId`, then register v1 in Admin > Research Room > AI configuration | Placeholder `[MODEL ID: Dr. Raza to supply]`: every study AI feature is OFF (fails closed) |
| 2 | Statistician: who, and who holds the allocation key and the group-code key (X/Y) | Concealed allocation list; blinded analysis | Import list in Research Room; key held outside the app | Placeholder list generator exists for testing only; do not use for the real trial |
| 3 | Data retention period and deletion rule | Consent text, privacy notice, storage settings | Study config (Step 10) | Not set; nothing is deleted automatically |
| 4 | Stop-rule thresholds (pain, adverse events, red flags) | Safety rules (Step 10) | `[CLINICAL CONTENT: Dr. Raza to supply]` fields | Existing red-flag screen stays; no new thresholds invented |
| 5 | Roman Urdu AI inside the trial: yes or no | Language of the AI layer | Feature flag (Step 10) | To be built as OFF unless a validation record exists |
| 6 | Auto-release of the next programme day: on or off | Identical exposure in both groups | Study config | Current behaviour unchanged until decided |
| 7 | Consent text, information sheet, provider name for the outside AI | Consent screen (Step 4) | `[CONSENT TEXT: Dr. Raza to supply]` | Placeholder |
| 8 | Wording of: baseline expectation question (0 to 10), the ten SUS statements (patient and therapist), outside-AI question in Roman Urdu (English is given) | Measures (Steps 3 and 5) | `[QUESTIONNAIRE WORDING: Dr. Raza to supply]` | Placeholder shown in the form |
| 9 | McKenzie-based programme content: families, progressions, dose, precautions, stop rules | Step 9 | `[CLINICAL CONTENT: Dr. Raza to supply]` | Structure only; no clinical text written by the developer |
| 10 | Primary outcome in the study config: it still says RMDQ-24 at week 12, but the plan is **therapist minutes per patient per week** (RMDQ-24, SUS, adherence are secondary). Sample size decision | Analysis plan | Statistician; change the `primary` field in the study config | Export gives minutes per week per participant; nothing is analysed by the app |
| 11 | Stratification variable: screening pain (current) or the baseline pain score | Allocation strata | Statistician | Currently the screening pain score (same number the recruiter enters once) |
| 12 | A **staging environment** (own database, own keys, no real patients) | All work and testing so far ran on a local throw-away Postgres | Owner creates a separate Supabase project; developer is given only its keys | None exists. Nothing has touched production |
| 13 | Who holds production database keys | Developer must not see outcomes by group | Owner | Developer has had no outcome data by group |

| 14 | Who is the key holder (a person outside the clinic and outside the analysis) | Blinding of the analysis | Admin > Research Room > Study roles | Nobody named: nobody can download the coded export |
| 15 | The polish-with-AI button for Group B: refuse (now) or hide | Clinician screen differs less between groups | Decision by Dr. Raza | Refused with a message and logged |
| 16 | What happens to a participant's data after they leave the study (kept up to withdrawal / deleted) | Consent text | Consent form | Collection stops at withdrawal; nothing is deleted |
