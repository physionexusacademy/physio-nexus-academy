# Changing the AI (model or provider) in the trial: the procedure

The platform is built so that the AI can be changed later (for example add Claude after starting on Groq, or the other way round) **without** touching the rest of the app. What it will not allow is a *silent* change: every change is a new numbered version with a written reason, and until that version is registered the study AI is off.

## What is one-line and what is protected
* The choice is one line: `ACTIVE_AI_PROFILE` in `src/lib/rehabverse/ai/trial-config.ts` (`"claude"` or `"groq"`). Each profile holds its provider, exact model id and its own settings. A third provider (for example Cloudflare's own models) is another entry in `AI_PROFILES`.
* The model id routes the call: `claude-…` to Anthropic, `groq:…` to Groq, `@cf/…` to Cloudflare. Nothing else in the app needs to change.
* Protected: the code's configuration must equal the version registered in the database (provider, model id, settings, hash of every prompt and guard file). If not, the gate refuses every study AI call and logs it. Every AI turn stores the version and hash it ran on, so each conversation can be traced to the exact AI.

## Decided plan (owner, 2026-12-04)
The site's AI stays on Groq now (the study is not running). Before recruiting starts the study AI moves to **Claude Haiku** and stays there for the whole study. The "after recruiting has started" section below is the emergency route only (for example if the provider retires the model), not the plan.

## Before recruiting starts (free to change)
1. Change `ACTIVE_AI_PROFILE` (and, for Claude, put the exact dated id into `AI_PROFILES.claude.modelId`).
2. `npm run validate:ai-config` (must pass; it fails on a placeholder, an alias such as "latest", or an id of the wrong provider).
3. Research Room > AI configuration > register version 1 with the reason.

## After recruiting has started (allowed, but it is a recorded event)
Changing the AI while participants are enrolled changes the intervention, so decide it with Dr. Raza and the statistician first. The mechanics:
1. Edit `ACTIVE_AI_PROFILE` (or the model id) **and raise `version` by 1** in `TRIAL_AI_CONFIG`.
2. Run `node --experimental-strip-types scripts/ai-config-hashes.ts --write` if a prompt or guard file changed, then `npm run validate:ai-config`.
3. Test on staging (STAGING_CHECKLIST.md section C), including that a Group B participant is still refused.
4. Deploy the code **and** register the new version in the Research Room with the reason in the same session. The database records `while_recruiting = true` in the audit trail.
5. Between deploy and registration the study AI is off for everyone (fails closed). Plan it for a quiet time.
6. Tell the statistician the date and version: conversations before and after are different AI versions. Every AI turn stores its version and hash in the database (`rehab_ai_conversations`), and each registration has a date (`rehab_ai_config_log`). **Gap:** the coded export for the analyst (`rehab_keyholder_export`) does NOT yet carry the AI version per participant, so for now the analyst would have to ask the developer for a version list. Adding it needs a change to migration 4 (a new column in the export): listed in OPEN_ITEMS.md row 1c, not done without the owner's decision.

## Things that differ between providers (check before switching)
* **Settings**: Anthropic rejects `temperature` (null); Groq accepts it (0.4 written out). Each profile has its own.
* **Model id stability**: Anthropic gives dated ids. Groq publishes only the plain id (no dated version) and retires models with notice (see Groq's deprecation page; `llama-3.3-70b-versatile` was retired on 2026-08-16). Record this as a limitation if Groq is used, and watch the deprecation page during the study.
* **Behaviour**: the same prompts may read differently on another model (tone, Roman Urdu, JSON format). The guards (safety and reply checks) are code and apply to every provider; run the synthetic conversations of `/api/rehabverse/ai/selftest` (admin only) on the new model first.
* **Cost and keys**: Claude needs `ANTHROPIC_API_KEY`, Groq needs `GROQ_API_KEY` on the Worker. Never put these keys on staging.
* **Consent text**: the provider name in the consent and chat notices is taken from the frozen configuration, so it follows the change; check that the participant information sheet still matches (OPEN_ITEMS row 7).

## Not a procedure, but a rule
No fallback to another model during the trial: if the frozen model does not answer, the participant gets the scripted questions, not a different AI.
