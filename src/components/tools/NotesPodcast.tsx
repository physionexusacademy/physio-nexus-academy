"use client";

import { useEffect, useRef, useState } from "react";
import { pdfToText, speakLines, stopDeviceSpeech, toSections, useDeviceVoices, type DeviceVoice } from "./NotesTutor";
import "./tools.css";

/**
 * Notes Podcast: notes in, a two-host "deep dive" conversation out, in the style of NotebookLM.
 * Everything runs in this browser. The visitor's own Gemini key is kept in this browser only and is sent only to Google,
 * never to our server, so it costs us nothing and adds nothing to the Worker.
 * The PDF text, the written conversations and the finished audio are kept in this browser, so nothing is made twice.
 */

const API = "https://generativelanguage.googleapis.com/v1beta";
const KEY_STORE = "pna-notes-podcast-key";
const SESSION_STORE = "pna-notes-podcast-session-v3";
const HOST_A = "Sara"; // explains
const HOST_B = "Ali"; // asks
const VOICES = ["Kore", "Puck", "Aoede", "Charon", "Zephyr", "Fenrir", "Leda", "Orus", "Sulafat", "Achird"];
const PART_CHARS = 7000;
const MIN_PART = 3500;
const TTS_PARALLEL = 2;
const CHUNK_CHARS = 1800;
const GUESS_CHUNKS = 3;
const NATURAL = /natural|neural|online|google|enhanced|premium/i;
const voiceLabel = (v: DeviceVoice) => `${NATURAL.test(v.name) ? "★ " : ""}${v.name} (${v.lang})`;
const LINE = new RegExp(`^(${HOST_A}|${HOST_B})\\s*:\\s*`, "i");

type Lang = "en" | "ur";
type Size = "short" | "mid" | "long";
const SIZES: Record<Size, { label: string; turns: number; hint: string }> = {
  short: { label: "Chhota", turns: 18, hint: "~3 minute har hissa" },
  mid: { label: "Darmiyana", turns: 36, hint: "~5 minute har hissa" },
  long: { label: "Poora detail", turns: 64, hint: "~9 minute har hissa" },
};
type Part = { title: string; text: string };
type Models = { text: string[]; tts: string[] };
type Session = { fileKey: string; name: string; parts: Part[]; scripts: Record<string, string[]> };
type Reply = { candidates?: { content?: { parts?: { text?: string; inlineData?: { data: string; mimeType?: string } }[] } }[]; error?: { message?: string } };

class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ---- finished audio is kept in the browser's IndexedDB (too big for localStorage) ---- */
const openDb = (): Promise<IDBDatabase> => new Promise((res, rej) => {
  const r = indexedDB.open("pna-podcast", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("wav");
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
const idbGet = async (k: string): Promise<Blob | undefined> => {
  try {
    const db = await openDb();
    return await new Promise((res) => { const q = db.transaction("wav").objectStore("wav").get(k); q.onsuccess = () => res(q.result as Blob | undefined); q.onerror = () => res(undefined); });
  } catch { return undefined; }
};
const idbPut = async (k: string, b: Blob) => {
  try {
    const db = await openDb();
    await new Promise<void>((res) => { const tx = db.transaction("wav", "readwrite"); tx.objectStore("wav").put(b, k); tx.oncomplete = () => res(); tx.onerror = () => res(); });
  } catch { /* storage full or blocked: the audio still plays this time */ }
};

/** "A D V A N C E D" (letters spread out by the PDF) becomes "ADVANCED". */
const tidy = (t: string) => t.replace(/\b(?:[A-Za-z] ){3,}[A-Za-z]\b/g, (m) => m.replace(/ /g, ""));

function toParts(raw: string): Part[] {
  const sections = toSections(tidy(raw));
  const parts: Part[] = [];
  let cur = "";
  let chapter: string | undefined;
  const push = () => { if (cur.trim()) parts.push({ title: `${parts.length + 1}. ${chapter ?? cur.slice(0, 50) + "…"}`, text: cur.trim() }); cur = ""; };
  for (const s of sections) {
    if (cur && ((s.chapter !== chapter && cur.length >= MIN_PART) || cur.length + s.text.length > PART_CHARS)) push();
    if (!cur) chapter = s.chapter;
    cur += (cur ? " " : "") + s.text;
  }
  push();
  return parts;
}

/** Newest stable model first (a preview only if there is no stable one). */
function rank(names: string[]): string[] {
  const ver = (n: string) => Number((n.match(/(\d+(?:\.\d+)?)/) ?? [])[1] ?? 0);
  const pre = (n: string) => /preview|exp/i.test(n);
  return [...names].sort((a, b) => Number(pre(a)) - Number(pre(b)) || ver(b) - ver(a) || a.localeCompare(b));
}

async function listModels(key: string): Promise<Models> {
  const res = await fetch(`${API}/models?pageSize=200`, { headers: { "x-goog-api-key": key } });
  const data = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[]; error?: { message?: string } };
  if (!res.ok) throw new ApiError(data.error?.message ?? "Key check nahi ho saki.", res.status);
  const ok = (data.models ?? []).filter((m) => m.supportedGenerationMethods?.includes("generateContent")).map((m) => m.name.replace(/^models\//, ""));
  const tts = rank(ok.filter((n) => /tts/i.test(n) && !/lite/i.test(n))).concat(rank(ok.filter((n) => /tts/i.test(n) && /lite/i.test(n))));
  const text = rank(ok.filter((n) => /^gemini-/i.test(n) && /flash/i.test(n) && !/tts|image|live|audio|embed|robotics|computer|native/i.test(n) && !/lite/i.test(n)))
    .concat(rank(ok.filter((n) => /^gemini-/i.test(n) && /flash-lite/i.test(n) && !/tts|image|live|audio/i.test(n))));
  return { text, tts };
}

/** One Gemini call. A short per-minute limit is waited out once; a daily or zero free quota fails at once so the caller can try another model. */
async function gemini(key: string, model: string, body: unknown, retries = 1, timeoutMs = 90000): Promise<Reply> {
  for (let attempt = 0; ; attempt++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    let res: Response;
    try {
      res = await fetch(`${API}/models/${model}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body), signal: ctl.signal });
    } catch (e) {
      clearTimeout(timer);
      if (e instanceof DOMException && e.name === "AbortError") {
        if (attempt < retries) continue;
        throw new ApiError("Google ne bohat der tak jawab nahi diya. Internet check karke dobara try karein.", 0);
      }
      throw new ApiError("Internet ya Google se rabta nahi ho saka.", 0);
    }
    clearTimeout(timer);
    const data = (await res.json().catch(() => ({}))) as Reply;
    if (res.ok) return data;
    const msg = data.error?.message ?? `Google ne jawab nahi diya (${res.status}).`;
    if (res.status === 429) {
      const secs = Number((msg.match(/retry in ([\d.]+)s/i) ?? [])[1] ?? 99);
      if (attempt < retries && secs <= 25) { await wait(Math.max(5, secs) * 1000); continue; }
      throw new ApiError(msg.slice(0, 200), 429);
    }
    throw new ApiError(msg.slice(0, 220), res.status);
  }
}

function pcmToWav(pcm: Uint8Array, rate: number): Blob {
  const h = new ArrayBuffer(44);
  const v = new DataView(h);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + pcm.length, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, pcm.length, true);
  return new Blob([h, pcm.buffer as ArrayBuffer], { type: "audio/wav" });
}

const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

const chunkLines = (lines: string[]): string[] => {
  const chunks: string[] = [];
  let cur: string[] = [];
  let len = 0;
  for (const l of lines) {
    if (len + l.length > CHUNK_CHARS && cur.length) { chunks.push(cur.join("\n")); cur = []; len = 0; }
    cur.push(l); len += l.length;
  }
  if (cur.length) chunks.push(cur.join("\n"));
  return chunks;
};

const mins = (ms: number) => { const m = Math.max(1, Math.round(ms / 60000)); return `${m} minute`; };

export function NotesPodcast() {
  const [key, setKey] = useState("");
  const [models, setModels] = useState<Models | null>(null);
  const [textModel, setTextModel] = useState("");
  const [ttsModel, setTtsModel] = useState("");
  const [fileKey, setFileKey] = useState("");
  const [fileName, setFileName] = useState("");
  const [parts, setParts] = useState<Part[]>([]);
  const [lang, setLang] = useState<Lang>("ur");
  const [voiceA, setVoiceA] = useState("Kore");
  const [voiceB, setVoiceB] = useState("Puck");
  const [status, setStatus] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [urls, setUrls] = useState<Record<number, string>>({});
  const [workingPart, setWorkingPart] = useState(-1);
  const [playing, setPlaying] = useState(0);
  const [prog, setProg] = useState({ done: 0, total: 0, startedAt: 0, label: "" });
  const [showKey, setShowKey] = useState(false);
  const [size, setSize] = useState<Size>("mid");
  const [now, setNow] = useState(0);
  const stepAt = useRef(0);
  const pending = useRef(new Map<string, Promise<string[]>>());
  const scripts = useRef<Record<string, string[]>>({});
  const [scriptTick, setScriptTick] = useState(0);
  const stopFlag = useRef(false);
  const urlsRef = useRef<Record<number, string>>({});
  const units = useRef({ done: 0, total: 0, startedAt: 0 });
  const ttsOk = useRef("");

  const voices = useDeviceVoices();
  const [tDev, setTDev] = useState("");
  const [sDev, setSDev] = useState("");
  const [rate, setRate] = useState(1);
  const [live, setLive] = useState(false);
  const [shownPart, setShownPart] = useState(-1);
  const [shown, setShown] = useState<string[]>([]);
  const [nowLine, setNowLine] = useState(-1);
  const token = useRef({ stop: false });

  const devVoices = voices.filter((v) => /^(en|hi|ur)/i.test(v.lang)).sort((a, b) => Number(NATURAL.test(b.name)) - Number(NATURAL.test(a.name)));
  const byUri = (uri: string) => devVoices.find((v) => v.voiceURI === uri);
  const defA = devVoices.find((v) => /^en[-_]IN/i.test(v.lang)) ?? devVoices[0];
  const defB = devVoices.find((v) => v !== defA && v.name !== defA?.name && /^(en|hi)/i.test(v.lang)) ?? defA;
  const devA = byUri(tDev) ?? defA;
  const devB = byUri(sDev) ?? defB;
  const sameDev = !!devA && !!devB && devA.voiceURI === devB.voiceURI;

  const sk = (i: number) => `n|${i}|${lang}|${size}`;
  const audioKey = (i: number) => `n|${fileKey}|${i}|${lang}|${size}|${voiceA}|${voiceB}`;

  const check = async (k: string, quiet = false) => {
    if (!quiet) setBusy(true);
    setStatus("Key check kar raha hun…");
    try {
      const m = await listModels(k.trim());
      setModels(m);
      setTextModel((cur) => (cur && m.text.includes(cur) ? cur : m.text[0] ?? ""));
      setTtsModel((cur) => (cur && m.tts.includes(cur) ? cur : m.tts[0] ?? ""));
      setStatus(m.text.length && m.tts.length ? "" : "Key chali, lekin is account par awaaz wala (TTS) model nahi mila.");
    } catch (e) {
      setModels(null);
      setStatus(e instanceof Error ? e.message : "Key check nahi ho saki.");
    }
    if (!quiet) setBusy(false);
  };

  useEffect(() => {
    try {
      const k = localStorage.getItem(KEY_STORE) ?? "";
      if (k) { setKey(k); void check(k, true); }
      const raw = localStorage.getItem(SESSION_STORE);
      if (raw) {
        const s = JSON.parse(raw) as Session;
        if (s.parts?.length) { setFileKey(s.fileKey); setFileName(s.name); setParts(s.parts); scripts.current = s.scripts ?? {}; }
      }
    } catch { /* storage blocked: start fresh */ }
  }, []);

  useEffect(() => {
    if (!fileKey || !parts.length) return;
    try { localStorage.setItem(SESSION_STORE, JSON.stringify({ fileKey, name: fileName, parts, scripts: scripts.current } satisfies Session)); } catch { /* storage full */ }
  }, [fileKey, fileName, parts, scriptTick]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const next: Record<number, string> = {};
      for (let i = 0; i < parts.length; i++) {
        const blob = await idbGet(`n|${fileKey}|${i}|${lang}|${size}|${voiceA}|${voiceB}`);
        if (blob) next[i] = URL.createObjectURL(blob);
      }
      if (!alive) { Object.values(next).forEach(URL.revokeObjectURL); return; }
      Object.values(urlsRef.current).forEach(URL.revokeObjectURL);
      urlsRef.current = next;
      setUrls(next);
    })();
    return () => { alive = false; };
  }, [fileKey, parts, lang, size, voiceA, voiceB]);

  useEffect(() => {
    if (!busy && !live) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [busy, live]);

  const saveKey = (k: string) => { setKey(k); setModels(null); try { if (k.trim()) localStorage.setItem(KEY_STORE, k.trim()); else localStorage.removeItem(KEY_STORE); } catch { /* ignore */ } };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setProblem("");
    setStatus("PDF parh raha hun…");
    try {
      const text = await pdfToText(file, (d, t) => setStatus(`PDF parh raha hun… ${d}/${t} pages`));
      const p = toParts(text);
      scripts.current = {};
      setFileKey(`${file.name}|${file.size}`);
      setFileName(file.name);
      setParts(p);
      setPlaying(0);
      setShown([]);
      setStatus(p.length ? "" : "Is mein parhne layak text nahi mila (shayad scanned PDF hai).");
    } catch {
      setStatus("PDF nahi khul saki.");
    }
    setBusy(false);
  };

  const language = lang === "ur"
    ? "Write in plain Roman Urdu (Urdu written in English letters), the way two friendly Pakistanis chat. Keep medical terms in English."
    : "Write in plain, friendly English.";

  const writeScript = (i: number): Promise<string[]> => {
    const have = scripts.current[sk(i)];
    if (have?.length) return Promise.resolve(have);
    const k = sk(i);
    const inflight = pending.current.get(k);
    if (inflight) return inflight;
    const turns = SIZES[size].turns;
    const run = (async () => {
      const system = [
        `Write the script of a podcast "deep dive" in the style of a popular AI audio overview: two warm, curious hosts, ${HOST_A} and ${HOST_B}, talking naturally about the student's own notes, which the user gives. Use ONLY the notes as the source.`,
        language,
        `${HOST_A} is the knowledgeable host who explains clearly, with simple analogies, step-by-step reasoning and one clinical example where it fits. ${HOST_B} is the curious host who asks the questions a student would ask, reacts naturally ("achha!", "oh I see"), restates ideas in their own words, and sometimes guesses wrong so ${HOST_A} can correct it kindly.`,
        `Open with a short, inviting hook. Cover the important points of the notes in a logical order. End with a quick recap and one thing to remember. Write about ${turns} short turns in total.`,
        `Every turn is on its own line and starts exactly with "${HOST_A}:" or "${HOST_B}:". Keep turns short, one to three sentences, because it will be spoken aloud. No markdown, no bullet points, no emojis, no stage directions, no sound effects.`,
        "Stay faithful to the notes. Do not invent numbers, doses or claims that are not standard. This is for learning only, never advice for a particular patient.",
      ].join(" ");
      const body = (thinkingOff: boolean) => ({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: `Notes:\n"""\n${parts[i].text}\n"""\nNow write the podcast script.` }] }],
        generationConfig: { temperature: 0.8, maxOutputTokens: 8192, ...(thinkingOff ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
      });
      let out: Reply;
      try { out = await gemini(key.trim(), textModel, body(true), 2, 75000); } catch (e) { if (e instanceof ApiError && e.status === 400) out = await gemini(key.trim(), textModel, body(false), 2, 75000); else throw e; }
      const raw = out.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      const lines = raw.replace(/[*#`_]/g, "").split("\n").map((l) => l.trim()).filter((l) => LINE.test(l)).map((l) => l.replace(LINE, (_m, who: string) => `${who.toLowerCase() === HOST_A.toLowerCase() ? HOST_A : HOST_B}: `));
      if (lines.length < 4) throw new ApiError("Guftagu nahi ban saki. Dobara try karein.", 0);
      scripts.current[k] = lines;
      setScriptTick((n) => n + 1);
      return lines;
    })();
    pending.current.set(k, run);
    const clear = () => pending.current.delete(k);
    run.then(clear, clear);
    return run;
  };

  /** Speaks one chunk. If the chosen voice model has no free quota (or does not know the two-voice setting) the next voice model is tried. */
  const speak = async (text: string): Promise<{ pcm: Uint8Array; rate: number }> => {
    const prompt = `Read this podcast conversation in a warm, lively, natural voice, like two friends talking:\n${text}`;
    const multi = { multiSpeakerVoiceConfig: { speakerVoiceConfigs: [
      { speaker: HOST_A, voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceA } } },
      { speaker: HOST_B, voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceB } } },
    ] } };
    const single = { voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceA } } };
    const order = [ttsOk.current || ttsModel, ...(models?.tts ?? []).filter((m) => m !== (ttsOk.current || ttsModel))].filter(Boolean);
    let last: ApiError | null = null;
    for (const model of order) {
      const call = (speechConfig: unknown) => gemini(key.trim(), model, { contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig } }, 1);
      try {
        let res: Reply;
        try { res = await call(multi); } catch (e) { if (e instanceof ApiError && e.status === 400) res = await call(single); else throw e; }
        const inline = res.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
        if (!inline?.data) throw new ApiError("Google ne awaaz wapas nahi bheji.", 0);
        ttsOk.current = model;
        return { pcm: b64(inline.data), rate: Number((inline.mimeType?.match(/rate=(\d+)/) ?? [])[1] ?? 24000) };
      } catch (e) {
        last = e instanceof ApiError ? e : new ApiError(e instanceof Error ? e.message : "Awaaz nahi bani.", 0);
        if (stopFlag.current) throw last;
      }
    }
    throw new ApiError(last?.message ?? "Awaaz nahi bani.", last?.status ?? 0);
  };

  const bump = (label: string, add = 1, grow = 0) => {
    stepAt.current = Date.now();
    units.current.done += add;
    units.current.total += grow;
    setProg({ ...units.current, label });
  };

  /** One part: write the conversation, speak it, keep the audio. */
  const buildPart = async (i: number): Promise<"ok" | "quota" | "fail"> => {
    setWorkingPart(i);
    try {
      const cached = !!scripts.current[sk(i)]?.length;
      bump(`Hissa ${i + 1}/${parts.length}: guftagu likh raha hun…`, 0);
      const lines = await writeScript(i);
      const chunks = chunkLines(lines);
      bump(`Hissa ${i + 1}/${parts.length}: awaaz bana raha hun…`, cached ? 0 : 1, cached ? 0 : chunks.length - GUESS_CHUNKS);
      // While this part is being spoken, the next part's conversation is already being written.
      if (i + 1 < parts.length && !urlsRef.current[i + 1]) void writeScript(i + 1).catch(() => undefined);
      const pcms: Uint8Array[] = new Array(chunks.length);
      let rate = 24000;
      let finished = 0;
      for (let c0 = 0; c0 < chunks.length; c0 += TTS_PARALLEL) {
        if (stopFlag.current) return "fail";
        await Promise.all(chunks.slice(c0, c0 + TTS_PARALLEL).map(async (text, k) => {
          const r = await speak(text);
          pcms[c0 + k] = r.pcm;
          rate = r.rate;
          finished++;
          bump(`Hissa ${i + 1}/${parts.length}: awaaz ${finished}/${chunks.length} tayyar`);
        }));
      }
      const all = new Uint8Array(pcms.reduce((n, p) => n + p.length, 0));
      let o = 0;
      for (const p of pcms) { all.set(p, o); o += p.length; }
      const blob = pcmToWav(all, rate);
      await idbPut(audioKey(i), blob);
      urlsRef.current = { ...urlsRef.current, [i]: URL.createObjectURL(blob) };
      setUrls(urlsRef.current);
      setPlaying((p) => (urlsRef.current[p] ? p : i));
      return "ok";
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      setProblem(status === 429
        ? `Google ki free quota is waqt mil nahi rahi (${e instanceof Error ? e.message : ""}). Jo ban chuka wo mehfooz hai. Thori der baad ya kal "Baqi banao" dabayein, ya neeche "Device ki awaaz mein suno" se abhi sun lein.`
        : `Awaaz nahi ban saki: ${e instanceof Error ? e.message : "kuch ghalat hua"}. Neeche "Device ki awaaz mein suno" se abhi sun sakte hain.`);
      return status === 429 ? "quota" : "fail";
    } finally {
      setWorkingPart(-1);
    }
  };

  const run = async () => {
    if (!textModel || !ttsModel) return;
    stopFlag.current = false;
    setProblem("");
    setBusy(true);
    const todo = parts.map((_, i) => i).filter((i) => !urlsRef.current[i]);
    const total = todo.reduce((n, i) => { const l = scripts.current[sk(i)]; return n + (l?.length ? chunkLines(l).length : 1 + GUESS_CHUNKS); }, 0);
    units.current = { done: 0, total, startedAt: Date.now() };
    setProg({ ...units.current, label: "Shuru ho raha hai…" });
    let ok = true;
    for (const i of todo) {
      if (stopFlag.current) break;
      if ((await buildPart(i)) !== "ok") { ok = false; break; }
    }
    if (ok && !stopFlag.current) setProg((p) => ({ ...p, done: p.total, label: "Sab tayyar hai" }));
    else setProg((p) => ({ ...p, label: "Ruk gaya. Jo ban chuka wo mehfooz hai." }));
    setBusy(false);
  };

  /** Quick fallback: speak the written conversation at once with two device voices. */
  const listen = async (start: number, all: boolean) => {
    if (!textModel) return;
    stopDeviceSpeech();
    token.current.stop = true;
    const mine = { stop: false };
    token.current = mine;
    setLive(true);
    setProblem("");
    try {
      for (let i = start; i < parts.length; i++) {
        if (mine.stop) break;
        setStatus(scripts.current[sk(i)] ? "" : `Hissa ${i + 1}/${parts.length}: guftagu likh raha hun… (kuch second)`);
        const lines = await writeScript(i);
        if (mine.stop) break;
        if (all && i + 1 < parts.length) void writeScript(i + 1).catch(() => undefined);
        setStatus("");
        setShownPart(i);
        setShown(lines);
        await speakLines(
          lines.map((l) => ({ text: l.replace(LINE, ""), voice: l.startsWith(HOST_A) ? devA : devB, pitch: sameDev && l.startsWith(HOST_B) ? 1.25 : 1 })),
          rate, mine, (n) => setNowLine(n),
        );
        setNowLine(-1);
        if (!all) break;
      }
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Guftagu nahi ban saki.");
    }
    setLive(false);
  };

  /** All finished parts, in order, joined into one WAV file. */
  const downloadAll = async () => {
    const ids = Object.keys(urls).map(Number).sort((a, b) => a - b);
    const bufs: ArrayBuffer[] = [];
    for (const i of ids) bufs.push(await (await fetch(urls[i])).arrayBuffer());
    if (!bufs.length) return;
    const rate = new DataView(bufs[0]).getUint32(24, true);
    const pcm = new Uint8Array(bufs.reduce((n, b) => n + b.byteLength - 44, 0));
    let o = 0;
    for (const b of bufs) { pcm.set(new Uint8Array(b, 44), o); o += b.byteLength - 44; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(pcmToWav(pcm, rate));
    a.download = `${(fileName || "notes").replace(/\.pdf$/i, "")}-podcast.wav`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };

  const stopAll = () => { stopFlag.current = true; token.current.stop = true; stopDeviceSpeech(); setLive(false); setNowLine(-1); };

  const ready = !!models && !!textModel && !!ttsModel;
  const doneParts = Object.keys(urls).length;
  const pct = prog.total ? Math.min(100, Math.round((prog.done / prog.total) * 100)) : 0;
  const eta = prog.done > 0 && prog.total > prog.done ? ((Date.now() - prog.startedAt) / prog.done) * (prog.total - prog.done) : 0;
  const src = urls[playing];

  return (
    <main className="tl" lang="en">
      <h1>Notes Podcast</h1>
      <p className="tl-lead">Apne notes ka PDF dein. Do dost (Sara aur Ali) un par baat karte hain, bilkul podcast ki tarah, taake aap sunte sunte gehrai se samjhein.</p>

      <div className="tl-card">
        <strong>1. Gemini key</strong>
        {ready && !showKey ? (
          <div className="tl-row" style={{ marginTop: 8, justifyContent: "space-between" }}>
            <span>Key theek hai ✓</span>
            <button className="tl-btn alt" onClick={() => setShowKey(true)}>Badlein</button>
          </div>
        ) : (
          <>
            <input id="np-key" className="tl-in" type="password" autoComplete="off" aria-label="Gemini key" value={key} onChange={(e) => saveKey(e.target.value)} placeholder="Apni Gemini key yahan paste karein" style={{ marginTop: 8 }} />
            <div className="tl-row" style={{ marginTop: 8 }}>
              <button className="tl-btn" disabled={busy || key.trim().length < 20} onClick={() => { void check(key); setShowKey(false); }}>Key check karein</button>
              {key && <button className="tl-btn alt" onClick={() => saveKey("")}>Key hata dein</button>}
            </div>
            <p className="tl-muted" style={{ marginTop: 8 }}>Key sirf aap ke browser mein rehti hai aur seedha Google ko jati hai. Hamare server par kabhi nahi aati.</p>
          </>
        )}
        {status && !parts.length && <p className="tl-muted" role="status" style={{ marginTop: 8 }}>{status}</p>}
      </div>

      {ready && (
        <div className="tl-card">
          <strong>2. Apni PDF dein</strong>
          <input id="np-file" className="tl-in" type="file" aria-label="PDF chunein" accept="application/pdf" disabled={busy || live} onChange={(e) => void onFile(e.target.files?.[0])} style={{ marginTop: 8 }} />
          {fileName && <p className="tl-muted" style={{ marginTop: 6 }}>{fileName}: {parts.length} hisse. Agli baar dobara dene ki zaroorat nahi.</p>}
          <div style={{ marginTop: 10 }}>
            <span className="tl-l">Kis zaban mein sunna hai</span>
            <div className="tl-row">
              <button className="tl-chip" aria-pressed={lang === "ur"} onClick={() => setLang("ur")}>Roman Urdu</button>
              <button className="tl-chip" aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
            </div>
          </div>
          <div style={{ marginTop: 10 }}>
            <span className="tl-l">Podcast kitna lamba</span>
            <div className="tl-row">
              {(Object.keys(SIZES) as Size[]).map((k) => <button key={k} className="tl-chip" aria-pressed={size === k} disabled={busy} onClick={() => setSize(k)}>{SIZES[k].label}</button>)}
            </div>
            <p className="tl-muted" style={{ margin: "6px 0 0" }}>{SIZES[size].hint}. Chhota jaldi banta hai.</p>
          </div>
          {status && parts.length > 0 && <p className="tl-muted" role="status" style={{ marginTop: 8 }}>{status}</p>}
        </div>
      )}

      {ready && parts.length > 0 && (
        <div className="tl-card">
          <strong>3. Podcast banayein</strong>
          <div className="tl-row" style={{ marginTop: 10 }}>
            <button className="tl-btn" disabled={busy || live || doneParts === parts.length} onClick={() => void run()}>
              {doneParts === parts.length ? "Sab hisse tayyar hain ✓" : doneParts === 0 ? "Podcast banao" : "Baqi hisse banao"}
            </button>
            {(busy || live) && <button className="tl-btn alt" onClick={stopAll}>Rokein</button>}
          </div>

          {busy && prog.total > 0 && (
            <div style={{ marginTop: 14 }} aria-live="polite">
              <div className="tl-row" style={{ justifyContent: "space-between" }}>
                <strong>{pct}% poora</strong>
                <span className="tl-muted">{prog.done < prog.total && eta > 0 ? `lagbhag ${mins(eta)} baqi` : "andaza lag raha hai…"}</span>
              </div>
              <div className="tl-bar" style={{ margin: "6px 0" }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></div>
              <p className="tl-muted" style={{ margin: 0 }}>{prog.label}{now > stepAt.current && stepAt.current > 0 ? ` (${Math.round((now - stepAt.current) / 1000)} second se)` : ""}</p>
              <p className="tl-muted" style={{ margin: "4px 0 0" }}>{doneParts} mein se {parts.length} hisse tayyar, {Math.max(0, parts.length - doneParts)} baqi.</p>
            </div>
          )}
          {!busy && prog.total > 0 && prog.label && <p className="tl-muted" style={{ marginTop: 10 }}>{prog.label}</p>}

          {problem && (
            <div className="tl-warn" style={{ marginTop: 12 }}>
              <p style={{ margin: "0 0 8px" }}>{problem}</p>
              <button className="tl-btn alt" disabled={busy || live} onClick={() => void listen(0, true)}>Device ki awaaz mein suno (jaldi)</button>
            </div>
          )}

          {doneParts > 0 && <div className="tl-row" style={{ marginTop: 12 }}><button className="tl-btn alt" onClick={() => void downloadAll()}>{doneParts === parts.length ? "Poora podcast download karein (1 file)" : "Ab tak ka audio download karein (1 file)"}</button></div>}

          <ul style={{ listStyle: "none", padding: 0, margin: "14px 0 0" }}>
            {parts.map((p, i) => (
              <li key={i} style={{ padding: "8px 0", borderTop: "1px solid rgba(255,255,255,.08)" }}>
                <div className="tl-row" style={{ justifyContent: "space-between" }}>
                  <span style={{ flex: 1, minWidth: 160 }}>
                    {urls[i] ? "✓ " : workingPart === i ? "⏳ " : ""}{p.title}
                    <span className="tl-muted"> {urls[i] ? "· tayyar" : workingPart === i ? "· ban raha hai" : "· intezaar"}</span>
                  </span>
                  <div className="tl-row">
                    {urls[i] && <button className="tl-btn alt" onClick={() => setPlaying(i)}>{playing === i ? "Chal raha hai" : "Suno"}</button>}
                    {urls[i] && <a className="tl-btn alt" href={urls[i]} download={`notes-podcast-${i + 1}.wav`}>Download</a>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {src && (
        <div className="tl-card">
          <strong>Ab sun rahe hain: {parts[playing]?.title}</strong>
          <audio controls autoPlay key={src} src={src} onEnded={() => { const nx = Object.keys(urls).map(Number).filter((i) => i > playing).sort((a, b) => a - b)[0]; if (nx !== undefined) setPlaying(nx); }} style={{ width: "100%", marginTop: 8 }} />
          <p className="tl-muted" style={{ marginTop: 6 }}>Ek hissa khatam hone par agla tayyar hissa khud chalega.</p>
          {scripts.current[sk(playing)] && (
            <details style={{ marginTop: 8 }}>
              <summary className="tl-muted">Likhi hui guftagu dekhein</summary>
              {scripts.current[sk(playing)].map((l, i) => <p key={i} style={{ margin: "6px 0", opacity: 0.9 }}>{l}</p>)}
            </details>
          )}
        </div>
      )}

      {shown.length > 0 && (
        <div className="tl-card" aria-live="polite">
          <strong>{parts[shownPart]?.title} (device ki awaaz)</strong>
          {shown.map((l, i) => (
            <p key={i} style={{ margin: "6px 0", lineHeight: 1.6, background: i === nowLine ? "rgba(20,184,166,.28)" : undefined, borderRadius: 4 }}>{l}</p>
          ))}
        </div>
      )}

      {ready && (
        <div className="tl-card">
          <details>
            <summary>Settings (zaroorat ho to)</summary>
            <div className="tl-grid" style={{ marginTop: 10 }}>
              <div>
                <label className="tl-l" htmlFor="np-va">{HOST_A} ki awaaz (Gemini)</label>
                <select id="np-va" className="tl-in" value={voiceA} onChange={(e) => setVoiceA(e.target.value)}>{VOICES.map((v) => <option key={v}>{v}</option>)}</select>
              </div>
              <div>
                <label className="tl-l" htmlFor="np-vb">{HOST_B} ki awaaz (Gemini)</label>
                <select id="np-vb" className="tl-in" value={voiceB} onChange={(e) => setVoiceB(e.target.value)}>{VOICES.map((v) => <option key={v}>{v}</option>)}</select>
              </div>
              <div>
                <label className="tl-l" htmlFor="np-tm">Guftagu likhne wala model</label>
                <select id="np-tm" className="tl-in" value={textModel} onChange={(e) => setTextModel(e.target.value)}>{models?.text.map((m) => <option key={m}>{m}</option>)}</select>
              </div>
              <div>
                <label className="tl-l" htmlFor="np-sm">Awaaz wala model</label>
                <select id="np-sm" className="tl-in" value={ttsModel} onChange={(e) => { setTtsModel(e.target.value); ttsOk.current = ""; }}>{models?.tts.map((m) => <option key={m}>{m}</option>)}</select>
              </div>
              <div>
                <label className="tl-l" htmlFor="np-dt">{HOST_A} (device ki awaaz)</label>
                <select id="np-dt" className="tl-in" value={devA?.voiceURI ?? ""} onChange={(e) => setTDev(e.target.value)}>
                  {devVoices.length === 0 && <option value="">Is device par awaaz nahi mili</option>}
                  {devVoices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{voiceLabel(v)}</option>)}
                </select>
              </div>
              <div>
                <label className="tl-l" htmlFor="np-ds">{HOST_B} (device ki awaaz)</label>
                <select id="np-ds" className="tl-in" value={devB?.voiceURI ?? ""} onChange={(e) => setSDev(e.target.value)}>
                  {devVoices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{voiceLabel(v)}</option>)}
                </select>
              </div>
              <div>
                <label className="tl-l" htmlFor="np-rate">Device awaaz ki raftaar: {rate.toFixed(2)}x</label>
                <input id="np-rate" type="range" min="0.7" max="1.4" step="0.05" value={rate} onChange={(e) => setRate(Number(e.target.value))} style={{ width: "100%" }} />
              </div>
            </div>
            {parts.length > 0 && (
              <div className="tl-row" style={{ marginTop: 10 }}>
                <button className="tl-btn alt" disabled={busy || live} onClick={() => void listen(0, true)}>Device ki awaaz mein sab suno (jaldi, bina intezaar)</button>
              </div>
            )}
          </details>
        </div>
      )}

      <p className="tl-warn">Ye sirf seekhne ke liye hai. Kisi mareez ki tashkhees ya ilaaj ke liye use na karein. Notes aur AI ki baat hamesha apni kitab se check karein.</p>
    </main>
  );
}
