/**
 * Optional "Gemini awaaz" for Notes Tutor. Runs only in the visitor's browser: their own Gemini key (kept in this browser, sent only to Google)
 * makes the speech, and finished audio is kept in IndexedDB so the same words are never made twice. Nothing here touches our Worker.
 */
const API = "https://generativelanguage.googleapis.com/v1beta";
export const KEY_STORE = "pna-notes-podcast-key"; // the same key the visitor may already have saved for the podcast page
export const GV_STORE = "pna-notes-tutor-gv-v1";
export const GEMINI_VOICES = ["Kore", "Aoede", "Leda", "Sulafat", "Puck", "Charon", "Orus", "Achird", "Zephyr", "Fenrir"];

export class GvError extends Error {
  constructor(msg: string, public status = 0) { super(msg); }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function rank(names: string[]): string[] {
  const ver = (n: string) => Number((n.match(/(\d+(?:\.\d+)?)/) ?? [])[1] ?? 0);
  const pre = (n: string) => /preview|exp/i.test(n);
  return [...names].sort((a, b) => Number(pre(a)) - Number(pre(b)) || ver(b) - ver(a) || a.localeCompare(b));
}

/** The speech models this key can use, newest stable first. */
export async function listTtsModels(key: string): Promise<string[]> {
  const res = await fetch(`${API}/models?pageSize=200`, { headers: { "x-goog-api-key": key } });
  const data = (await res.json().catch(() => ({}))) as { models?: { name: string; supportedGenerationMethods?: string[] }[]; error?: { message?: string } };
  if (!res.ok) throw new GvError(data.error?.message?.slice(0, 160) ?? "Key check nahi ho saki.", res.status);
  const ok = (data.models ?? []).filter((m) => m.supportedGenerationMethods?.includes("generateContent")).map((m) => m.name.replace(/^models\//, "")).filter((n) => /tts/i.test(n));
  return rank(ok.filter((n) => !/lite/i.test(n))).concat(rank(ok.filter((n) => /lite/i.test(n))));
}

type Reply = { candidates?: { content?: { parts?: { inlineData?: { data: string; mimeType?: string } }[] } }[]; error?: { message?: string } };

async function call(key: string, model: string, text: string, voice: string, retry = 1): Promise<{ pcm: Uint8Array; rate: number }> {
  for (let attempt = 0; ; attempt++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 60000);
    let res: Response;
    try {
      res = await fetch(`${API}/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ contents: [{ parts: [{ text }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } }),
        signal: ctl.signal,
      });
    } catch {
      clearTimeout(timer);
      if (attempt < retry) continue;
      throw new GvError("Google ne der tak jawab nahi diya.", 0);
    }
    clearTimeout(timer);
    const data = (await res.json().catch(() => ({}))) as Reply;
    if (res.ok) {
      const inline = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
      if (!inline?.data) throw new GvError("Google ne awaaz wapas nahi bheji.", 0);
      return { pcm: Uint8Array.from(atob(inline.data), (c) => c.charCodeAt(0)), rate: Number((inline.mimeType?.match(/rate=(\d+)/) ?? [])[1] ?? 24000) };
    }
    const msg = data.error?.message ?? `Google ne jawab nahi diya (${res.status}).`;
    if (res.status === 429) {
      const secs = Number((msg.match(/retry in ([\d.]+)s/i) ?? [])[1] ?? 99);
      if (attempt < retry && secs <= 25) { await wait(Math.max(4, secs) * 1000); continue; }
    }
    throw new GvError(msg.slice(0, 200), res.status);
  }
}

function wav(pcm: Uint8Array, rate: number): Blob {
  const h = new ArrayBuffer(44);
  const v = new DataView(h);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + pcm.length, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, pcm.length, true);
  return new Blob([h, pcm.buffer as ArrayBuffer], { type: "audio/wav" });
}

const db = () => new Promise<IDBDatabase>((res, rej) => {
  const r = indexedDB.open("pna-notes-tutor-voice", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("a");
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
async function idbGet(k: string): Promise<Blob | undefined> {
  try { const d = await db(); return await new Promise((res) => { const q = d.transaction("a").objectStore("a").get(k); q.onsuccess = () => res(q.result as Blob | undefined); q.onerror = () => res(undefined); }); } catch { return undefined; }
}
async function idbPut(k: string, b: Blob) {
  try { const d = await db(); await new Promise<void>((res) => { const tx = d.transaction("a", "readwrite"); tx.objectStore("a").put(b, k); tx.oncomplete = () => res(); tx.onerror = () => res(); }); } catch { /* cache is optional */ }
}

const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

const STYLE: Record<"en" | "ur" | "ud", string> = {
  ud: "Say this in a warm, natural, fluent Pakistani Urdu voice, like a kind Pakistani teacher explaining to a student",
  ur: "Say this in a warm, natural voice with a Pakistani accent, like a kind Pakistani teacher explaining to a student",
  en: "Say this in a warm, natural, clear voice with a Pakistani accent, like a kind teacher explaining to a student",
};

/** Speech for one piece of text: from the browser cache if it was made before, else from Gemini (trying each speech model the key has). */
export async function gvAudio(key: string, models: string[], preferred: string, voice: string, lang: "en" | "ur" | "ud", text: string): Promise<{ blob: Blob; model: string }> {
  const ck = `${lang}|${voice}|${hash(text)}|${text.length}`;
  const hit = await idbGet(ck);
  if (hit) return { blob: hit, model: preferred };
  const order = [preferred, ...models.filter((m) => m !== preferred)].filter(Boolean);
  let last: GvError | null = null;
  for (const model of order) {
    try {
      const r = await call(key, model, `${STYLE[lang]}: ${text}`, voice);
      const blob = wav(r.pcm, r.rate);
      void idbPut(ck, blob);
      return { blob, model };
    } catch (e) {
      last = e instanceof GvError ? e : new GvError("Awaaz nahi bani.", 0);
      if (last.status === 401 || last.status === 403) break;
    }
  }
  throw last ?? new GvError("Awaaz nahi bani.", 0);
}

/** Joins sentences into pieces of about `max` letters, so each Gemini call is short and the first one starts quickly. */
export function groupLines(lines: string[], max = 380): { from: number; to: number; text: string }[] {
  const out: { from: number; to: number; text: string }[] = [];
  let from = 0;
  let cur = "";
  lines.forEach((l, i) => {
    if (cur && cur.length + l.length > max) { out.push({ from, to: i, text: cur.trim() }); from = i; cur = ""; }
    cur += `${l} `;
  });
  if (cur.trim()) out.push({ from, to: lines.length, text: cur.trim() });
  return out;
}
