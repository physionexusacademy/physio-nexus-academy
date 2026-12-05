# What the AI can and cannot do (and how this is checked)

In simple words: **the AI never writes, changes, delays or releases a prescription, and it never opens the next day.** A person (the physiotherapist) or the patient's own submitted feedback under the physiotherapist's rule does that. This page shows the code path, and the test that fails if someone breaks the rule.

## What the AI can touch

| AI feature | Group | What it does | Which database functions it can call |
|---|---|---|---|
| History chat (intake) | A only | Asks questions, drafts the history. The patient checks and submits it. | `rehab_ai_open_conversation`, `rehab_ai_get_conversation`, `rehab_ai_append_turn`, `rehab_ai_close_conversation` |
| Exercise coach | A only | Answers questions during an exercise day. Can notify the clinic. | the same four, plus `rehab_ai_coach_notify`, `rehab_ai_coach_hold` |
| Check-in chat | A only | Fills the same check-in form a Group B patient fills by hand. The patient confirms. | the same, plus `rehab_ai_checkin_held` |
| Camera form check | A only (off until validated) | Saves numbers (angles, counts), never pictures. | `rehab_formcheck_save_patient_set` |
| Smooth the wording of a message | A only (button hidden for B) | Returns a text. A person reads it and presses send. | none (the action only returns text) |

## What the AI cannot touch

* `rehab_programmes`, `rehab_programme_days`, `rehab_sessions`, `rehab_session_exercises`, `rehab_reviews`: **no AI function writes to them.**
* Opening the next day (`rehab__release_next`): only three functions can call it, and none is an AI function:
  1. `rehab_admin_review_session`: the physiotherapist's decision;
  2. `rehab_admin_programme_action`: the physiotherapist resuming or changing the programme;
  3. `rehab_submit_feedback`: the patient's own feedback, released only if the physiotherapist chose the "auto-release" rule (OFF for every study participant: database triggers refuse it and the frozen study config says `auto_release: false`) for that programme and the feedback is clean (complete, no concerning symptoms, pain at or below the limit). This rule is identical in both groups. Whether to keep auto-release on during the trial is an open decision (OPEN_ITEMS.md).
* The check-in chat **drafts answers to the same form** as the plain check-in. The patient confirms and submits. The database applies the same safety rules to both. The AI never submits for the patient.

## How this is checked (it fails if broken)

* `scripts/validate-trial-safety-db.mjs` reads the source of every AI-layer function in the real database and fails if one writes to a prescription table or releases a day; checks that only the three functions above can release a day; runs the AI functions and shows the programme, day, exercise and review tables are byte-for-byte unchanged.
* `scripts/validate-trial-steps789.ts` checks, on the source, that the AI files call only the functions in the table above, that the message-smoothing action calls no database function, and that no AI file imports the database client.
* `scripts/validate-roles-db.mjs` checks that every database endpoint is refused to every role except its owner (97 endpoints x 6 roles).

## Things this does not prove

* It proves the **code paths**. It does not prove a clinician always reads what the AI drafted; the study's accuracy audit (omissions, errors, made-up details) measures that for histories.
* Auto-release (item 3 above) is a clinician-chosen rule, not AI. Decided by the owner: it is switched OFF for the study (the physiotherapist opens every day) (OPEN_ITEMS.md).
