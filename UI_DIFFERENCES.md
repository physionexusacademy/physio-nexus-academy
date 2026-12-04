# Every screen difference between Group A (AI on) and Group B (AI off)

Status after Steps 1 to 9. Each line is intended unless marked "to review".

| Where | Group A | Group B | Intended? |
|---|---|---|---|
| Public floating "Ask Physio Nexus AI" button | Not shown on any `/rehabverse` page | Same | Yes: identical for both groups |
| Public AI endpoint `/api/physio-nexus-ai` | Refused for any enrolled account | Same | Yes |
| Start screen: AI intake chat (history taking) | Offered | Not offered: the normal non-AI history form | Yes: this is the intervention |
| Exercise day screen: AI coach chat | Offered | Not offered | Yes: the intervention |
| Daily check-in chat | AI chat (with the scripted safety questions) | The plain check-in form | Yes: the intervention |
| Camera form check: AI feedback text | On (if the camera flag is on) | Off | Yes: the intervention |
| Therapist: "Smooth the wording with AI" on an outcome message | Button shown | Button **hidden** (and still refused and logged by the server) | Yes: decided by Dr. Raza |
| Therapist: AI conversation review panel | Shows the AI conversation | Empty / not applicable | Yes |
| Admin Research Room: per-group counts while recruiting | Hidden for everyone | Hidden for everyone | Yes (new in Step 3) |
| Participant study screen (`/rehabverse/me/study`): consent text, provider sentence, withdrawal, SUS and outside-AI questions | Same | Same | Yes: identical for both groups; the group is never shown |
| Therapist review clocks (history review, daily review) | Run | Run identically | Yes: server-measured, every patient timed the same way |
| Therapist: history review screen | Same | Same | Yes: the AI accuracy counts were removed from this timed screen so it is identical |
| Therapist: AI accuracy audit panel (patient's words beside the AI summary; left out, wrong, made up) | Shown under AI conversations | Not shown (no AI history to audit) | Yes: only exists where an AI organised the history; untimed |
| Therapist: programme builder | Starter programmes hidden for any study participant; the same note | Same | Yes |
| Therapist: participant withdrawal buttons | Same | Same | Yes |
| Camera form check | Offered only if the study allows it AND a validation record exists | Never | Yes: intervention, off until validated |
| Everything else (therapists, programme, 3D demos, red-flag rules, questionnaires, notifications, enrolment) | Same | Same | Yes |

Not yet compared by screenshot: do this once during the dry run (open the same pages as a Group A and a Group B synthetic participant and compare).

## Added with the interim safety rule and the auto-release decision

* Programme builder: for a study participant the "Auto-release after safe feedback" choice is disabled. Same in both groups.
* Session review: study participants get a required "I read the pain scores, symptom note and safety flags" tick before a continue decision. Same in both groups.

## Checked in the local browser test (scripts/rehabverse-local/e2e-trial-compare.cjs)
* Participant home: Group A sees one extra card, "Your AI assistant" (the AI offering itself). Nothing else differs on the home page. The study page is identical in text. Neither names the group.
* Clinician record: identical text for both groups; no "Polish with AI" button and no AI counts for Group B.
