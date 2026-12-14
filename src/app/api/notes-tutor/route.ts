import { gateAi } from "@/lib/rehabverse/ai-gate";
import { callChat, modelChain } from "@/lib/rehabverse/ai/model";
import type { ChatMessage } from "@/lib/rehabverse/ai/prompts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestWindows = new Map<string, { startedAt: number; count: number }>();
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT = 15;
const MAX_TEXT = 3600;

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });

function limited(request: Request) {
  const key = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const now = Date.now();
  const current = requestWindows.get(key);
  if (!current || now - current.startedAt > RATE_WINDOW_MS) {
    requestWindows.set(key, { startedAt: now, count: 1 });
    return false;
  }
  current.count += 1;
  return current.count > RATE_LIMIT;
}

const DEPTH: Record<number, string> = {
  1: "Explain it simply, like to a first-year student. 5 to 7 short sentences.",
  2: "Explain it in detail: what it is, why it happens, how it works, and one clinical example. 10 to 14 short sentences.",
  3: "Explain it in great depth: the mechanism step by step, the reasoning behind each step, common exam traps, clinical relevance for a physiotherapist and a short memory trick. 16 to 22 short sentences.",
};

type Mode = "explain" | "summary" | "quiz";

const MODE_RULE: Record<Mode, string> = {
  explain: "",
  summary: "Instead of a full explanation, give a short spoken summary of the notes in 6 to 8 short sentences: the main idea, the key points and the one thing to remember.",
  quiz: "Instead of explaining, write exactly 3 short exam-style questions about the notes, each followed by its short correct answer. Use exactly this format and nothing else, with each on its own line: Q: question text, then A: answer text. Do not number them. Keep the letters Q: and A: exactly as written, in English.",
};

function buildMessages(input: { text: string; lang: "en" | "ur" | "ud"; depth: number; extra: string; mode: Mode }): ChatMessage[] {
  const language = input.lang === "ud"
    ? "Write in Urdu script (اردو), in natural spoken Pakistani Urdu, the way a friendly Pakistani teacher talks in a classroom. Use easy everyday words, not heavy literary Persian or Arabic words. Write medical terms the way Pakistanis say them, in Urdu script (for example ڈسک، نرو، لیگامنٹ), so a voice can read them smoothly. End sentences with ۔ and questions with ؟."
    : input.lang === "ur"
    ? "Write in plain Roman Urdu (Urdu written in English letters), the way a friendly teacher speaks in Pakistan. Keep medical terms in English. Use easy everyday words, no hard or bookish Urdu."
    : "Write in plain, simple English.";
  const system = [
    "You are a patient physiotherapy teacher. A student gives you a section of their own notes. Explain it so they truly understand it.",
    language,
    input.mode === "explain" ? DEPTH[input.depth] ?? DEPTH[2] : MODE_RULE[input.mode],
    "Write short spoken sentences, one idea per sentence, because the answer will be read aloud. Use no bullet points, no markdown, no headings, no tables and no emojis.",
    "Stay faithful to the notes. You may add standard textbook explanation to make the idea clear, but do not invent numbers, doses or claims that are not standard. If something in the notes looks wrong or unclear, say so gently in one sentence.",
    "Never give a diagnosis or treatment for a particular person. This is for learning only.",
  ].join(" ");
  const user = `Notes section:\n"""\n${input.text}\n"""\n${input.extra ? `The student asks: ${input.extra}\n` : ""}${input.mode === "explain" ? "Now explain it." : input.mode === "summary" ? "Now summarise it." : "Now write the questions."}`;
  return [{ role: "system", content: system }, { role: "user", content: user }];
}

export async function POST(request: Request) {
  if (!(await gateAi("public_assistant", "/api/notes-tutor")).allowed) return json({ error: "This tool is not available here." }, 403);
  if (limited(request)) return json({ error: "Too many requests. Please wait a minute and try again." }, 429);
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "Please send some notes." }, 400);
  }
  const body = (typeof payload === "object" && payload !== null ? payload : {}) as { text?: unknown; lang?: unknown; depth?: unknown; extra?: unknown; mode?: unknown };
  const text = typeof body.text === "string" ? body.text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ").trim() : "";
  if (text.length < 20) return json({ error: "This section is too short to explain." }, 400);
  const depth = body.depth === 1 || body.depth === 3 ? body.depth : 2;
  const lang = body.lang === "ur" ? "ur" : body.lang === "ud" ? "ud" : "en";
  const extra = typeof body.extra === "string" ? body.extra.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 300) : "";
  const mode: Mode = body.mode === "summary" || body.mode === "quiz" ? body.mode : "explain";
  const models = modelChain();
  if (!models.length) return json({ error: "The explainer is not set up yet." }, 503);
  const answer = await callChat(buildMessages({ text: text.slice(0, MAX_TEXT), lang, depth, extra, mode }), {
    models,
    maxTokens: mode === "quiz" ? 700 : mode === "summary" ? 520 : depth === 3 ? 1400 : depth === 2 ? 900 : 520,
    temperature: 0.4,
    timeoutMs: 25000,
  });
  if (!answer) return json({ error: "The explainer did not answer. Please try again in a moment." }, 503);
  return json({ explanation: answer.text.replace(/[*#`>]/g, "").replace(/_/g, " ").trim() });
}
