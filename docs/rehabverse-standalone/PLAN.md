# RehabVerse standalone — plan and status

Goal: RehabVerse as its own product — own Cloudflare account/Worker, own Supabase project, own domain (later). Only RehabVerse lives there. Everything free.
The PNA site (physionexusacademy.com) and its production Supabase are **not touched**. The research design (Group A AI / Group B no AI, consent, database) is **not changed**.

## How it works (same code, a build switch)

`REHABVERSE_ONLY=1` makes the build keep only RehabVerse. A normal PNA build never sets it and is unchanged.

| Piece | File |
|---|---|
| Moves every non-RehabVerse page/API out for the build only, swaps in a lean layout, then puts everything back | `scripts/rehabverse-only.mjs` (+ templates in `scripts/rehabverse-only/`) |
| Home page `/` shows RehabVerse; PNA redirects off; noindex headers | `next.config.js` (all behind `REHABVERSE_ONLY`) |
| Build command for the switch | `open-next.config.ts` |
| Own Worker entry (noindex, reminders only with its own Supabase) | `custom-worker-rehabverse.ts` |
| Own Worker config (name `rehabverse`, workers.dev, no routes) | `wrangler.rehabverse.jsonc` |
| Own deploy workflow (skips itself, green, until the `RV_*` secrets exist) | `.github/workflows/deploy-rehabverse-standalone.yml` |

Stays: `/rehabverse/**`, `/healthacon/**`, `/rehab-games/**`, `/health-calculators/posture/**`, `/admin/login` + `/admin/rehabverse/**` (a small clinician shell, no PNA sections), `/api/rehabverse`, `/api/reminders`, `/api/whatsapp`, `/legal/**`. Everything else is 404. The camera Permissions-Policy rules are untouched (checked live below).
Static data of PNA (lessons, manual therapy, conditions, question banks...) is removed from the built assets (`prune-assets`).

Checked locally on the real build: home 200, `/learn` `/conditions` `/api/daily-challenge/status` 404, `/admin` -> login, `X-Robots-Tag: noindex, nofollow` everywhere, camera allowed only on `/healthacon`, `/rehab-games`, `/health-calculators/posture`, `/rehabverse/me`. Worker upload about 1.7 MiB gzip (limit 3 MiB), 542 static files.

## Open points (need the owner)
1. **Branding**: RehabVerse pages still say "Physio Nexus Academy / PNA RehabVerse" in places. Decide the standalone name before the domain.
2. Domain: buy later; until then `https://rehabverse.<cloudflare-account>.workers.dev` (free).

## Supabase (step 3 — nothing is applied without the owner's approval in chat)
- Base tables `profiles` and `is_admin()` come from `supabase/schema.sql`, not from the migrations: the bundle must include a minimal version of them.
- 25 `rehab_*` / `rehabverse` migrations (20261114 ... 20261219). `20261207_rehab_whatsapp` reads `pna_reminder_log` (from `leagues_and_reminders`), so the reminder tables/functions (`pna_reminders_claim`, `pna_reminders_finish`, `pna_job_runs`) are needed too, without leagues/daily-challenge parts.
- Plan: build one ordered `supabase/rehabverse-standalone/bundle.sql`, test it on a scratch Postgres, show the owner, apply only after approval, to the NEW project only (never `oabckudgmzbbbbhkeolk`).

## Secrets checklist (step 4) — GitHub Actions secrets, names as in the workflow
Required: `RV_CLOUDFLARE_API_TOKEN`, `RV_CLOUDFLARE_ACCOUNT_ID`, `RV_SUPABASE_URL`, `RV_SUPABASE_ANON_KEY`, `RV_SUPABASE_SERVICE_ROLE_KEY`.
Optional (feature stays off without it): `RV_RESEND_API_KEY` + `RV_RESEND_FROM_EMAIL` (e-mails, reminders), `RV_ANTHROPIC_API_KEY` / `RV_GROQ_API_KEY` (AI chat; free fallback chain works without), `RV_WHATSAPP_TOKEN`, `RV_WHATSAPP_PHONE_NUMBER_ID`, `RV_WHATSAPP_APP_SECRET`, `RV_WHATSAPP_VERIFY_TOKEN`.
Repository variables (not secret): `RV_SITE_URL` (the workers.dev link, later the domain), `RV_INDEXABLE` (empty = hidden from Google; `1` = allow).

## Admin bootstrap (step 6)
1. Register in the new site, confirm. 2. In the new Supabase SQL editor give that user the admin role (the same statement as `supabase/creating-first-admin.md`, run on the NEW project). 3. Sign in at `/admin/login`. Therapist accounts are then approved from `/admin/rehabverse`.

## Smoke test after the first deploy
`/` loads RehabVerse - `/rehabverse/library` - `/rehabverse/register` and sign-in - `/admin/login` - therapist sees the request, approves - patient completes intake - day screen opens - camera opens on `/rehabverse/me/...` - `/learn` is 404 - response has noindex - Group A shows AI, Group B does not.

## Switching to the real domain later
Buy the domain in Cloudflare (or add it to the account) -> add `"routes": [{ "pattern": "yourdomain.com", "custom_domain": true }]` to `wrangler.rehabverse.jsonc` -> set variables `RV_SITE_URL=https://yourdomain.com` and `RV_INDEXABLE=1` -> in Supabase Auth set Site URL and redirect URLs to the domain -> redeploy.

## Revision (relayed from another session, NOT yet confirmed by the owner in this chat)
The original RehabVerse stays on physionexusacademy.com. The standalone copy would be a **duplicate handed to another physiotherapist** for her own, independent research on **women's health**. If the owner confirms, the plan changes like this:

1. **Hand-over form — recommendation: a separate repository she owns**, made by an export script (`scripts/export-rehabverse-standalone.mjs`) that copies only RehabVerse files from this repo into a clean folder. She then never sees PNA's other content, and this repo stays unchanged. The `REHABVERSE_ONLY` switch built in PR #534 is the engine the export reuses; it stays harmless for PNA.
2. **Women's-health-first front:** home and start flow = the women's pathway (`women-intake.ts`, `WomenIntake`, `/healthacon` and its learn cards, pelvic-floor games, women templates, `rehab_women_logs` + `rehab_log_women`, women AI safety blocks). To decide with the owner: which non-women regions (neck, back ...) stay as a supporting library.
3. **Neutral branding:** one config file for the product name; no PNA name, logo or links. Every place PNA branding appears will be listed first (audit step).
4. **Research:** her own ethics approval and consent text. Research room switch OFF/unregistered by default; PNA's trial registration, Group A/B config and TRIAL_CONFIG are not carried over; she registers her own AI config and supervisor.
5. **Kept rules:** AI is only an assistant; the therapist diagnoses and writes the next-day programme; patients are never asked to count leaks or pads; the product says women's content is **not yet clinician-reviewed** until her reviewer signs off.
6. **Everything separate and free:** her own Cloudflare account, Supabase project, domain, AI keys and admin account. Nothing from PNA's data; PNA's production Supabase is never touched; no migration without the owner's approval in chat.

## Confirmed by the owner (2026-12-19): separate repo, women-first, merge allowed
Export design (next work, in order):
1. `scripts/export-rehabverse-standalone.mjs <target-dir>`: copies only the RehabVerse folders (list in `scripts/rehabverse-only.mjs`) plus the shared libs they import, rewrites branding from one `product.config.ts` (name, short name, support e-mail, site URL), writes a clean `package.json`, `wrangler.jsonc`, workflow and README. PNA repo is never changed by it.
2. Women-first front: `/` -> women's pathway (`WomenIntake`), `/healthacon` kept as the learn area; the other body regions stay as a supporting library (owner/friend decides which).
3. Research room OFF by default, no PNA trial registration / Group A-B / TRIAL_CONFIG; notice "women's content not yet clinician-reviewed" until her reviewer signs off.
4. Clean database bundle for HER Supabase project (applied only after the owner approves in chat).
5. New **private** GitHub repo under the owner's account, created only after the export is tested locally.
Branding audit: `BRANDING_AUDIT.md` (every file that mentions PNA).
Needed from the owner/friend: the placeholder product name, and which non-women regions stay.
