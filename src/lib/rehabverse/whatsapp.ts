/**
 * WhatsApp updates for RehabVerse patients, through the clinic's WhatsApp Business account (Meta's Cloud API). Plain functions with no site imports, so they can be tested in node.
 *
 * What is sent: one approved TEMPLATE message ("rehabverse_update") with two fill-ins: the patient's first name and one short line about what changed (the same wording as the
 * e-mails). It never holds symptoms, scores, notes or the clinician's message: those stay behind the sign-in. Nothing is sent without the patient's own tick, and a reply of
 * STOP switches it off (see the webhook). A failure never disturbs the clinician's action: the admin screen still has its "Tell them on WhatsApp" button.
 */
export type WhatsAppEnv = {
  WHATSAPP_TOKEN?: string;
  WHATSAPP_PHONE_NUMBER_ID?: string;
  WHATSAPP_TEMPLATE_NAME?: string;
  WHATSAPP_TEMPLATE_LANG?: string;
  WHATSAPP_API_VERSION?: string;
};

export const WA_DEFAULT_TEMPLATE = "rehabverse_update";
export const WA_DEFAULT_LANG = "en";
const API_VERSION = "v21.0";

/** A phone number as WhatsApp wants it: digits only, with the country code. Pakistani numbers written 03xx… become 923xx…; null when it cannot be a mobile number. */
export function normalizeWhatsAppNumber(raw: string | null | undefined): string | null {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("0092")) d = d.slice(2);
  else if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("92")) { /* already with the country code */ }
  else if (d.startsWith("0")) d = "92" + d.slice(1);
  else if (d.length === 10 && d.startsWith("3")) d = "92" + d;
  return d.length >= 11 && d.length <= 15 ? d : null;
}

/** A template fill-in may not hold new lines, tabs or runs of spaces, and has a length limit. */
export function cleanParam(text: string, max = 600): string {
  return String(text).replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim().slice(0, max);
}

export function templateBody(to: string, name: string, lang: string, params: string[]) {
  return {
    messaging_product: "whatsapp",
    to,
    type: "template",
    template: { name, language: { code: lang }, components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text: cleanParam(text) })) }] },
  };
}

export type SendResult = { sent: boolean; reason?: "not_configured" | "bad_number" | "failed"; status?: number };

/** Sends the template. Never throws. Without the clinic's credentials, or with a number that cannot be a mobile, it does nothing. */
export async function sendWhatsAppTemplate(env: WhatsAppEnv, input: { phone: string | null | undefined; params: string[] }, doFetch: typeof fetch = fetch): Promise<SendResult> {
  const token = env.WHATSAPP_TOKEN, id = env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !id) return { sent: false, reason: "not_configured" };
  const to = normalizeWhatsAppNumber(input.phone);
  if (!to) return { sent: false, reason: "bad_number" };
  try {
    const response = await doFetch(`https://graph.facebook.com/${env.WHATSAPP_API_VERSION || API_VERSION}/${encodeURIComponent(id)}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(templateBody(to, env.WHATSAPP_TEMPLATE_NAME || WA_DEFAULT_TEMPLATE, env.WHATSAPP_TEMPLATE_LANG || WA_DEFAULT_LANG, input.params)),
    });
    return response.ok ? { sent: true, status: response.status } : { sent: false, reason: "failed", status: response.status };
  } catch {
    return { sent: false, reason: "failed" };
  }
}

/** Meta signs every webhook call: "sha256=" + HMAC-SHA256 of the raw body with the app secret. Compared in constant time. */
export async function verifyWebhookSignature(rawBody: string, header: string | null, appSecret: string | undefined): Promise<boolean> {
  if (!appSecret || !header || !header.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(appSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody)));
  const hex = Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
  const given = header.slice(7).toLowerCase();
  if (given.length !== hex.length) return false;
  let diff = 0;
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

/** A reply that means "stop sending me these": STOP, UNSUBSCRIBE, or the same in Roman Urdu ("band"). Only the whole short message counts, so a sentence that merely contains the word does not. */
export function isStopMessage(text: string | null | undefined): boolean {
  return /^\s*(stop|unsubscribe|cancel|band|band karo|band kar do|bas)\s*[.!]*\s*$/i.test(String(text ?? ""));
}

/** The senders of text messages in a webhook body: [{ from, text }]. Anything else (status updates, media) is ignored. */
export function incomingTexts(body: unknown): { from: string; text: string }[] {
  const out: { from: string; text: string }[] = [];
  const entries = (body as { entry?: { changes?: { value?: { messages?: { from?: string; type?: string; text?: { body?: string } }[] } }[] }[] } | null)?.entry ?? [];
  for (const entry of entries) for (const change of entry.changes ?? []) for (const m of change.value?.messages ?? []) {
    if (m.type === "text" && m.from && typeof m.text?.body === "string") out.push({ from: m.from, text: m.text.body });
  }
  return out;
}

/** A free-form text reply. WhatsApp allows it only within 24 hours of the person's own message, which is exactly when it is used (the answer to STOP). Never throws. */
export async function sendWhatsAppText(env: WhatsAppEnv, toRaw: string, body: string, doFetch: typeof fetch = fetch): Promise<SendResult> {
  const token = env.WHATSAPP_TOKEN, id = env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !id) return { sent: false, reason: "not_configured" };
  const to = normalizeWhatsAppNumber(toRaw);
  if (!to) return { sent: false, reason: "bad_number" };
  try {
    const response = await doFetch(`https://graph.facebook.com/${env.WHATSAPP_API_VERSION || API_VERSION}/${encodeURIComponent(id)}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body: cleanParam(body, 1000) } }),
    });
    return response.ok ? { sent: true, status: response.status } : { sent: false, reason: "failed", status: response.status };
  } catch {
    return { sent: false, reason: "failed" };
  }
}

export const STOP_REPLY = "Theek hai, ab RehabVerse ke WhatsApp updates band hain. / Okay, RehabVerse WhatsApp updates are now off. Dobara on karne ke liye RehabVerse mein sign in karein aur follow-up card mein tick karein.";
