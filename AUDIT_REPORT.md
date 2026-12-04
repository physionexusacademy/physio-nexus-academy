# RehabVerse trial audit report

Written 4 Dec 2026 for Dr. Sajjad Raza PT. This is a reading audit: I read the code, the database migrations and the docs, and I ran read-only checks on the production database (which tables and functions exist). I did **not** change any code, and I did **not** re-run the test suites or open real patient data. Where I could not prove something, I say CANNOT TELL.

Line numbers are for the repository as it is today (branch `ccr-d80b2ca1-20vitw`, merged into `cloudflare-deploy`).

## 1. Verdict

**The platform is not ready to run this trial yet.** A large part of the design is built well: allocation by a prepared list, a locked AI switch, a blinded assessor, append-only records, safety reporting and a trial monitor. But there is one problem that can invalidate the whole result, and several gaps that you would have to explain in the paper.

**What must change first**

1. **Group B can still talk to an AI.** The floating "Ask Physio Nexus AI" button is shown on every page, including the RehabVerse patient pages, and it calls Claude or Groq with no group check. A Group B patient can use it. Until this is removed from RehabVerse pages, "AI OFF" is not true.
2. **The AI switch is only partly frozen.** The locked AI model only works if you type a model id into the study rules (it is optional), and the lock quietly switches itself off if the database cannot be read.
3. **Blocked AI attempts are not logged**, so you cannot show that Group B never reached an AI.
4. **No statistician export, no data dictionary, no way for a patient to withdraw from the study, no "did you use ChatGPT?" question, no SUS questionnaire, and the exercise library is not McKenzie-based.**

Production check: the research tables and functions exist in the production database (study, allocations, assessors, reviews, outcomes, adverse events), and there is **no study record yet**, so nothing has been enrolled. Real patient rows do exist, so tests must never use production data.

## 2. How the platform is built (half a page)

- **Web app:** Next.js on Cloudflare (OpenNext). Patients use `/rehabverse/*`; staff use `/admin/rehabverse/*`; blinded assessors use `/rehabverse/assessor`.
- **Database and sign-in:** Supabase (Postgres) with row-level security. Almost every action is a database function that checks who is calling (`rehab__require_admin`, `rehab__require_patient`, `rehab__require_assessor`), so the rules live in the database, not only in the screens.
- **The AI switch:** one column, `rehab_patients.ai_assist` (`off`, `requested`, `on`). The server asks the database "is AI on for the signed-in person?" (`rehab_ai_enabled`) before every AI action. In a study, the switch is set only by the allocation, and a database trigger blocks any other change.
- **AI features (Group A only):** intake chat, exercise coach, daily check-in chat, and the camera form check. The chats call a chain of models: Claude, then Groq, then Cloudflare Workers AI, then scripted questions if none answers. Everything the model says passes a safety filter first.
- **Rule-based parts (both groups):** red-flag screening, the history brief, outcome scoring, pausing the programme, adverse events. No model writes these.
- **Research Room (admin):** study set-up, allocation list, enrolment, flow numbers, blinded assessor, history review, safety assessment, trial monitor.
- **Tests that exist:** `validate:research-room`, `validate:research-room-db`, `validate:research-phase2-db`, `validate:research-phase3-db`, `validate:outcomes`, `validate:rehabverse-*` (about 30 scripts). I did not re-run them in this audit.

## 3. The problems that threaten the trial (section B first)

| # | Problem | Why it matters |
| --- | --- | --- |
| B6 | The site-wide AI assistant is on every RehabVerse page and has no group check | Group B patients get an AI. The control group is contaminated. |
| B7 | Blocked AI attempts are not logged | You cannot prove Group B never reached an AI. |
| F22 | AI model lock is optional and fails open | The AI can change between participants without anyone knowing. |
| H31 | A patient in the AI group cannot withdraw from AI, and there is no study withdrawal | Ethics requirement. |
| J35 / E19 | No statistician export, no data dictionary | No analysis can be done. |
| I32 | The exercise library is not McKenzie-based | The intervention is not the one in your protocol. |

## 4. Requirement-by-requirement table

Status: **MET**, **PARTLY MET**, **NOT MET**, **CANNOT TELL**. Effort: S small, M medium, L large.

### A. Randomisation and allocation

| # | Status | Evidence | Risk if wrong | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| 1 | PARTLY MET | The app only reads a stored list: `rehab_admin_study_load_sequence` (`20261202120000_rehab_research_room.sql:290-326`) accepts a list with `source` = `independent` or `generated`; strata come from baseline pain (`:163-189`); one allocation at a time per group (`:~423`). But the app also has its own generator (`src/lib/research-room/randomise.ts:30-42`) and nothing checks that "independent" is true. | A list made by the same team looks "independent". | Make "generated" lists impossible once recruiting starts, show the source on every report, and write down who made the list. | S |
| 2 | PARTLY MET | The list table is closed to the API (`:97-111`); the screen shows only rows left per group (`:511-537`). But (a) whoever uploads the list sees all of it in the browser, (b) `rehab_admin_study_overview` shows how many were allocated to each arm during recruiting (`:~527-531`), which lets a recruiter guess the next arm inside a block, (c) the database owner can always read the table. | Recruiters can predict the next group. | Hide per-arm counts until the study closes; let the statistician upload the list in a role that is not a recruiter; keep the list in a table no admin function can read. The developer point needs a process, not code (see E20). | M |
| 3 | PARTLY MET | Screening, consent evidence and baseline pain are saved before allocation (`:367-440`). The primary measure (RMDQ-24) and PSFS are collected **after** allocation (`docs/rehabverse-rct-research-room.md:112`). | Baseline measured after the group is known. | Collect RMDQ-24 and PSFS before the allocation step. | M |
| 4 | MET | A trigger blocks any change of the switch for a participant (`:146-161`). The only way is `rehab_admin_study_override_ai` (`:489-507`): reason of at least 10 characters, user and time logged in the deviations table and the audit log, participant stays in their arm for analysis. | – | Keep. (Check the patient-withdrawal conflict in H31.) | – |

### B. The AI switch

| # | Status | Evidence | Risk if wrong | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| 5 | PARTLY MET | Every RehabVerse AI action is gated on the server: `patientContext()` calls `aiAssistAllowed()` (`src/app/rehabverse/ai-actions.ts:41-45`) and is used at lines 60, 83, 117, 158, 190, 260, 292; the close actions reuse it (`:226-229`, `:330-333`). The database re-checks (`rehab_ai_enabled`, `20261120120000_rehab_ai_assist.sql:99-102`). The camera record save checks it too (`formcheck-actions.ts:41-42`). **But** the site-wide AI is not gated (see B6). | Control arm gets an AI. | See B6. | – |
| 6 | **NOT MET** | Every path that can reach an AI model (complete list below). One is not gated by group: `/api/physio-nexus-ai` (`src/app/api/physio-nexus-ai/route.ts:2-4,242`) calls Claude/Groq for anyone, and its button is mounted in the root layout (`src/app/layout.tsx:342`) and hidden only on `/admin` and `/members` (`src/components/PublicChrome.tsx:8`), so it shows on RehabVerse pages. | A control-group patient can use an AI assistant. | Hide the widget and refuse the API for signed-in RehabVerse participants who are allocated to Group B (and ideally for all participants during the study). | S–M |
| 7 | **NOT MET** | A blocked call just returns `ai_off` (`ai-actions.ts:42-43,60-61`) or the database raises "not enabled". Nothing writes a log line (user, time, endpoint). | No proof that Group B never reached AI. | Write an append-only log row for every blocked attempt, with user code, time and endpoint. | M |
| 8 | MET (by reading) | The group is never sent by the browser: the server asks the database, which uses the signed-in user (`rehab_ai_enabled`, `:99-102`). A participant's switch cannot be changed by any other path (trigger, A4). A tamper test is not in this audit; one should be added. | – | Add the tamper test listed in section 6. | S |
| 9 | CANNOT TELL | Where Group A and B screens differ in code: intake chat `src/app/rehabverse/start/page.tsx:21`; coach, check-in and camera on the day page `src/app/rehabverse/me/day/[id]/page.tsx:23-25`; the AI notice `src/lib/rehabverse/ai/notices.ts`. I did not run both versions side by side, so accidental differences (text, wait times, extra buttons) are unchecked. | A visible difference unrelated to AI. | Take screenshots of both versions for every patient screen and compare them. | M |

**Every path that can reach an AI model (item 6):**

| Path | Gated by group? |
| --- | --- |
| Intake chat actions (`ai-actions.ts:57-114`) | Yes (server + database) |
| Coach chat actions (`:155-227`) | Yes |
| Check-in chat actions (`:257-331`) | Yes |
| Camera record save (`formcheck-actions.ts:41-42`) | Yes, and by the study's camera flag |
| Day page and start page (UI) | Yes (UI only; the server gates the real calls) |
| `/api/rehabverse/ai/selftest` (`route.ts:38`) | Staff only, no patient data |
| **`/api/physio-nexus-ai` (public assistant)** | **No** |
| On-device models in public tools (posture scan, anatomy lens: pose, hand and silhouette models in the browser) | No (not an AI provider; patients in either group can use them, see I34) |
| WhatsApp webhook, reminders, cron, websockets | No AI calls found (searched for every provider call) |

### C. The therapist stays in charge

| # | Status | Evidence | Risk if wrong | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| 10 | PARTLY MET | The AI actions call only `rehab_ai_*` database functions (`ai-actions.ts`: open, get, append, close). They cannot create or change a prescription or release a day. **But** a clinician can choose an "auto-release after safe feedback" rule (`docs/rehabverse.md`), and in Group A the daily feedback is filled through the AI check-in (the patient checks and saves it). So the AI can influence what unlocks the next day, in one group only. | A hidden difference between groups. | Turn off auto-release during the trial, or make the same rule read the same form in both groups. | S |
| 11 | MET | The history brief quotes the patient's own words (`src/lib/rehabverse/brief.ts:232`) and shows what the patient changed after the chat (`HistoryBrief.tsx:79`); the AI transcript is in `AiConversations.tsx`. They are separate panels, not literally side by side. | – | Optional: show them side by side. | S |
| 12 | MET | `rehab__raise_safety` (`20261114120000_rehabverse.sql:525-542`) is rule-based, works the same in both groups, records an adverse event, pauses the programme and alerts the clinic. Chat safety screens run before the model (`ai/checkin-safety.ts`, `coach-safety.ts`, `safety.ts`). | – | Add the "red flag pauses the programme with AI on and off" test. | S |
| 13 | PARTLY MET | System prompts: `ai/prompts.ts:11`, `ai/coach-prompts.ts:64`, `ai/checkin-prompts.ts:26`. Output filter: `ai/guard.ts:12-23` blocks diagnosis, treatment advice, medicine, promises. It uses word patterns, so a rephrased diagnosis could pass. | AI says something diagnostic. | Add a second check, log every filtered reply, and test with a set of tricky messages. I will put the full prompts into `TRIAL_CONFIG.md`. | M |

### D. Identical measurement

| # | Status | Evidence | Risk if wrong | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| 14 | PARTLY MET | The only adherence calculation is a pooled "days finished" number for the monitor (`src/app/admin/(dashboard)/rehabverse/research-room/actions.ts:158-175`). It reads session status and never the AI flag. There is no per-patient adherence function, and the activity table (`20261204120000_rehab_research_phase2.sql:13-25`) is not used for it. | No per-patient adherence for the analysis. | One database function for per-patient adherence from the activity table; test that equal activity gives equal output in both groups. | M |
| 15 | PARTLY MET | Outcomes are scored on the server and cannot be edited (`20261128120000_rehab_outcomes.sql:49-52`), collected the same way in both groups, never through the AI chat. **Missing:** the System Usability Scale and the "easy to understand the programme / easy to give feedback" questions (the instrument list in `src/lib/outcomes/instruments.ts` has NPRS, PSFS, GROC, RMDQ-24, STarT Back, neck and back tests only). | You cannot measure patient experience. | Add SUS and two ease questions as instruments (wording is yours to approve). | M |
| 16 | PARTLY MET | The history review time is sent by the browser (`...phase2.sql:138,150`: `p_seconds`), not measured by the server. There is no daily-review time at all, no idle-time correction, and in Group A the review time also includes counting omissions and errors, which Group B does not do. | Therapist workload cannot be trusted. | Server-side start and end for each review; log daily reviews; a correction field; stop the clock before the counting step. | M |
| 17 | MET | All times are `timestamptz` with `default now()` (for example `...phase2.sql:19`), so they are server time stored in UTC. (Seconds on a screen are still from the browser, see 16.) | – | – | – |

### E. Blinding and data access

| # | Status | Evidence | Risk if wrong | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| 18 | MET | `rehab__require_assessor` (`...phase2.sql:174-183`) refuses admins; the assessor queue returns no arm, AI switch or group (`:185-186`). | – | Keep; add the assessor test. | S |
| 19 | NOT MET | No statistician role and no export exist. "Phase 4: ITT export and data lock" is still pending (`docs/rehabverse-rct-research-room.md:183-185`). | Cannot analyse blind. | Build the masked export (see J35). | L |
| 20 | NOT MET | Any account with role `owner` or `admin` sees the arm and outcome data, and anyone with database or service-key access can read everything. Code alone cannot hide this from a developer. | The developer is unblinded. | Decide who holds the keys; keep outcome tables out of the developer's normal access; do the analysis from a masked export only. | M (process) |
| 21 | PARTLY MET | Database functions all check the caller role. I have not listed and tested every Next.js action and API route for each role. | A role sees more than it should. | Write a role-by-endpoint test (patient, admin, assessor, statistician, anonymous). | M |

### F. AI governance

| # | Status | Evidence | Risk if wrong | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| 22 | PARTLY MET | The model lock exists (`src/lib/rehabverse/ai/model.ts:55-58`) but only if `ai_model` is typed into the study rules, and it is optional (`src/lib/research-room/config.ts:35,83`). Without it the chain is Claude, then Groq, then three free Cloudflare models (`model.ts:24,34-41`), chosen by environment variables (`REHAB_AI_MODELS`, `REHAB_AI_PROVIDER`). Temperature and token limits are set at each call site, prompts are only in the code, and the lock **fails open**: on any read error it turns itself off (`src/lib/research-room/live.ts:11,25-26`). | The AI changes during the trial. | Require a model id before recruiting; fail closed (AI off) on error; one versioned config row (model, prompt versions, temperature) stored with the study and frozen. | M |
| 23 | PARTLY MET | Each conversation stores the transcript, the model for each turn, the time and whether a scripted fallback was used (`20261121120000_rehab_ai_chat.sql:75-87,149,152-153`). Missing: temperature, prompt version, and the study code on each row. | Weak audit trail. | Store config version and prompt version with every turn. | M |
| 24 | PARTLY MET | The history review counts omissions, errors and invented details for intake histories only (`...phase2.sql:41-58,138-163`). Nothing exists for coach or check-in output, and no export. | AI errors outside the history are not counted. | Same review form for coach and check-in messages, with a counts export. | M |
| 25 | PARTLY MET | If no model answers, the chat falls back to scripted questions and the fallback is counted (`model.ts:93`, `...ai_chat.sql:152`). A silent change of model version is not detected and nobody is notified. | Undetected AI change. | Alert the clinic when the model that answered differs from the locked model. | S |
| 26 | PARTLY MET | The patient-facing AI notices say the chat text goes to Anthropic, Groq or Cloudflare (`ai/notices.ts`). The **study consent text** is not in the repository, so I cannot tell what the research consent says. Data leaves the system in the intake, coach and check-in calls, and also in the public assistant. | Consent does not match reality. | Check the study consent wording with the ethics committee; list the providers in it. | S |

### G. Feature flags

| # | Status | Evidence | Risk if wrong | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| 27 | PARTLY MET | Camera: **MET**. The study setting `camera` (`research-room/live.ts:21`) is enforced on the server (`formcheck-actions.ts:42`) and in the UI (`me/day/[id]/page.tsx:25`). Roman Urdu AI output: **NOT MET**, there is no flag; the chats answer in Roman Urdu by default (`ai/reply-lang.ts`, `ai/questions.ts`). | Unvalidated language output in the trial. | Add a Roman Urdu AI flag, off unless validation is recorded. | S |

### H. Safety and ethics

| # | Status | Evidence | Risk if wrong | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| 28 | MET | Adverse events are recorded for both groups (`rehab__raise_safety`, `20261114...:525-542`) and each has a trial assessment with seriousness, relatedness, expectedness, outcome and dates (`20261205120000_rehab_research_phase3.sql`). | – | – | – |
| 29 | PARTLY MET | Concerning symptoms pause the programme automatically (`20261114...:536-542`). There is no study-specific rule such as "worsening or spreading leg symptoms" (`rules.ts` has none). | A McKenzie warning sign is missed. | Add the rules you choose (see decisions). | S |
| 30 | PARTLY MET | The platform (Supabase, Cloudflare) encrypts data in transit and at rest; I did not verify it. Actions are written to an audit log, but reads are not logged. No retention setting exists. The study code (`reference_code`) is in the same table as the name and phone number. | Privacy and ethics questions. | Retention setting, read logging for research data, and a separate key table for identity. | M–L |
| 31 | **NOT MET** | A participant in the AI group cannot switch AI off: `rehab_patient_ai_choice` changes the switch, but the study trigger refuses it (`20261120...:~58-72` against `20261202...:146-161`). There is no general "withdraw from the study" function; the only withdrawal is for the camera study (`20261201120000_rehab_formcheck.sql:212-220`). | A withdrawing patient is still collected and still gets AI. | A withdrawal action that stops data collection and the AI, logs the reason, and is allowed past the trigger. | M |

### I. Programme content

| # | Status | Evidence | Risk if wrong | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| 32 | **NOT MET** | The lumbar library is general exercises (`src/lib/rehabverse/library/lumbar.ts`: knee-to-chest, knee-rock, bridge, dead-bug, bird-dog, plank); the starter programme is "Low back, gentle start" (`templates.ts:25`). McKenzie appears only as a "prone press-up" progression note. Dose fields exist per exercise (`20261114...:150-166`), but progression and stop rules are not a structured protocol. | The intervention is not your protocol. | You write the McKenzie exercise set and rules; I build them as a structured protocol, the same for both groups. I will not write clinical content myself. | L |
| 33 | MET (by design) | Exercise content is static data shared by both groups, in English and Roman Urdu (`public/rehabverse-data`). I did not compare screens (see item 9). | – | – | – |
| 34 | **NOT MET** | There is no question about outside AI use (searched the code for it). The public site also offers the AI assistant and on-device tools to everyone. | You cannot measure contamination. | Add the question at 2, 6 and 12 weeks. | S |

### J. Export for analysis

| # | Status | Evidence | Risk if wrong | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| 35 | **NOT MET** | No export and no data dictionary exist (Phase 4 pending). | Cannot analyse. | One masked export per patient and time point, with `DATA_DICTIONARY.md`. | L |
| 36 | PARTLY MET | All records carry server timestamps, and outcomes are scored on the server, so standard deviations can be computed once an export exists. Time on task comes from the browser. | Pilot numbers are only as good as the export. | Part of the export. | – |

## 5. Bugs I found that are not on your list (not fixed)

1. The repository migration file names do not match the version numbers in the production database (for example the research room is `20261202120000` here and `20261124200302` in production). Order and history can be confusing.
2. The "members-only" website switch is currently off in production, so the whole site, including the RehabVerse landing pages, is public. This is a setting, not a bug, but you should know.
3. If the environment switch `REHAB_AI_ENABLED=0` is used, AI stops for everyone including Group A, with no log line.

## 6. Tests I will add with the fixes

- Group B gets a blocked response **and a log row** from every AI endpoint (including the public assistant).
- Tampering with the group flag in a request fails.
- The adherence function returns the same result for the same activity in both groups.
- The blinded assessor and the blinded statistician cannot see the group or AI logs.
- The AI cannot change a prescription or release a day.
- A red flag pauses the programme with AI off and on.
- The model lock fails closed.
- Withdrawal stops AI and data collection.

## 7. What I could not verify

- Both versions of every screen side by side (item 9).
- Role-by-endpoint behaviour for every Next.js route (item 21).
- Encryption settings of Supabase and Cloudflare (item 30).
- The study consent text (item 26).
- I did not re-run the existing test suites in this audit.

## 8. Decisions I need from you

1. Who is the **independent statistician**, and who will upload the allocation list (not a recruiter)?
2. Which **AI model id** will be frozen for the trial (for example `claude-haiku-4-5`)?
3. Should the **public AI assistant** be hidden for **all** RehabVerse pages, or only for Group B?
4. Do you want **Roman Urdu AI output** in the trial, or English only?
5. Which **stop rules** do you want (for example worsening leg symptoms, new weakness, bladder or bowel change)?
6. The **McKenzie exercise set**, progression rules and dose: please write them, or tell me which source to follow.
7. How long is **data retention**?
8. **Who holds the database keys** during the trial, and who may see outcomes by group?
9. Wording for the **SUS and "ease" questions** and the **outside-AI question**.
10. Should **auto-release of days** be switched off for the trial?
11. Should baseline RMDQ-24 and PSFS be collected **before** allocation (this changes the enrolment flow)?

---

## 9. Status after the trial-integrity work (steps 1 to 9, branch `trial/rehabverse-integrity`)

Nothing here is applied to production. Status is judged on the code and on the tests that now run against the real migrations in a throw-away Postgres 17 with synthetic data only. "Open" items need a decision or a document from Dr. Raza (see `OPEN_ITEMS.md`).

| # | Was | Now | What changed, or what is still open |
|---|---|---|---|
| 1 | PARTLY MET | **PARTLY MET** | Still: whoever loads the allocation list sees it in the browser; the statistician's identity is open (OPEN_ITEMS 2). |
| 2 | PARTLY MET | **MET** for the running counts: the overview hides the split while recruiting (step 3). The list-uploader point stays under item 1. |
| 3 | PARTLY MET | **MET** | The RMDQ-24 and the 0 to 10 expectation question are saved on the server before allocation; allocation is refused without eligibility, consent and baseline. NPRS and PSFS are no longer in the study flow (version 2 plan). |
| 4 | MET | **MET** | Unchanged. A participant who has withdrawn from the AI cannot be switched back on. |
| 5 | PARTLY MET | **MET** | One gate for every AI entry point, tested on the source (`validate-ai-gate.ts`) and in the database (`validate-ai-gate-db.mjs`). |
| 6 | NOT MET | **MET** | The public assistant's button is not drawn on any RehabVerse page and the public API refuses any enrolled account (both groups). |
| 7 | NOT MET | **MET** | Every refusal is logged (participant code, endpoint, time, reason, no message text), append-only, readable by staff. |
| 8 | MET | **MET** | Unchanged and tested again. |
| 9 | CANNOT TELL | **MET** | Every screen difference is listed in `UI_DIFFERENCES.md`. Only reading and tests: a screenshot comparison during the dry run is still advised. |
| 10 | PARTLY MET | **MET** | `AI_BOUNDARY.md` shows the code path; the database test proves no AI function writes a prescription table or opens a day, and only three clinician or rule functions can. The "smooth the wording" button is hidden for Group B and still refused and logged on the server. Open: whether auto-release stays on (OPEN_ITEMS 6). |
| 11 | MET | **MET** | Unchanged. |
| 12 | MET | **MET** | Unchanged. |
| 13 | PARTLY MET | **PARTLY MET** | Prompt files and their hashes are frozen and recorded, but the safety wording and the stop rules are the researcher's to review. |
| 14 | PARTLY MET | **MET** | One adherence function, used by the monitor and the export; it never reads group, AI or camera data. |
| 15 | PARTLY MET | **MET** | RMDQ-24 (2, 6, 12 weeks), SUS (patient week 12, therapist once), the outside-AI question and adherence are measured the same way in both groups, scored on the server, never through the AI chat. Open: the wording of the SUS statements, the expectation question and the Roman Urdu outside-AI question (OPEN_ITEMS 8). |
| 16 | PARTLY MET | **MET** | The therapist's time is measured by the server clock (30 s heartbeat, a gap over 90 s is not counted, 60 minutes at most per item) for history review and for daily review, for every patient alike. The rules go into the protocol and the statistical analysis plan (OPEN_ITEMS 10). |
| 17 | MET | **MET** | Unchanged. |
| 18 | MET | **MET** | Now part of the role-by-endpoint test. |
| 19 | NOT MET | **PARTLY MET** | A key holder downloads coded rows (group X or Y), a summary and the therapist SUS; the key is a separate file. **Blocked until a key holder is named** (OPEN_ITEMS 14). |
| 20 | NOT MET | **PARTLY MET** | Inside the app the developer role and the blinded roles cannot see outcomes by group. Anyone with database or service keys can; that is outside what code can fix, and who holds them is written down for the conflict-of-interest statement (OPEN_ITEMS 13). |
| 21 | PARTLY MET | **MET** for the database (97 endpoints x 6 roles: each endpoint has one owner role). Server actions of the new trial screens are checked on the source; the older admin actions rely on the database checks tested above. |
| 22 | PARTLY MET | **MET** | One versioned, required configuration; a placeholder or alias model id fails closed; the hash of the prompts is pinned; recruiting needs a registered configuration. The exact model id is still to be supplied (OPEN_ITEMS 1), so every study AI feature is OFF until then. |
| 23 | PARTLY MET | **MET** | Each turn stores configuration version and hash, model, time and participant code. |
| 24 | PARTLY MET | **PARTLY MET** | A separate accuracy audit (patient's words beside the AI summary; left out, wrong, made up) for AI histories, untimed, Group A only. Not built for coach or check-in output. |
| 25 | PARTLY MET | **PARTLY MET** | If the provider fails the scripted fallback answers and the failure is logged (no message text). A silent change of the provider's model behind the same id cannot be detected from here (CANNOT TELL): use the dated model id. |
| 26 | PARTLY MET | **PARTLY MET** | The participant sees a sentence naming the frozen provider and saying text is sent outside. The consent text itself is a placeholder (OPEN_ITEMS 7). |
| 27 | PARTLY MET | **MET** | The camera and the Roman Urdu AI are OFF for participants until a validation record is written; the database enforces it. Roman Urdu readers cannot be enrolled meanwhile, so both groups are treated alike (decision to confirm). |
| 28 | MET | **MET** | Unchanged. |
| 29 | PARTLY MET | **PARTLY MET** | Stop rules now exist as frozen study rules with thresholds that must be supplied before recruiting. Only "serious related adverse events" is evaluated by the system; pain and neurological rules are not, because no thresholds were supplied. |
| 30 | PARTLY MET | **PARTLY MET** | A retention period is part of the frozen rules (the researcher decides; nothing is deleted automatically). Encryption at rest and in transit: **CANNOT TELL** from the code; to be confirmed on the staging project (PRODUCTION_STEPS.md). Reads are still not logged, except the key holder's export. |
| 31 | NOT MET | **MET** | A participant can stop the AI only, or leave the study, from the study page; staff can record it too, with a reason. Collection stops at that moment. |
| 32 | NOT MET | **PARTLY MET** | The structure (families, progressions, dose, precautions, stop rules) exists as placeholders. The generic "Low back, gentle start" is marked not for the study and not offered to participants. The clinical content is Dr. Raza's to supply (OPEN_ITEMS 9). |
| 33 | MET | **MET** | Unchanged. |
| 34 | NOT MET | **MET** | "Have you used any other AI tool (for example, a general chatbot) for your back pain?" at weeks 2, 6 and 12, in both groups, outside the AI chat. Roman Urdu wording still to be supplied. |
| 35 | NOT MET | **PARTLY MET** | Export and `DATA_DICTIONARY.md` built; blocked until a key holder is named. |
| 36 | PARTLY MET | **MET** | Time on task is measured by the server. |

Counts after the work: MET 25, PARTLY MET 11, NOT MET 0, CANNOT TELL 0 for the 36 requirements (two parts remain "CANNOT TELL" inside items 25 and 30, as written above).
