"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { pdfToText, toSections } from "./NotesTutor";
import "./tools.css";

/**
 * Notes Podcast: notes in, a two-voice study conversation out (a teacher and a student).
 * Everything runs in this browser. The visitor's own Gemini key is kept in this browser only and is sent only to Google,
 * never to our server, so it costs us nothing and adds nothing to the Worker.
 */

const API = "https://generativelanguage.googleapis.com/v1beta";
const KEY_STORE = "pna-notes-podcast-key";
const VOICES = ["Kore", "Puck", "Aoede", "Charon", "Zephyr", "Fenrir", "Leda", "Orus", "Sulafat", "Achird"];
const PART_CHARS = 8500;

type Lang = "en" | "ur";
type Part = { title: string; text: string };
type Models = { text: string[]; tts: string[] };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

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
  if (!res.ok) throw new Error(data.error?.message ?? "Key check nahi ho saki.");
  const ok = (data.models ?? []).filter((m) => m.supportedGenerationMethods?.includes("generateContent")).map((m) => m.name.replace(/^models\//, ""));
  const tts = rank(ok.filter((n) => /tts/i.test(n) && !/lite/i.test(n))).concat(rank(ok.filter((n) => /tts/i.test(n) && /lite/i.test(n))));
  const text = rank(ok.filter((n) => /^gemini-/i.test(n) && /flash/i.test(n) && !/tts|image|live|audio|embed|robotics|computer|native/i.test(n) && !/lite/i.test(n)))
    .concat(rank(ok.filter((n) => /^gemini-/i.test(n) && /flash-lite/i.test(n) && !/tts|image|live|audio/i.test(n))));
  return { text, tts };
}

type Reply = { candidates?: { content?: { parts?: { text?: string; inlineData?: { data: string; mimeType?: string } }[] } }[]; error?: { message?: string } };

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
    if (res.status === 429) throw new Error("Aaj ki free limit ya per-minute limit lag gayi. Thori der baad ya kal dobara try karein.");
    throw new Error(msg);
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
  const [parts, setParts] = useState<Part[]>([]);
  const [partIdx, setPartIdx] = useState(0);
  const [lang, setLang] = useState<Lang>("ur");
  const [teacherVoice, setTeacherVoice] = useState("Kore");
  const [studentVoice, setStudentVoice] = useState("Puck");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [script, setScript] = useState<string[]>([]);
  const [tracks, setTracks] = useState<string[]>([]);
  const [trackNo, setTrackNo] = useState(0);
  const [download, setDownload] = useState("");
  const stopFlag = useRef(false);
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => { try { setKey(localStorage.getItem(KEY_STORE) ?? ""); } catch { /* storage blocked */ } }, []);

  const saveKey = (k: string) => { setKey(k); setModels(null); try { if (k.trim()) localStorage.setItem(KEY_STORE, k.trim()); else localStorage.removeItem(KEY_STORE); } catch { /* ignore */ } };

  const check = async () => {
    setBusy(true);
    setStatus("Key check kar raha hun…");
    try {
      const m = await listModels(key.trim());
      setModels(m);
      setTextModel(m.text[0] ?? "");
      setTtsModel(m.tts[0] ?? "");
      setStatus(m.text.length && m.tts.length ? "Key theek hai. Ab PDF chunein." : "Key chali, lekin is account par awaaz wala (TTS) model nahi mila.");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Key check nahi ho saki.");
    }
    setBusy(false);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setStatus("PDF parh raha hun…");
    try {
      const text = await pdfToText(file, (d, t) => setStatus(`PDF parh raha hun… ${d}/${t}`));
      const p = toParts(text);
      setParts(p);
      setPartIdx(0);
      setScript([]); setTracks([]); setDownload("");
      setStatus(p.length ? `${p.length} hisse ban gaye. Aik chunein.` : "Is mein parhne layak text nahi mila (shayad scanned PDF hai).");
    } catch {
      setStatus("PDF nahi khul saki.");
    }
    setBusy(false);
  };

  const language = lang === "ur"
    ? "Write in plain Roman Urdu (Urdu in English letters), the way two Pakistani friends talk. Keep medical terms in English."
    : "Write in plain, friendly English.";

  const make = async () => {
    const part = parts[partIdx];
    if (!part || !textModel || !ttsModel) return;
    stopFlag.current = false;
    setBusy(true);
    setScript([]); setTracks([]); setTrackNo(0); setDownload("");
    try {
      setStatus("Guftagu likh raha hun…");
      const system = [
        "Write a podcast-style study conversation between a teacher (named Teacher) and a curious student (named Student), based ONLY on the notes the user gives.",
        language,
        "Explain every point in the notes in depth with the reasoning, simple examples and one clinical example where it fits. The Student asks the natural questions, checks understanding in their own words, and sometimes guesses wrong so the Teacher can correct it kindly.",
        "Every turn is on its own line and starts exactly with 'Teacher:' or 'Student:'. Keep turns short, one to three sentences, because it will be spoken aloud. No markdown, no bullet points, no emojis, no stage directions, no sound effects.",
        "Stay faithful to the notes. Do not invent numbers, doses or claims that are not standard. This is for learning only, never advice for a particular patient.",
      ].join(" ");
      const out = await gemini(key.trim(), textModel, {
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: `Notes:\n"""\n${part.text}\n"""\nNow write the conversation.` }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 8192 },
      });
      const raw = out.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      const lines = raw.replace(/[*#`_]/g, "").split("\n").map((l) => l.trim()).filter((l) => /^(Teacher|Student)\s*:/i.test(l)).map((l) => l.replace(/^teacher\s*:/i, "Teacher:").replace(/^student\s*:/i, "Student:"));
      if (lines.length < 4) throw new Error("Guftagu nahi ban saki. Dobara try karein.");
      setScript(lines);

      const chunks: string[][] = [];
      let cur: string[] = [];
      let len = 0;
      for (const l of lines) {
        if (len + l.length > 1400 && cur.length) { chunks.push(cur); cur = []; len = 0; }
        cur.push(l); len += l.length;
      }
      if (cur.length) chunks.push(cur);

      const pcms: Uint8Array[] = [];
      let rate = 24000;
      const urls: string[] = [];
      for (let i = 0; i < chunks.length; i++) {
        if (stopFlag.current) break;
        setStatus(`Awaaz bana raha hun… ${i + 1}/${chunks.length}`);
        const res = await gemini(key.trim(), ttsModel, {
          contents: [{ parts: [{ text: `Read this study conversation in a warm, natural, friendly voice, like two people talking:\n${chunks[i].join("\n")}` }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { multiSpeakerVoiceConfig: { speakerVoiceConfigs: [
              { speaker: "Teacher", voiceConfig: { prebuiltVoiceConfig: { voiceName: teacherVoice } } },
              { speaker: "Student", voiceConfig: { prebuiltVoiceConfig: { voiceName: studentVoice } } },
            ] } },
          },
        });
        const inline = res.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
        if (!inline?.data) throw new Error("Awaaz wapas nahi aayi. Dobara try karein.");
        rate = Number((inline.mimeType?.match(/rate=(\d+)/) ?? [])[1] ?? rate);
        const pcm = b64(inline.data);
        pcms.push(pcm);
        urls.push(URL.createObjectURL(pcmToWav(pcm, rate)));
        setTracks([...urls]);
        if (i === 0) setTrackNo(0);
      }
      if (pcms.length) {
        const all = new Uint8Array(pcms.reduce((n, p) => n + p.length, 0));
        let o = 0;
        for (const p of pcms) { all.set(p, o); o += p.length; }
        setDownload(URL.createObjectURL(pcmToWav(all, rate)));
        setStatus("Tayyar hai. Play dabayein ya download karein.");
      }
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Kuch ghalat ho gaya. Dobara try karein.");
    }
    setBusy(false);
  };

  useEffect(() => {
    if (tracks.length && audio.current && trackNo === 0 && audio.current.paused && !audio.current.currentTime) void audio.current.play().catch(() => {});
  }, [tracks.length, trackNo]);

  const onEnded = () => {
    if (trackNo + 1 < tracks.length) setTrackNo(trackNo + 1);
  };
  useEffect(() => { if (trackNo > 0 && audio.current) void audio.current.play().catch(() => {}); }, [trackNo]);

  const ready = useMemo(() => !!models && !!textModel && !!ttsModel, [models, textModel, ttsModel]);

  return (
    <main className="tl" lang="en">
      <h1>Notes Podcast</h1>
      <p className="tl-lead">Apne notes ka PDF dein. Do awaazein (teacher aur student) un par baat karti hain, taake aap sunte sunte gehrai se samjhein.</p>

      <div className="tl-card">
        <label className="tl-l" htmlFor="np-key">Aap ki Gemini key</label>
        <input id="np-key" className="tl-in" type="password" autoComplete="off" value={key} onChange={(e) => saveKey(e.target.value)} placeholder="Yahan paste karein" />
        <div className="tl-row" style={{ marginTop: 8 }}>
          <button className="tl-btn" disabled={busy || key.trim().length < 20} onClick={() => void check()}>Key check karein</button>
          {key && <button className="tl-btn alt" onClick={() => saveKey("")}>Key hata dein</button>}
        </div>
        <p className="tl-muted" style={{ marginTop: 8 }}>Ye key sirf aap ke is browser mein rehti hai aur seedha Google ko jati hai. Hamare server par kabhi nahi aati.</p>
        {status && <p className="tl-muted" role="status" style={{ marginTop: 8 }}>{status}</p>}
      </div>

      {ready && (
        <div className="tl-card">
          <label className="tl-l" htmlFor="np-file">PDF chunein</label>
          <input id="np-file" className="tl-in" type="file" accept="application/pdf" disabled={busy} onChange={(e) => void onFile(e.target.files?.[0])} />
          <div className="tl-grid" style={{ marginTop: 12 }}>
            <div>
              <span className="tl-l">Zaban</span>
              <div className="tl-row">
                <button className="tl-chip" aria-pressed={lang === "ur"} onClick={() => setLang("ur")}>Roman Urdu</button>
                <button className="tl-chip" aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
              </div>
            </div>
            <div>
              <label className="tl-l" htmlFor="np-tv">Teacher ki awaaz</label>
              <select id="np-tv" className="tl-in" value={teacherVoice} onChange={(e) => setTeacherVoice(e.target.value)}>{VOICES.map((v) => <option key={v}>{v}</option>)}</select>
            </div>
            <div>
              <label className="tl-l" htmlFor="np-sv">Student ki awaaz</label>
              <select id="np-sv" className="tl-in" value={studentVoice} onChange={(e) => setStudentVoice(e.target.value)}>{VOICES.map((v) => <option key={v}>{v}</option>)}</select>
            </div>
            <div>
              <label className="tl-l" htmlFor="np-tm">Likhne wala model</label>
              <select id="np-tm" className="tl-in" value={textModel} onChange={(e) => setTextModel(e.target.value)}>{models?.text.map((m) => <option key={m}>{m}</option>)}</select>
            </div>
            <div>
              <label className="tl-l" htmlFor="np-sm">Awaaz wala model</label>
              <select id="np-sm" className="tl-in" value={ttsModel} onChange={(e) => setTtsModel(e.target.value)}>{models?.tts.map((m) => <option key={m}>{m}</option>)}</select>
            </div>
          </div>
        </div>
      )}

      {ready && parts.length > 0 && (
        <div className="tl-card">
          <label className="tl-l" htmlFor="np-part">Kaunsa hissa sunna hai</label>
          <select id="np-part" className="tl-in" value={partIdx} onChange={(e) => { setPartIdx(Number(e.target.value)); setScript([]); setTracks([]); setDownload(""); }}>
            {parts.map((p, i) => <option key={i} value={i}>{p.title}</option>)}
          </select>
          <div className="tl-row" style={{ marginTop: 12 }}>
            <button className="tl-btn" disabled={busy} onClick={() => void make()}>Podcast banao</button>
            {busy && <button className="tl-btn alt" onClick={() => { stopFlag.current = true; }}>Rokein</button>}
          </div>
          <p className="tl-muted" style={{ marginTop: 8 }}>Aik hissa banane mein kuch minute lagte hain, aur har baar aap ki free quota kharch hoti hai.</p>
        </div>
      )}

      {tracks.length > 0 && (
        <div className="tl-card">
          <strong>Sunein</strong>
          <audio ref={audio} controls src={tracks[trackNo]} onEnded={onEnded} style={{ width: "100%", marginTop: 8 }} />
          <p className="tl-muted" style={{ marginTop: 6 }}>Tukra {trackNo + 1} / {tracks.length}{busy ? " (baqi bante ja rahe hain)" : ""}</p>
          {download && <a className="tl-btn alt" style={{ display: "inline-block", marginTop: 8 }} href={download} download="notes-podcast.wav">Poora audio download karein</a>}
        </div>
      )}

      {script.length > 0 && (
        <div className="tl-card">
          <details>
            <summary>Likhi hui guftagu dekhein</summary>
            {script.map((l, i) => <p key={i} style={{ margin: "6px 0", opacity: 0.9 }}>{l}</p>)}
          </details>
        </div>
      )}
      <p className="tl-warn">Ye sirf seekhne ke liye hai. Kisi mareez ki tashkhees ya ilaaj ke liye use na karein. Notes aur AI ki baat hamesha apni kitab se check karein.</p>
    </main>
  );
}
