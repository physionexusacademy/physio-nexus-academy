# RehabVerse WhatsApp updates: setup (Meta WhatsApp Cloud API)

Patients who signed up with a phone number get a WhatsApp message for every update (account approved or declined, programme ready, next day open, paused, stopped, completed),
**only if they ticked "WhatsApp me updates"** (at sign-up, or later in their follow-up card). The message says that something changed and links to the sign-in. It never holds
symptoms, scores or notes. A reply of STOP (or "band") switches it off. Without the credentials below nothing is sent, and e-mail works as before.

## What the code does
- `supabase/migrations/20261207120000_rehab_whatsapp.sql` — the patient's choice (`whatsapp_optin`, off by default) and the functions around it.
- `src/lib/rehabverse/whatsapp.ts` — the sender (one approved template, two fill-ins: first name + one short line) and the webhook helpers.
- `src/lib/rehabverse/notify.ts` — every existing clinician action that e-mailed the patient now also sends the WhatsApp message (independent of e-mail).
- `src/app/api/whatsapp/webhook/route.ts` — Meta's webhook: its one-time check, signed replies, STOP.
- The admin screen still has "Tell them on WhatsApp" as the fallback.

## What the clinic does on Meta's side (once)
1. https://developers.facebook.com → **Create app** → type **Business** → add the **WhatsApp** product, and link (or create) a **WhatsApp Business Account**.
2. In **WhatsApp Manager** add the clinic's number (a number that is not already used in the normal WhatsApp app, or migrate it) and verify it by SMS or call.
   Do **Business verification** (Business settings → Security centre) to raise the sending limit.
3. **Permanent token:** Business settings → Users → **System users** → add one (Admin) → *Add assets* (the app and the WhatsApp account, full control) → **Generate token** with
   `whatsapp_business_messaging` and `whatsapp_business_management`, expiry **Never**. This is `WHATSAPP_TOKEN`.
4. **Phone number ID:** WhatsApp → API setup → "Phone number ID". This is `WHATSAPP_PHONE_NUMBER_ID`.
5. **App secret:** App settings → Basic → App secret. This is `WHATSAPP_APP_SECRET`.
6. **Template** (WhatsApp Manager → Message templates → Create): category **Utility**, name `rehabverse_update`, language **English**, body exactly:

   ```
   Hello {{1}}, an update from Physio Nexus Academy RehabVerse: {{2}} Sign in to see it: https://physionexusacademy.com/rehabverse/me . Reply STOP to stop these messages.
   ```
   Samples: `{{1}}` = `Ali`, `{{2}}` = `Your physiotherapist has opened your next day.` Approval usually takes minutes to two days.
   (The Roman Urdu lines go in the same `{{2}}`; the template language only labels it.)
7. Choose any random string for `WHATSAPP_VERIFY_TOKEN` (for example 24 random letters and digits).

## Where the credentials go (GitHub → the Worker)
GitHub repository → Settings → Secrets and variables → Actions → New repository secret, one each:
`WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`
(optional: `WHATSAPP_TEMPLATE_NAME` if the template has another name, `WHATSAPP_TEMPLATE_LANG` if it is not `en`).
The next deploy copies them into the Worker as secrets. They are never in the build or the browser. Then:

7. Meta → WhatsApp → **Configuration → Webhook**: Callback URL `https://physionexusacademy.com/api/whatsapp/webhook`, Verify token = your `WHATSAPP_VERIFY_TOKEN`,
   **Verify and save**, then subscribe to the **messages** field. (Do this only after the deploy that carries the secrets.)

## Test
Register a test patient with your own number and tick the box → approve it in the admin → the WhatsApp message arrives. Reply STOP → you get the confirmation, and the follow-up card
shows the box unticked.

## Costs and limits
Meta charges for business-started (template) messages by country and category; replies inside 24 hours of the person's own message are free of that charge. Check Meta's current
price list for Pakistan. A new number starts with a low daily limit that rises with use and Business verification.
