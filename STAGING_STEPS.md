# Staging: step by step (what to do, why, and what is already done)

Staging = a practice copy of the system with fake people. Nothing here touches the real site, the real patients or the production database. Production was never changed.

## A. Already done (by the developer, 2026-12-04)
| # | What | Why | Result |
|---|---|---|---|
| A1 | Created a separate Supabase project `pna-staging` (free plan) | A safe place to practise: if something breaks, no real patient is affected | Done. Project id `krcvlrqhhlqscnicaewb` |
| A2 | Applied all 26 database migrations to it (the 5 new trial ones last) | To see that they work on the real Supabase and not only on the test copy | Done, no errors |
| A3 | Compared its database with the test database (185 functions, 58 tables, permissions, triggers) | To catch differences between the test copy and real Supabase | Identical |
| A4 | Smoke test with real roles (stranger, not logged in) | To check that strangers cannot reach trial functions or tables | Passed, then everything was rolled back |
| A5 | Rollback rehearsal: ran the 5 rollback scripts, then the 5 migrations again | To be sure that going back is possible | Passed: schema identical both ways |
| A6 | Wrote and dry-ran `supabase/staging/STAGING_SETUP.sql` (rolled back) | So the study set-up below is one script, already proven to work | Dry run passed |

## B. You do: create the staging admin login (5 minutes)
1. Supabase dashboard > project **pna-staging** (not the other one) > Authentication > Users > **Add user > Create new user**.
2. Email: any email you can use for testing (for example your own). Choose a new password that you use nowhere else. Tick **Auto Confirm User**. Do not write the password in the chat.
3. Authentication > Sign In / Providers > Email: switch **Confirm email OFF** (staging only) so the fake participants can log in without a mail.
*Why:* the site needs one clinician (admin) login to open the Research Room.

## C. Set up the study (one SQL script)
1. Supabase pna-staging > SQL Editor > New query.
2. Open `supabase/staging/STAGING_SETUP.sql` from the repository and paste all of it.
3. In the line `v_admin_email text := 'CHANGE-ME-admin-email';` write the email from step B.
4. Run. Expected: "Success". If it says "No user with that email", the email does not match step B.
*What it does:* makes that user an admin, registers a **fake** AI configuration (made-up model id, so the real AI stays OFF), saves a synthetic study with test stop rules, loads a 16-place allocation list, and starts recruiting. Fake data only. Never run this file on production.
*Why a fake model id:* the real dated model id is still to be supplied by Dr. Raza. With a fake id the AI cannot run, so the test shows that Group B and Group A are blocked correctly and that nothing silently uses an AI.

(You can ask the developer to run this for you: say "admin ban gaya, email ...".)

## D. Staging Worker (Cloudflare)
1. New Worker `pna-staging` built from the branch `trial/rehabverse-integrity`, build `npx opennextjs-cloudflare build`.
2. Variables: `NEXT_PUBLIC_SUPABASE_URL` = `https://krcvlrqhhlqscnicaewb.supabase.co`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `sb_publishable_FnlJ-fekAaCLFOTGsAgcLQ_9WZ85HSC`, and as a **Secret** `SUPABASE_SERVICE_ROLE_KEY` = the pna-staging service key (Supabase pna-staging > Project Settings > API). Never the production keys.
3. Do NOT set `ANTHROPIC_API_KEY` or `GROQ_API_KEY` on the staging Worker (no real AI call may leave staging). If the Worker config has the Workers AI binding, remove it for staging or protect the staging URL with Cloudflare Access (Zero Trust > Access > Applications, allow only your email), because the public site assistant is not part of the study gate for anonymous visitors.
4. Open the Worker URL. The home page should load.
*Why:* so that the real screens run against the practice database.

## E. Two fake participants (10 minutes)
1. On the staging site open `/rehabverse/register` twice (use two different private windows). Names "Synthetic A" and "Synthetic B", any phone numbers, any emails, a password. Tick consent. These create account requests.
2. Log in at `/admin/login` as the staging admin. Open `/admin/rehabverse`. In "Account requests" use **Enrol in the study** (not plain Approve) for each person: screening answers (age 18+, low back pain 4+ weeks, no red flags, English reader), the consent box (in person, written), and the baseline (RMDQ-24 questions and the 0 to 10 expectation).
3. The database picks the group from the hidden list. The first two enrolments land in different groups. The group is shown only to staff, on the participant's record.
*Why:* this is the real enrolment path. It also proves that enrolment is refused without a baseline.

## F. What to check and send back
Follow `STAGING_CHECKLIST.md`, sections B to G, with these concrete tasks:
1. Log in as each participant (phone width). Take screenshots of: home, study page, a daily programme day, the feedback form, the check-in. Do the same for the other participant. Send the pairs. The only allowed difference is the AI part; compare with `UI_DIFFERENCES.md`.
2. As admin, open each participant: patient record, session review (with the tick), history review, programme builder. Screenshot both.
3. Role test: log in as participant A and try to open `/admin` and another participant's page (must be refused). Log out and try the admin page (must redirect to login).
4. Therapist timer: open a daily review for 2 minutes with the tab visible, then leave it idle 3 minutes. Tell the developer both times. The study timer shown to staff must count about 2 minutes, not 5.
5. In `/rehabverse/me/study` as a participant: withdrawal (AI only) works with a reason of 5+ characters.

## G. Still not possible until later (stays CANNOT TELL)
Real AI behaviour (needs the dated model id), encryption at rest and backup retention (only the owner can read them in Supabase settings), who holds the keys, the stop-rule thresholds, the key holder.

## H. When staging is finished
Revoke the Supabase access token "claude-staging" (Account > Access Tokens) and remove any production key saved in the environment settings. Then send the results to Dr. Raza and the owner for approval. Only after written approval: production backup (PRODUCTION_STEPS.md step 0), then the migrations, then the merge.
