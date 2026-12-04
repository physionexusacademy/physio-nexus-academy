# DATA_DICTIONARY — RehabVerse trial export

Plain words for a physiotherapist. One row = one participant at one time point (`baseline`, `w2`, `w6`, `w12`). A time point not reached yet is left empty. Only the **key holder** can download this file (`/rehabverse/keyholder`). The group is the letter X or Y; the key (which letter is which arm) is a **separate** file.

Nothing here is a name, phone number, e-mail, free text from the participant, AI usage by feature, AI log or camera data.

| Column | Meaning | Where it comes from |
|---|---|---|
| `participant` | Study code (the reference code). No name. | Patient record |
| `grp` | `X` or `Y`. Which one is "AI assistant ON" is in the separate key file. | Locked allocation, coded by the server |
| `timepoint` | `baseline`, `w2`, `w6`, `w12` (14, 42, 84 days after allocation for the later three). | Fixed |
| `day` | Days after allocation for this time point (0, 14, 42, 84). | Fixed |
| `status` | `active`, `withdrew_ai` (stopped using the AI, still in the study) or `withdrew_study`. | Withdrawal register |
| `withdrawn_at` | When the participant withdrew (empty if not). | Withdrawal register |
| `dropout_reason` | Reason given at withdrawal, if any. | Withdrawal register |
| `rmdq24` | Roland-Morris score 0–24, scored on the server from the 24 yes/no answers, never changed afterwards. | RMDQ-24 outcome |
| `expectation` | Baseline expectation, 0–10 (baseline row only). | Baseline form |
| `sus_patient` | Patient's System Usability Scale score 0–100 (week 12 row only). Odd items answer−1, even items 5−answer, sum × 2.5. | SUS table |
| `outside_ai_used` | Whether the participant used another AI tool for their back pain, asked at weeks 2, 6, 12. `true`/`false`, empty if not answered. | Outside-AI table |
| `days_planned` | Treatment days planned up to this time point. | One adherence function |
| `days_done` | Days completed. | One adherence function |
| `active_days` | Days with any activity. | One adherence function |
| `days_opened` | Days the participant opened. | One adherence function |
| `exercises_done` | Exercises marked done. | One adherence function |
| `exercise_minutes` | Minutes of exercise recorded. | One adherence function |
| `min_history_review` | Therapist minutes on history reviews up to this time point. Measured by the **server clock**; gaps over 90 seconds are not counted; at most 60 minutes per item. | Staff time table |
| `min_daily_review` | Therapist minutes on daily reviews, measured the same way. | Staff time table |
| `min_total` | `min_history_review` + `min_daily_review`. | Calculated |
| `min_per_week` | `min_total` divided by the weeks since allocation (**primary outcome**, per participant). Empty at baseline. | Calculated |
| `ae_count` | Adverse events reported up to this time point. | Safety register |
| `sae_count` | Of those, serious ones (latest assessment). | Safety register |
| `ae_detail` | One entry per event: `severity:relatedness:expectedness:serious\|not_serious`. | Safety register |

Not collected, on purpose: NPRS, PSFS, GROC, NASA-TLX, CSQ-8, ease ratings, alliance, quality of life, self-efficacy.

The summary file gives, per group and time point: n, RMDQ-24 mean and SD, minutes-per-week mean and SD. The therapist SUS file lists `T1…Tn` with a score each (one per therapist).

Not in the coded export, on purpose: the AI accuracy audit (left out, wrong, made up). It is read by staff in the participant's record and in the Research Room checklist, for the AI group only, and is reported separately.
Stop rules and the retention period are part of the frozen study rules, not of the data rows.
