import fs from "node:fs";
import { createHmac } from "node:crypto";
import { cleanParam, incomingTexts, isStopMessage, normalizeWhatsAppNumber, sendWhatsAppTemplate, sendWhatsAppText, templateBody, verifyWebhookSignature } from "../src/lib/rehabverse/whatsapp.ts";

/**
 * RehabVerse WhatsApp updates: numbers are normalised, only the approved template with a name and one short line is sent, nothing is sent without the clinic's credentials or the
 * patient's tick, a webhook call must carry Meta's signature, STOP switches it off, and the secrets stay in the Worker.
 */
const read = (f: string) => fs.readFileSync(f, "utf8");
let checks = 0;
const failures: string[] = [];
const ok = (c: unknown, m: string) => { checks++; if (!c) failures.push(m); };

// numbers
const n = normalizeWhatsAppNumber;
ok(n("0300 1234567") === "923001234567", "0300 1234567 -> 923001234567");
ok(n("+92 300-1234567") === "923001234567", "+92 300-1234567 -> 923001234567");
ok(n("0092 300 1234567") === "923001234567", "0092… -> 92…");
ok(n("3001234567") === "923001234567", "a mobile without the 0 gets the country code");
ok(n("923001234567") === "923001234567", "a number already with 92 stays");
ok(n("+44 7700 900123") === "447700900123", "another country's number stays as written");
ok(n("12345") === null && n("") === null && n(null) === null && n("abcdef") === null, "a number that cannot be a mobile is refused");

// the message: a template, two fill-ins, no new lines
const body = templateBody("923001234567", "rehabverse_update", "en", ["Ali\n", "Your   programme\tis ready.\nSign in."]);
ok(body.type === "template" && body.template.name === "rehabverse_update" && body.messaging_product === "whatsapp", "the message is the approved template");
ok(body.template.components[0].parameters.length === 2 && body.template.components[0].parameters.every((p) => !/[\n\t]| {2}/.test(p.text)), "fill-ins hold no new lines, tabs or runs of spaces");
ok(cleanParam("x".repeat(900)).length === 600, "a fill-in is cut to a safe length");

// sending, with a fake network
const calls: { url: string; init: RequestInit }[] = [];
const fake = (status: number): typeof fetch => (async (url: string, init: RequestInit) => { calls.push({ url, init }); return new Response("{}", { status }); }) as unknown as typeof fetch;
const env = { WHATSAPP_TOKEN: "tok", WHATSAPP_PHONE_NUMBER_ID: "123" };
const run = async () => {
  ok((await sendWhatsAppTemplate({}, { phone: "03001234567", params: ["A", "b"] }, fake(200))).reason === "not_configured" && calls.length === 0, "without the clinic's credentials nothing is sent");
  ok((await sendWhatsAppTemplate(env, { phone: "12", params: ["A", "b"] }, fake(200))).reason === "bad_number" && calls.length === 0, "a bad number sends nothing");
  const sent = await sendWhatsAppTemplate(env, { phone: "0300 1234567", params: ["Ali", "Your programme is ready."] }, fake(200));
  ok(sent.sent && calls.length === 1 && calls[0].url === "https://graph.facebook.com/v21.0/123/messages", "a message goes to the Graph API of the clinic's number");
  ok((calls[0].init.headers as Record<string, string>).Authorization === "Bearer tok", "the token is sent as a bearer token");
  const sentBody = JSON.parse(String(calls[0].init.body));
  ok(sentBody.to === "923001234567", "the number is normalised before sending");
  ok(!(await sendWhatsAppTemplate(env, { phone: "0300 1234567", params: ["A", "b"] }, fake(400))).sent, "a refusal is reported, not thrown");
  const boom = (async () => { throw new Error("net"); }) as unknown as typeof fetch;
  ok((await sendWhatsAppTemplate(env, { phone: "0300 1234567", params: ["A", "b"] }, boom)).reason === "failed", "a network failure never throws");
  calls.length = 0;
  ok((await sendWhatsAppText(env, "0300 1234567", "ok", fake(200))).sent && JSON.parse(String(calls[0].init.body)).type === "text", "the STOP answer is a plain text message");

  // the webhook signature
  const secret = "app-secret", raw = '{"entry":[]}';
  const sig = "sha256=" + createHmac("sha256", secret).update(raw).digest("hex");
  ok(await verifyWebhookSignature(raw, sig, secret), "a call with Meta's signature is accepted");
  ok(!(await verifyWebhookSignature(raw + " ", sig, secret)), "a changed body is refused");
  ok(!(await verifyWebhookSignature(raw, sig, "other")), "a wrong secret is refused");
  ok(!(await verifyWebhookSignature(raw, null, secret)) && !(await verifyWebhookSignature(raw, sig, undefined)) && !(await verifyWebhookSignature(raw, "sha256=abc", secret)), "no signature, no secret, or a short signature is refused");

  // STOP and incoming messages
  for (const yes of ["STOP", " stop ", "Stop.", "unsubscribe", "Band", "band karo"]) ok(isStopMessage(yes), `"${yes}" means stop`);
  for (const no of ["please don't stop the exercises", "stop signs", "", "ok", "band hai wifi"]) ok(!isStopMessage(no), `"${no}" is not a stop`);
  const hook = { entry: [{ changes: [{ value: { messages: [{ from: "923001234567", type: "text", text: { body: "STOP" } }, { from: "92300", type: "image" }] , statuses: [{ id: "x" }] } }] }] };
  const texts = incomingTexts(hook);
  ok(texts.length === 1 && texts[0].from === "923001234567" && texts[0].text === "STOP", "only text messages are read from a webhook body");
  ok(incomingTexts(null).length === 0 && incomingTexts({}).length === 0 && incomingTexts("x").length === 0, "a strange body is ignored");

  // wiring
  const notify = read("src/lib/rehabverse/notify.ts");
  ok(/rehab_admin_whatsapp_target/.test(notify) && /if \(!target\.optin \|\| !target\.phone\) return;/.test(notify), "a message is sent only to a patient who ticked the box");
  ok(/Promise\.all\(\[emailOnly\(patientId, kind\), whatsappOnly\(patientId, kind\)\]\)/.test(notify), "e-mail and WhatsApp are independent");
  ok(/if \(!env\.WHATSAPP_TOKEN \|\| !env\.WHATSAPP_PHONE_NUMBER_ID\) return;/.test(notify), "no credentials, no call");
  ok(!/symptom|score|pain|note/i.test(notify.slice(notify.indexOf("whatsappOnly"))), "the WhatsApp text holds no health detail");
  const route = read("src/app/api/whatsapp/webhook/route.ts");
  ok(/verifyWebhookSignature/.test(route) && route.indexOf("verifyWebhookSignature") < route.indexOf("JSON.parse"), "the webhook checks the signature before reading the body");
  ok(/WHATSAPP_VERIFY_TOKEN/.test(route), "the webhook's verify token comes from a secret");
  const sql = read("supabase/migrations/20261207120000_rehab_whatsapp.sql");
  ok(/whatsapp_optin boolean not null default false/.test(sql), "nobody is opted in by default");
  ok(/grant execute on function public\.rehab_whatsapp_optout\(text\) to service_role/.test(sql) && /revoke all on function public\.rehab_whatsapp_optout\(text\), public\.rehab_admin_whatsapp_target\(uuid\) from authenticated/.test(sql), "the opt-out function is service_role only and the target lookup is staff only");
  ok(/rehab__require_admin\(\)/.test(sql), "the number lookup refuses anyone who is not staff");
  const flow = read(".github/workflows/deploy-cloudflare-production.yml");
  ok(/wrangler secret put WHATSAPP_TOKEN/.test(flow) && /wrangler secret put WHATSAPP_PHONE_NUMBER_ID/.test(flow), "the deploy puts the WhatsApp secrets in the Worker");
  const form = read("src/components/rehabverse/AuthForm.tsx");
  ok(/name="whatsapp"/.test(form) && !/name="whatsapp"[^>]*defaultChecked|name="whatsapp"[^>]*checked/.test(form), "the sign-up box is not ticked for the person");
  ok(/text\(form, "whatsapp"\) === "on"/.test(read("src/app/rehabverse/actions.ts")), "the sign-up only switches it on when the box was ticked");
  ok(/import "server-only"/.test(notify), "the sender runs on the server only");

  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log(`WhatsApp updates: ${checks} checks passed (numbers, template, opt-in only, signature, STOP, secrets in the Worker).`);
};
run();
