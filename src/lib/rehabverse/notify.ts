import "server-only";
import { getPatient, rpc } from "./api";
import { sendWhatsAppTemplate, type WhatsAppEnv } from "./whatsapp";

/**
 * E-mails to a patient about their own programme. They are deliberately plain: they say that something
 * changed and link to the dashboard. They never contain symptoms, scores, notes or the clinician's
 * message — those stay behind the patient's login.
 *
 * The same update also goes to the patient's WhatsApp, when they ticked "WhatsApp me updates" and the clinic's WhatsApp Business credentials are set (see whatsapp.ts).
 * Each channel is independent: a missing e-mail address, a missing key or a failure on one never stops the other, or the clinician's action.
 */
export type PatientEmailKind = "account_approved" | "account_declined" | "programme_ready" | "next_day_ready" | "paused" | "stopped" | "completed" | "day_opened";

const FROM_EMAIL = "Physio Nexus Academy <notifications@physionexusacademy.com>";

const COPY: Record<PatientEmailKind, { en: [string, string]; ru: [string, string] }> = {
  account_approved: {
    en: ["Your RehabVerse account is approved", "Good news: your account is approved. Sign in and fill in the short assessment form, so your physiotherapist can make your exercise plan."],
    ru: ["Aap ka RehabVerse account approve ho gaya", "Khushkhabri: aap ka account approve ho gaya hai. Sign in karein aur chhota sa assessment form bharein, taake aap ke physiotherapist aap ka exercise plan bana sakein."],
  },
  account_declined: {
    en: ["About your RehabVerse account request", "We could not approve your account request this time. Please contact Physio Nexus Academy if you have any questions."],
    ru: ["Aap ki RehabVerse account request ke baare mein", "Is dafa aap ki account request approve nahi ho saki. Koi sawal ho to Physio Nexus Academy se rabta karein."],
  },
  programme_ready: {
    en: ["Your RehabVerse programme is ready", "Your physiotherapist has approved your programme. Day 1 is open — sign in to see today's exercises."],
    ru: ["Aap ka RehabVerse programme tayyar hai", "Aap ke physiotherapist ne aap ka programme approve kar diya hai. Din 1 khul gaya hai — aaj ki exercises dekhne ke liye sign in karein."],
  },
  next_day_ready: {
    en: ["Your next RehabVerse day is open", "Your physiotherapist reviewed your feedback and opened your next day. Sign in to continue."],
    ru: ["Aap ka agla RehabVerse din khul gaya", "Aap ke physiotherapist ne aap ka feedback dekh kar agla din khol diya hai. Jaari rakhne ke liye sign in karein."],
  },
  day_opened: {
    en: ["A RehabVerse day was opened for you", "Your physiotherapist opened your next day. Sign in to continue."],
    ru: ["Aap ke liye RehabVerse ka din khola gaya", "Aap ke physiotherapist ne aap ka agla din khol diya hai. Jaari rakhne ke liye sign in karein."],
  },
  paused: {
    en: ["An update on your RehabVerse programme", "Your physiotherapist has paused your programme for now. Please sign in to read their message, and do not continue the exercises until they say so."],
    ru: ["Aap ke RehabVerse programme ka update", "Aap ke physiotherapist ne filhal aap ka programme pause kar diya hai. Unka paigham parhne ke liye sign in karein, aur unke kehne tak exercises jaari na rakhein."],
  },
  stopped: {
    en: ["An update on your RehabVerse programme", "Your physiotherapist has stopped this programme. Please sign in to read their message or contact the clinic."],
    ru: ["Aap ke RehabVerse programme ka update", "Aap ke physiotherapist ne ye programme rok diya hai. Paigham parhne ke liye sign in karein ya clinic se rabta karein."],
  },
  completed: {
    en: ["You completed your RehabVerse programme", "Well done — your programme is complete. Sign in to see your progress."],
    ru: ["Aap ne apna RehabVerse programme mukammal kar liya", "Shabash — aap ka programme mukammal ho gaya. Apni progress dekhne ke liye sign in karein."],
  },
};

async function emailOnly(patientId: string, kind: PatientEmailKind): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;
  try {
    const record = await getPatient(patientId);
    const to = record.patient.email;
    if (!to) return;
    const lang = record.patient.preferred_language === "en" ? "en" : "ru";
    const [subject, line] = COPY[kind][lang];
    const first = record.patient.full_name.split(" ")[0];
    const origin = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://physionexusacademy.com").replace(/\/$/, "");
    const text = [
      lang === "ru" ? `Assalam-o-alaikum ${first},` : `Hello ${first},`,
      "",
      line,
      "",
      `${origin}/rehabverse/me`,
      "",
      lang === "ru"
        ? "Ye email is liye aayi ke aap ka Physio Nexus Academy ka RehabVerse account hai. Is mein aap ki sehat ki koi tafseel nahi hoti. Emergency mein apna local emergency number milayein."
        : "You are receiving this because you have a RehabVerse account at Physio Nexus Academy. It never contains your health details. In an emergency, call your local emergency number.",
    ].join("\n");
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM_EMAIL, to: [to], subject, text }),
    });
    if (!response.ok) console.error("RehabVerse patient email failed:", response.status);
  } catch (error) {
    console.error("RehabVerse patient email error:", error);
  }
}

async function whatsappOnly(patientId: string, kind: PatientEmailKind): Promise<void> {
  const env = process.env as WhatsAppEnv;
  if (!env.WHATSAPP_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) return;
  try {
    const target = await rpc<{ phone: string | null; optin: boolean; language: string | null; first_name: string | null }>("rehab_admin_whatsapp_target", { p_patient_id: patientId });
    if (!target.optin || !target.phone) return;
    const [, line] = COPY[kind][target.language === "en" ? "en" : "ru"];
    const result = await sendWhatsAppTemplate(env, { phone: target.phone, params: [target.first_name || "", line] });
    if (!result.sent && result.reason === "failed") console.error("RehabVerse WhatsApp failed:", result.status ?? "network");
  } catch (error) {
    console.error("RehabVerse WhatsApp error:", error);
  }
}

/** Tells the patient about the change: by e-mail and by WhatsApp, each only when it applies. Never throws. */
export async function emailPatient(patientId: string, kind: PatientEmailKind): Promise<void> {
  await Promise.all([emailOnly(patientId, kind), whatsappOnly(patientId, kind)]);
}
