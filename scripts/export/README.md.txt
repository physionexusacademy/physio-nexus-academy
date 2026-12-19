# {{name}}

Guided home rehabilitation for women, led by a physiotherapist: a 3D female guide, exercises in English and simple Roman Urdu, a women's-health pathway,
daily feedback and a clinician area. The AI is only an assistant; the physiotherapist diagnoses and writes every day's programme.

Everything here runs on free tiers: Cloudflare Workers (the website), Supabase (database and sign-in), Cloudflare Workers AI (free AI chat), optional Resend / Claude / Groq / WhatsApp.

## Before launch (you must do these)
1. **Your own study, your own approval.** The research features are switched OFF. Get your ethics approval, write your consent text, register your own AI configuration and supervisor, then switch the research room on (Admin > Research room). Nothing from any earlier study is carried over.
2. **Clinician review.** The women's content is not clinician-reviewed yet and says so on every page (`src/components/ProductNotice.tsx`). Remove the notice only after your reviewer signs off.
3. **Your details.** Edit `product.config.json` (name, e-mail), `src/lib/site-config.ts` (phone / WhatsApp, address), the legal pages in `src/app/legal/`, and replace the icons in `public/icons/`.
4. **Domain.** `node scripts/set-domain.mjs https://your-domain` then set the `SITE_URL` variable; add `"routes": [{ "pattern": "your-domain", "custom_domain": true }]` to `wrangler.jsonc`; set the Supabase Auth Site URL.

## Accounts you need (all free)
- GitHub (this repository), Cloudflare (Workers), Supabase (one project). Optional: Resend (e-mail), Groq / Anthropic (AI chat; without them the free Cloudflare AI is used), Meta WhatsApp Cloud API.

## Secrets (GitHub > Settings > Secrets and variables > Actions)
Required: `CLOUDFLARE_API_TOKEN` (Workers edit), `CLOUDFLARE_ACCOUNT_ID`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
Optional: `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `ANTHROPIC_API_KEY`, `GROQ_API_KEY`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`.
Variables: `SITE_URL` (the workers.dev address, later your domain), `INDEXABLE` (empty = hidden from search engines; `1` = visible).

## Database
`supabase/bundle.sql` creates everything in an empty Supabase project (SQL editor > New query > paste > Run). If the editor struggles with the size, run the four files in `supabase/parts/` instead, in order (`part-1-of-4.sql` first). Run it once only.
Supabase settings (Authentication): **Providers > Email > turn "Confirm email" OFF** (accounts are approved by the clinic instead); **URL Configuration**: Site URL = your site address, Redirect URLs = that address followed by `/**`; turn on leaked-password protection.
Then make the first admin: register in the site, then run in the SQL editor
`update public.profiles set role = 'owner' where id = (select id from auth.users where email = 'YOU@EXAMPLE.COM');`

## First checks after deploy
Home loads - register and sign in - /admin/login works for the admin - a patient request appears for the therapist - the 3D guide and an exercise load - the camera opens only on camera pages - `npm run check:branding` passes.

## Commands
`npm install`, `npm run typecheck`, `npm run check:branding`, `npm run build` (OpenNext build: `npx opennextjs-cloudflare build`).
