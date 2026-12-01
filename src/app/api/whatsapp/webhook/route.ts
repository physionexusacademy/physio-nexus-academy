import { NextRequest, NextResponse } from "next/server";
import { callRpc, type ReminderEnv } from "@/lib/reminders/job";
import { incomingTexts, isStopMessage, sendWhatsAppText, STOP_REPLY, verifyWebhookSignature, type WhatsAppEnv } from "@/lib/rehabverse/whatsapp";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Meta's WhatsApp webhook for the clinic's number.
 *  - GET is Meta's one-time check when the webhook is saved: it must echo `hub.challenge` when the verify token matches.
 *  - POST carries replies and delivery notices, signed by Meta with the app secret (a call without a valid signature is refused). A reply of STOP (or "band") switches the
 *    WhatsApp updates off for that number and is answered once. Everything else is ignored, and nothing from a message is stored.
 */
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const expected = process.env.WHATSAPP_VERIFY_TOKEN;
  if (expected && q.get("hub.mode") === "subscribe" && q.get("hub.verify_token") === expected) return new NextResponse(q.get("hub.challenge") ?? "", { status: 200, headers });
  return new NextResponse("Forbidden", { status: 403, headers });
}

export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (!(await verifyWebhookSignature(raw, request.headers.get("x-hub-signature-256"), process.env.WHATSAPP_APP_SECRET))) return new NextResponse("Unauthorized", { status: 401, headers });
  let body: unknown = null;
  try { body = JSON.parse(raw); } catch { return new NextResponse("Bad request", { status: 400, headers }); }
  for (const message of incomingTexts(body)) {
    if (!isStopMessage(message.text)) continue;
    try {
      await callRpc(process.env as ReminderEnv, "rehab_whatsapp_optout", { p_digits: message.from });
      await sendWhatsAppText(process.env as WhatsAppEnv, message.from, STOP_REPLY);
    } catch (error) {
      console.error("WhatsApp STOP handling failed:", error);
    }
  }
  return NextResponse.json({ ok: true }, { headers });
}
