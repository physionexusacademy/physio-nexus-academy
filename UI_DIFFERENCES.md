# Every screen difference between Group A (AI on) and Group B (AI off)

Status after Steps 1 to 6. Each line is intended unless marked "to review".

| Where | Group A | Group B | Intended? |
|---|---|---|---|
| Public floating "Ask Physio Nexus AI" button | Not shown on any `/rehabverse` page | Same | Yes: identical for both groups |
| Public AI endpoint `/api/physio-nexus-ai` | Refused for any enrolled account | Same | Yes |
| Start screen: AI intake chat (history taking) | Offered | Not offered: the normal non-AI history form | Yes: this is the intervention |
| Exercise day screen: AI coach chat | Offered | Not offered | Yes: the intervention |
| Daily check-in chat | AI chat (with the scripted safety questions) | The plain check-in form | Yes: the intervention |
| Camera form check: AI feedback text | On (if the camera flag is on) | Off | Yes: the intervention |
| Therapist: "Polish with AI" on an outcome message | Available | Refused with a message (and logged) | Yes: the clinician AI tool is part of the AI layer; to review whether it should be hidden for Group B instead of refused |
| Therapist: AI conversation review panel | Shows the AI conversation | Empty / not applicable | Yes |
| Admin Research Room: per-group counts while recruiting | Hidden for everyone | Hidden for everyone | Yes (new in Step 3) |
| Participant study screen (`/rehabverse/me/study`): consent text, provider sentence, withdrawal, SUS and outside-AI questions | Same | Same | Yes: identical for both groups; the group is never shown |
| Therapist review clocks (history review, daily review) | Run | Run identically | Yes: server-measured, every patient timed the same way |
| Everything else (therapists, programme, 3D demos, red-flag rules, questionnaires, notifications, enrolment) | Same | Same | Yes |

Still to review: the polish button for Group B (refuse or hide), the AI accuracy audit screen (Step 7, Group A only).
