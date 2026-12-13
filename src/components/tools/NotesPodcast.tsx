"use client";

import { useEffect, useRef, useState } from "react";
import { pdfToText, speakLines, stopDeviceSpeech, toSections, useDeviceVoices, type DeviceVoice } from "./NotesTutor";
import "./tools.css";

/**
 * Notes Podcast: notes in, a two-voice study conversation out (a teacher and a student).
 * Everything runs in this browser. The visitor's own Gemini key is kept in this browser only and is sent only to Google,
 * never to our server, so it costs us nothing and adds nothing to the Worker.
 * The PDF text, the written conversations and the finished audio are kept in this browser, so nothing is made twice.
 */

const API = "https://generativelanguage.googleapis.com/v1beta";
const KEY_STORE = "pna-notes-podcast-key";
const SESSION_STORE = "pna-notes-podcast-session-v2";
const VOICES = ["Kore", "Puck", "Aoede", "Charon", "Zephyr", "Fenrir", "Leda", "Orus", "Sulafat", "Achird"];
const PART_CHARS = 8500;
const NATURAL = /natural|neural|online|google|enhanced|premium/i;
const voiceLabel = (v: DeviceVoice) => `${NATURAL.test(v.name) ? "★ " : ""}${v.name} (${v.lang})`;

type Lang = "en" | "ur";
type Part = { title: string; text: string };
type Models = { text: string[]; tts: string[] };
type Session = { fileKey: string; name: string; parts: Part[]; scripts: Record<string, string[]> };
type Reply = { candidates?: { content?: { parts?: { text?: string; inlineData?: { data: string; mimeType?: string } }[] } }[]; error?: { message?: string } };

class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ---- audio is kept in the browser's IndexedDB (too big for localStorage) ---- */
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

function toParts(raw: string): Part[] {
  const sections = toSections(raw);
  const parts: Part[] = [];
  let cur = "";
  let chapter: string | undefined;
  const push = () => { if (cur.trim()) parts.push({ title: `${parts.length + 1}. ${chapter ?? cur.slice(0, 50) + "…"}`, text: cur.trim() }); cur = ""; };
  for (const s of sections) {
    if (cur && (s.chapter !== chapter || cur.length + s.text.length > PART_CHARS)) push();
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

async function gemini(key: string, model: string, body: unknown): Promise<Reply> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${API}/models/${model}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => ({}))) as Reply;
    if (res.ok) return data;
    const msg = data.error?.message ?? `Google ne jawab nahi diya (${res.status}).`;
    if (res.status === 429 && attempt < 2) {
      const secs = Number((msg.match(/retry in ([\d.]+)s/i) ?? [])[1] ?? 30);
      await wait(Math.min(60, Math.max(8, secs)) * 1000);
      continue;
    }
    if (res.status === 429) throw new ApiError(`Free limit lag gayi (Google ne kaha: ${msg.slice(0, 160)}). Thori der baad ya kal "Baqi banao" dabayein. Jo ban chuka wo mehfooz hai.`, 429);
    throw new ApiError(`${msg.slice(0, 220)} (${res.status})`, res.status);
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

export function NotesPodcast() {
  const [key, setKey] = useState("");
  const [models, setModels] = useState<Models | null>(null);
  const [textModel, setTextModel] = useState("");
  const [ttsModel, setTtsModel] = useState("");
  const [fileKey, setFileKey] = useState("");
  const [fileName, setFileName] = useState("");
  const [parts, setParts] = useState<Part[]>([]);
  const [lang, setLang] = useState<Lang>("ur");
  const [teacherVoice, setTeacherVoice] = useState("Kore");
  const [studentVoice, setStudentVoice] = useState("Puck");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [urls, setUrls] = useState<Record<number, string>>({});
  const [, setWorking] = useState(-1);
  const [failed, setFailed] = useState<Record<number, string>>({});
  const [playing, setPlaying] = useState(0);
  const scripts = useRef<Record<string, string[]>>({});
  const [scriptTick, setScriptTick] = useState(0);
  const stopFlag = useRef(false);
  const audio = useRef<HTMLAudioElement>(null);
  const urlsRef = useRef<Record<number, string>>({});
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
  const defTeacher = devVoices.find((v) => /^en[-_]IN/i.test(v.lang)) ?? devVoices[0];
  const defStudent = devVoices.find((v) => v !== defTeacher && v.name !== defTeacher?.name && /^(en|hi)/i.test(v.lang)) ?? defTeacher;
  const teacherDev = byUri(tDev) ?? defTeacher;
  const studentDev = byUri(sDev) ?? defStudent;
  const sameVoice = teacherDev && studentDev && teacherDev.voiceURI === studentDev.voiceURI;

  /** Quick mode: write the conversation (a few seconds), then speak it at once with two device voices. */
  const listen = async (start: number, all: boolean) => {
    if (!textModel) return;
    stopDeviceSpeech();
    token.current.stop = true;
    const mine = { stop: false };
    token.current = mine;
    setLive(true);
    try {
      for (let i = start; i < parts.length; i++) {
        if (mine.stop) break;
        setStatus(scripts.current[`${i}|${lang}`] ? "" : `Hissa ${i + 1}/${parts.length}: guftagu likh raha hun… (kuch second)`);
        const lines = await writeScript(i);
        if (mine.stop) break;
        if (all && i + 1 < parts.length) void writeScript(i + 1).catch(() => undefined);
        setStatus("");
        setShownPart(i);
        setShown(lines);
        setPlaying(i);
        await speakLines(
          lines.map((l) => ({ text: l.replace(/^(Teacher|Student):\s*/i, ""), voice: /^Teacher/i.test(l) ? teacherDev : studentDev, pitch: sameVoice && /^Student/i.test(l) ? 1.25 : 1 })),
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

  const stopListening = () => { token.current.stop = true; stopDeviceSpeech(); setLive(false); setNowLine(-1); };

  const audioKey = (i: number) => `${fileKey}|${i}|${lang}|${teacherVoice}|${studentVoice}`;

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

  // Come back to everything as it was: the key (checked again by itself), the PDF's parts and the conversations already written.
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

  // Which parts already have finished audio saved in this browser?
  useEffect(() => {
    let alive = true;
    (async () => {
      const next: Record<number, string> = {};
      for (let i = 0; i < parts.length; i++) {
        const blob = await idbGet(`${fileKey}|${i}|${lang}|${teacherVoice}|${studentVoice}`);
        if (blob) next[i] = URL.createObjectURL(blob);
      }
      if (!alive) { Object.values(next).forEach(URL.revokeObjectURL); return; }
      Object.values(urlsRef.current).forEach(URL.revokeObjectURL);
      urlsRef.current = next;
      setUrls(next);
    })();
    return () => { alive = false; };
  }, [fileKey, parts, lang, teacherVoice, studentVoice]);

  const saveKey = (k: string) => { setKey(k); setModels(null); try { if (k.trim()) localStorage.setItem(KEY_STORE, k.trim()); else localStorage.removeItem(KEY_STORE); } catch { /* ignore */ } };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setStatus("PDF parh raha hun…");
    try {
      const text = await pdfToText(file, (d, t) => setStatus(`PDF parh raha hun… ${d}/${t}`));
      const p = toParts(text);
      scripts.current = {};
      setFileKey(`${file.name}|${file.size}`);
      setFileName(file.name);
      setParts(p);
      setFailed({});
      setPlaying(0);
      setStatus(p.length ? `${p.length} hisse ban gaye. "Sab hisse banao" dabayein.` : "Is mein parhne layak text nahi mila (shayad scanned PDF hai).");
    } catch {
      setStatus("PDF nahi khul saki.");
    }
    setBusy(false);
  };

  const language = lang === "ur"
    ? "Write in plain Roman Urdu (Urdu in English letters), the way two Pakistani friends talk. Keep medical terms in English."
    : "Write in plain, friendly English.";

  const writeScript = async (i: number): Promise<string[]> => {
    const sk = `${i}|${lang}`;
    const have = scripts.current[sk];
    if (have?.length) return have;
    const system = [
      "Write a podcast-style study conversation between a teacher (named Teacher) and a curious student (named Student), based ONLY on the notes the user gives.",
      language,
      "Explain every point in the notes in depth with the reasoning, simple examples and one clinical example where it fits. The Student asks the natural questions, checks understanding in their own words, and sometimes guesses wrong so the Teacher can correct it kindly.",
      "Every turn is on its own line and starts exactly with 'Teacher:' or 'Student:'. Keep turns short, one to three sentences, because it will be spoken aloud. No markdown, no bullet points, no emojis, no stage directions, no sound effects.",
      "Stay faithful to the notes. Do not invent numbers, doses or claims that are not standard. This is for learning only, never advice for a particular patient.",
    ].join(" ");
    const out = await gemini(key.trim(), textModel, {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: `Notes:\n"""\n${parts[i].text}\n"""\nNow write the conversation.` }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: 8192 },
    });
    const raw = out.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    const lines = raw.replace(/[*#`_]/g, "").split("\n").map((l) => l.trim()).filter((l) => /^(Teacher|Student)\s*:/i.test(l)).map((l) => l.replace(/^teacher\s*:/i, "Teacher:").replace(/^student\s*:/i, "Student:"));
    if (lines.length < 4) throw new ApiError("Guftagu nahi ban saki. Dobara try karein.", 0);
    scripts.current[sk] = lines;
    setScriptTick((n) => n + 1);
    return lines;
  };

  const speak = async (text: string): Promise<{ pcm: Uint8Array; rate: number }> => {
    const prompt = `Read this study conversation in a warm, natural, friendly voice, like two people talking:\n${text}`;
    const multi = { multiSpeakerVoiceConfig: { speakerVoiceConfigs: [
      { speaker: "Teacher", voiceConfig: { prebuiltVoiceConfig: { voiceName: teacherVoice } } },
      { speaker: "Student", voiceConfig: { prebuiltVoiceConfig: { voiceName: studentVoice } } },
    ] } };
    const single = { voiceConfig: { prebuiltVoiceConfig: { voiceName: teacherVoice } } };
    const call = (speechConfig: unknown) => gemini(key.trim(), ttsModel, { contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig } });
    let res: Reply;
    try {
      res = await call(multi);
    } catch (e) {
      // If this model does not take two voices, read the whole conversation in one voice rather than fail.
      if (e instanceof ApiError && e.status === 400) res = await call(single);
      else throw e;
    }
    const inline = res.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
    if (!inline?.data) throw new ApiError("Google ne awaaz wapas nahi bheji. Dobara try karein.", 0);
    const rate = Number((inline.mimeType?.match(/rate=(\d+)/) ?? [])[1] ?? 24000);
    return { pcm: b64(inline.data), rate };
  };

  /** One part: write the conversation, speak it, keep the audio. Returns "quota" when Google's free limit stops us. */
  const buildPart = async (i: number): Promise<"ok" | "quota" | "fail"> => {
    setWorking(i);
    setFailed((f) => { const n = { ...f }; delete n[i]; return n; });
    try {
      setStatus(`Hissa ${i + 1}/${parts.length}: guftagu likh raha hun…`);
      const lines = await writeScript(i);
      const chunks: string[] = [];
      let cur: string[] = [];
      let len = 0;
      for (const l of lines) {
        if (len + l.length > 1400 && cur.length) { chunks.push(cur.join("\n")); cur = []; len = 0; }
        cur.push(l); len += l.length;
      }
      if (cur.length) chunks.push(cur.join("\n"));
      const pcms: Uint8Array[] = [];
      let rate = 24000;
      for (let c = 0; c < chunks.length; c++) {
        if (stopFlag.current) return "fail";
        setStatus(`Hissa ${i + 1}/${parts.length}: awaaz bana raha hun… ${c + 1}/${chunks.length}`);
        const r = await speak(chunks[c]);
        pcms.push(r.pcm);
        rate = r.rate;
      }
      const all = new Uint8Array(pcms.reduce((n, p) => n + p.length, 0));
      let o = 0;
      for (const p of pcms) { all.set(p, o); o += p.length; }
      const blob = pcmToWav(all, rate);
      await idbPut(audioKey(i), blob);
      const url = URL.createObjectURL(blob);
      urlsRef.current = { ...urlsRef.current, [i]: url };
      setUrls(urlsRef.current);
      return "ok";
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Kuch ghalat ho gaya.";
      setFailed((f) => ({ ...f, [i]: msg }));
      setStatus(msg);
      return e instanceof ApiError && e.status === 429 ? "quota" : "fail";
    } finally {
      setWorking(-1);
    }
  };

  const run = async (only?: number) => {
    if (!textModel || !ttsModel) return;
    stopFlag.current = false;
    setBusy(true);
    const todo = only !== undefined ? [only] : parts.map((_, i) => i).filter((i) => !urlsRef.current[i]);
    let done = 0;
    for (const i of todo) {
      if (stopFlag.current) break;
      const r = await buildPart(i);
      if (r !== "ok") { setBusy(false); return; }
      done++;
    }
    setStatus(stopFlag.current ? "Ruk gaya. Jo ban chuka wo mehfooz hai." : done ? "Tayyar hai. Neeche se play karein." : "Sab hisse pehle se tayyar hain.");
    setBusy(false);
  };

  const ready = !!models && !!textModel && !!ttsModel;
  const doneCount = Object.keys(urls).length;
  const src = urls[playing];

  return (
    <main className="tl" lang="en">
      <h1>Notes Podcast</h1>
      <p className="tl-lead">Apne notes ka PDF dein. Do awaazein (teacher aur student) un par baat karti hain, taake aap sunte sunte gehrai se samjhein.</p>

      <div className="tl-card">
        <label className="tl-l" htmlFor="np-key">Aap ki Gemini key</label>
        <input id="np-key" className="tl-in" type="password" autoComplete="off" value={key} onChange={(e) => saveKey(e.target.value)} placeholder="Yahan paste karein" />
        <div className="tl-row" style={{ marginTop: 8 }}>
          <button className="tl-btn" disabled={busy || key.trim().length < 20} onClick={() => void check(key)}>{models ? "Key theek hai ✓ (dobara check)" : "Key check karein"}</button>
          {key && <button className="tl-btn alt" onClick={() => saveKey("")}>Key hata dein</button>}
        </div>
        <p className="tl-muted" style={{ marginTop: 8 }}>Ye key sirf aap ke is browser mein rehti hai aur seedha Google ko jati hai. Hamare server par kabhi nahi aati. Agli baar khud check ho jayegi.</p>
      </div>

      {ready && (
        <div className="tl-card">
          <label className="tl-l" htmlFor="np-file">PDF chunein</label>
          <input id="np-file" className="tl-in" type="file" accept="application/pdf" disabled={busy || live} onChange={(e) => void onFile(e.target.files?.[0])} />
          {fileName && <p className="tl-muted" style={{ marginTop: 6 }}>Abhi ki PDF: {fileName} ({parts.length} hisse). Agli baar dobara dene ki zaroorat nahi.</p>}
          <div className="tl-grid" style={{ marginTop: 12 }}>
            <div>
              <span className="tl-l">Zaban</span>
              <div className="tl-row">
                <button className="tl-chip" aria-pressed={lang === "ur"} onClick={() => setLang("ur")}>Roman Urdu</button>
                <button className="tl-chip" aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
              </div>
            </div>
            <div>
              <label className="tl-l" htmlFor="np-dt">Teacher ki awaaz</label>
              <select id="np-dt" className="tl-in" value={teacherDev?.voiceURI ?? ""} onChange={(e) => setTDev(e.target.value)}>
                {devVoices.length === 0 && <option value="">Is device par awaaz nahi mili</option>}
                {devVoices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{voiceLabel(v)}</option>)}
              </select>
            </div>
            <div>
              <label className="tl-l" htmlFor="np-ds">Student ki awaaz</label>
              <select id="np-ds" className="tl-in" value={studentDev?.voiceURI ?? ""} onChange={(e) => setSDev(e.target.value)}>
                {devVoices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{voiceLabel(v)}</option>)}
              </select>
            </div>
            <div>
              <label className="tl-l" htmlFor="np-rate">Raftaar: {rate.toFixed(2)}x</label>
              <input id="np-rate" type="range" min="0.7" max="1.4" step="0.05" value={rate} onChange={(e) => setRate(Number(e.target.value))} style={{ width: "100%" }} />
            </div>
            <div>
              <label className="tl-l" htmlFor="np-tm">Guftagu likhne wala model</label>
              <select id="np-tm" className="tl-in" value={textModel} onChange={(e) => setTextModel(e.target.value)}>{models?.text.map((m) => <option key={m}>{m}</option>)}</select>
            </div>
          </div>
          <p className="tl-muted" style={{ marginTop: 8 }}>★ wali awaazein zyada qudrati hain (Edge mein free). Do alag awaazein chunein taake teacher aur student alag sunayi dein.</p>
        </div>
      )}

      {ready && parts.length > 0 && (
        <div className="tl-card">
          <div className="tl-row">
            <button className="tl-btn" disabled={live || busy} onClick={() => void listen(0, true)}>Sab suno (jaldi)</button>
            {live && <button className="tl-btn alt" onClick={stopListening}>Roko</button>}
          </div>
          {status && <p className="tl-muted" role="status" style={{ marginTop: 10 }}>{status}</p>}
          <p className="tl-muted" style={{ marginTop: 8 }}>Guftagu Gemini likhta hai (har hissa kuch second) aur foran aap ki device ki awaazon mein sunayi jati hai. Likhi hui guftagu mehfooz rehti hai, dobara sunne par naya intezaar nahi.</p>
          <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0" }}>
            {parts.map((p, i) => (
              <li key={i} style={{ padding: "8px 0", borderTop: "1px solid rgba(255,255,255,.08)" }}>
                <div className="tl-row" style={{ justifyContent: "space-between" }}>
                  <span style={{ flex: 1, minWidth: 160 }}>{shownPart === i && live ? "▶ " : scripts.current[`${i}|${lang}`] ? "✓ " : ""}{p.title}</span>
                  <div className="tl-row">
                    <button className="tl-btn alt" disabled={live || busy} onClick={() => void listen(i, false)}>Suno</button>
                    {urls[i] && <button className="tl-btn alt" onClick={() => setPlaying(i)}>Gemini awaaz</button>}
                    {urls[i] && <a className="tl-btn alt" href={urls[i]} download={`notes-podcast-${i + 1}.wav`}>Download</a>}
                  </div>
                </div>
                {failed[i] && <p className="tl-muted" style={{ margin: "4px 0 0" }}>{failed[i]}</p>}
              </li>
            ))}
          </ul>
          <details style={{ marginTop: 14 }}>
            <summary className="tl-muted">Behtar awaaz (Gemini, dheema, download ke liye)</summary>
            <p className="tl-muted" style={{ marginTop: 8 }}>Ye har hissa banane mein kai minute leti hai aur aap ki free quota zyada kharch karti hai. Ho sakta hai aap ke account par chale hi na. Jo ban jaye wo mehfooz rehta hai.</p>
            <div className="tl-grid" style={{ marginTop: 8 }}>
              <div>
                <label className="tl-l" htmlFor="np-tv">Teacher (Gemini)</label>
                <select id="np-tv" className="tl-in" value={teacherVoice} onChange={(e) => setTeacherVoice(e.target.value)}>{VOICES.map((v) => <option key={v}>{v}</option>)}</select>
              </div>
              <div>
                <label className="tl-l" htmlFor="np-sv">Student (Gemini)</label>
                <select id="np-sv" className="tl-in" value={studentVoice} onChange={(e) => setStudentVoice(e.target.value)}>{VOICES.map((v) => <option key={v}>{v}</option>)}</select>
              </div>
              <div>
                <label className="tl-l" htmlFor="np-sm">Awaaz wala model</label>
                <select id="np-sm" className="tl-in" value={ttsModel} onChange={(e) => setTtsModel(e.target.value)}>{models?.tts.map((m) => <option key={m}>{m}</option>)}</select>
              </div>
            </div>
            <div className="tl-row" style={{ marginTop: 10 }}>
              <button className="tl-btn alt" disabled={busy || live || doneCount === parts.length} onClick={() => void run()}>{doneCount === 0 ? "Sab ki Gemini awaaz banao" : doneCount === parts.length ? "Sab tayyar hain" : "Baqi banao"}</button>
              {busy && <button className="tl-btn alt" onClick={() => { stopFlag.current = true; }}>Rokein</button>}
            </div>
          </details>
        </div>
      )}

      {shown.length > 0 && (
        <div className="tl-card" aria-live="polite">
          <strong>{parts[shownPart]?.title}</strong>
          {shown.map((l, i) => (
            <p key={i} style={{ margin: "6px 0", lineHeight: 1.6, background: i === nowLine ? "rgba(20,184,166,.28)" : undefined, borderRadius: 4, opacity: /^Student/i.test(l) ? 0.85 : 1 }}>{l}</p>
          ))}
        </div>
      )}

      {src && (
        <div className="tl-card">
          <strong>{parts[playing]?.title}</strong>
          <audio ref={audio} controls autoPlay key={src} src={src} onEnded={() => { const nx = Object.keys(urls).map(Number).filter((i) => i > playing).sort((a, b) => a - b)[0]; if (nx !== undefined) setPlaying(nx); }} style={{ width: "100%", marginTop: 8 }} />
          <p className="tl-muted" style={{ marginTop: 6 }}>Ek hissa khatam hone par agla tayyar hissa khud chalega.</p>
        </div>
      )}

      {!ready && status && <p className="tl-muted" role="status">{status}</p>}
      <p className="tl-warn">Ye sirf seekhne ke liye hai. Kisi mareez ki tashkhees ya ilaaj ke liye use na karein. Notes aur AI ki baat hamesha apni kitab se check karein.</p>
    </main>
  );
}
