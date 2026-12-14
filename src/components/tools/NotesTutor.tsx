"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GEMINI_VOICES, GV_STORE, KEY_STORE, groupLines, gvAudio, listTtsModels } from "./geminiVoice";
import "./tools.css";

type Lang = "en" | "ur" | "ud"; // English, Roman Urdu, Urdu script (read by a real Urdu voice)
type Section = { title: string; text: string; chapter?: string };
type Mode = "explain" | "summary" | "quiz";
type Saved = { key: string; name: string; sections: Section[]; idx: number; lang: Lang; depth: 1 | 2 | 3; cache: Record<string, string[]> };

const STORE = "pna-notes-tutor-v1";
const POS_STORE = "pna-notes-tutor-pos-v1";
type Pos = { key: string; idx: number; pos: number; exKey: string };
const readPos = (): Pos | null => { try { const v = localStorage.getItem(POS_STORE); return v ? (JSON.parse(v) as Pos) : null; } catch { return null; } };
const readSaved = (): Saved | null => { try { const v = localStorage.getItem(STORE); return v ? (JSON.parse(v) as Saved) : null; } catch { return null; } };

/** A line that looks like a chapter heading: a keyword, a number, or ALL CAPS. Kept strict so ordinary lines are not mistaken. */
const isHeading = (l: string) => l.length >= 3 && l.length <= 80 && !/[.,;:]$/.test(l) && (/^(chapter|unit|section|topic|part|lecture)\b/i.test(l) || /^\d{1,2}(\.\d{1,2}){0,2}[.)]?\s+[A-Za-z]/.test(l) || (/[A-Z]{3}/.test(l) && l === l.toUpperCase() && /[A-Z]/.test(l) && l.length >= 8 && l.length < 60));

const CHUNK = 1300;

/** Splits the notes into sections of about a page-third each, at paragraph or sentence edges. */
export function toSections(raw: string): Section[] {
  const marked = raw.replace(/\r/g, "").split("\n").map((l) => (isHeading(l.trim()) ? `\n\n\u0001${l.trim()}\n\n` : l)).join("\n");
  const paragraphs = marked.split(/\n{2,}|\n(?=[A-Z0-9][^\n]{0,70}\n)/).map((p) => p.replace(/\s+/g, " ").trim()).filter((p) => p.length > 0);
  const out: { text: string; chapter?: string }[] = [];
  let cur = "";
  let chapter: string | undefined;
  const push = () => { if (cur.trim().length > 20) out.push({ text: cur.trim(), chapter }); cur = ""; };
  for (const para of paragraphs) {
    if (para.startsWith("\u0001")) { push(); chapter = para.slice(1).trim(); continue; }
    const pieces = para.length > CHUNK ? para.match(/[^.!?]+[.!?]+\s*|[^.!?]+$/g) ?? [para] : [para];
    for (const piece of pieces) {
      if (cur.length + piece.length > CHUNK) push();
      cur += (cur ? " " : "") + piece;
    }
    if (cur.length > CHUNK * 0.7) push();
  }
  push();
  return out.map(({ text, chapter: ch }, i) => ({ title: `${i + 1}. ${ch ?? `${text.slice(0, 60).replace(/\s+\S*$/, "")}…`}`, text, chapter: ch }));
}

type PdfItem = { str?: string; hasEOL?: boolean; transform: number[] };
type PdfJs = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (src: { data: ArrayBuffer }) => { promise: Promise<{ numPages: number; getPage: (n: number) => Promise<{ getTextContent: () => Promise<{ items: PdfItem[] }> }> }> };
};

/** The PDF reader is a static file loaded in the browser only when a PDF is chosen, so it never enters the server bundle. */
export async function pdfToText(file: File, onPage: (done: number, total: number) => void): Promise<string> {
  const url = new URL("/pdfjs/pdf.min.mjs", window.location.origin).href;
  const pdfjs = (await import(/* webpackIgnore: true */ url)) as PdfJs;
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  let all = "";
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    let line = "";
    let lastY: number | null = null;
    for (const item of content.items) {
      if (typeof item.str !== "string") continue;
      const y = item.transform[5];
      if (lastY !== null && Math.abs(y - lastY) > 3) line += "\n";
      line += item.str + (item.hasEOL ? "\n" : " ");
      lastY = y;
    }
    all += line + "\n\n";
    onPage(p, doc.numPages);
  }
  return all;
}

const NATURAL = /natural|neural|online|google|enhanced|premium/i;

/* The device voice helpers below are shared with Notes Podcast, so the browser's speech engine is used from this one file only. */
export type DeviceVoice = SpeechSynthesisVoice;
export type SpokenLine = { text: string; voice?: DeviceVoice; pitch?: number };

/** The device's voices, kept current as the browser finishes loading them. */
export function useDeviceVoices(): DeviceVoice[] {
  const [v, setV] = useState<DeviceVoice[]>([]);
  useEffect(() => {
    if (typeof speechSynthesis === "undefined") return;
    const load = () => setV(speechSynthesis.getVoices());
    load();
    speechSynthesis.addEventListener("voiceschanged", load);
    return () => { speechSynthesis.removeEventListener("voiceschanged", load); speechSynthesis.cancel(); };
  }, []);
  return v;
}

export function stopDeviceSpeech() {
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
}

/** Speaks the lines one after another, each in its own voice. Resolves when done or when token.stop is set. */
export function speakLines(lines: SpokenLine[], rate: number, token: { stop: boolean }, onLine: (i: number) => void): Promise<void> {
  return new Promise((resolve) => {
    if (typeof speechSynthesis === "undefined") { resolve(); return; }
    speechSynthesis.cancel();
    const next = (i: number) => {
      if (token.stop || i >= lines.length) { resolve(); return; }
      onLine(i);
      const l = lines[i];
      const u = new SpeechSynthesisUtterance(l.text);
      if (l.voice) { u.voice = l.voice; u.lang = l.voice.lang; }
      u.rate = rate;
      u.pitch = l.pitch ?? 1;
      u.onend = () => next(i + 1);
      u.onerror = () => next(i + 1);
      speechSynthesis.speak(u);
    };
    next(0);
  });
}
const sentences = (t: string) => (t.match(/[^.!?۔؟\n]+[.!?۔؟]*/g) ?? [t]).map((s) => s.trim()).filter((s) => s.length > 1);

export function NotesTutor() {
  const [sections, setSections] = useState<Section[]>([]);
  const [idx, setIdx] = useState(0);
  const [paste, setPaste] = useState("");
  const [status, setStatus] = useState("");
  const [lang, setLang] = useState<Lang>("ud");
  const [depth, setDepth] = useState<1 | 2 | 3>(2);
  const [rate, setRate] = useState(0.95);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceUri, setVoiceUri] = useState("");
  const [explanation, setExplanation] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [cur, setCur] = useState(-1);
  const [auto, setAuto] = useState(true);
  const [question, setQuestion] = useState("");
  const [quiz, setQuiz] = useState<{ q: string; a: string }[]>([]);
  const [summary, setSummary] = useState<string[]>([]);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [fileKey, setFileKey] = useState("");
  const [fileName, setFileName] = useState("");
  const [startAt, setStartAt] = useState(0);
  const turn = useRef(0);
  const play = useRef<{ lines: string[]; i: number; onEnd?: () => void; g?: boolean } | null>(null);
  const gAudio = useRef<HTMLAudioElement | null>(null);
  const gStop = useRef<(() => void) | null>(null);
  const [engine, setEngine] = useState<"device" | "gemini">("device");
  const [gKey, setGKey] = useState("");
  const [gModels, setGModels] = useState<string[]>([]);
  const [gModel, setGModel] = useState("");
  const [gVoice, setGVoice] = useState(GEMINI_VOICES[0]);
  const [gMsg, setGMsg] = useState("");
  const exKey = useRef("");
  const wake = useRef<WakeLockSentinel | null>(null);
  const cache = useRef(new Map<string, string[]>());
  const fileKeyRef = useRef("");
  const idxRef = useRef(0);

  useEffect(() => { setSaved(readSaved()); }, []);
  useEffect(() => { fileKeyRef.current = fileKey; idxRef.current = idx; }, [fileKey, idx]);

  useEffect(() => {
    if (!fileKey || sections.length === 0) return;
    const t = setTimeout(() => {
      try {
        const entries = Object.fromEntries(cache.current);
        const payload: Saved = { key: fileKey, name: fileName, sections, idx, lang, depth, cache: entries };
        let str = JSON.stringify(payload);
        if (str.length > 2_500_000) str = JSON.stringify({ ...payload, cache: {} });
        if (str.length < 4_000_000) localStorage.setItem(STORE, str);
      } catch { /* storage full or blocked: the tutor still works */ }
    }, 600);
    return () => clearTimeout(t);
  }, [fileKey, fileName, sections, idx, lang, depth, explanation, quiz, summary]);

  useEffect(() => {
    if (typeof speechSynthesis === "undefined") return;
    const load = () => setVoices(speechSynthesis.getVoices());
    load();
    speechSynthesis.addEventListener("voiceschanged", load);
    return () => { speechSynthesis.removeEventListener("voiceschanged", load); speechSynthesis.cancel(); };
  }, []);

  const chosen = useMemo(() => {
    const byUri = voices.find((v) => v.voiceURI === voiceUri);
    if (byUri) return byUri;
    const pick = (re: RegExp) => voices.find((v) => re.test(v.lang));
    const nat = (re: RegExp) => voices.find((v) => re.test(v.lang) && NATURAL.test(v.name));
    if (lang === "ud") return nat(/^ur/i) ?? pick(/^ur[-_]PK/i) ?? pick(/^ur/i) ?? nat(/^hi/i) ?? pick(/^hi/i) ?? pick(/^en[-_]IN/i) ?? voices[0];
    return (lang === "ur" ? nat(/^en[-_]IN/i) ?? nat(/^hi/i) ?? pick(/^en[-_]IN/i) ?? pick(/^hi/i) ?? pick(/^ur/i) : nat(/^en[-_](IN|GB)/i) ?? nat(/^en/i) ?? pick(/^en[-_](IN|GB)/i)) ?? pick(/^en/i) ?? voices[0];
  }, [voices, voiceUri, lang]);

  const checkKey = useCallback(async (k: string) => {
    setGMsg("Key check kar raha hun…");
    try {
      const m = await listTtsModels(k.trim());
      setGModels(m);
      setGModel((cur) => (cur && m.includes(cur) ? cur : m[0] ?? ""));
      setGMsg(m.length ? "Key theek hai. Gemini awaaz tayyar hai." : "Key chali, lekin is account par awaaz wala (TTS) model nahi mila.");
    } catch (e) {
      setGModels([]);
      setGMsg(e instanceof Error ? e.message : "Key check nahi ho saki.");
    }
  }, []);

  useEffect(() => {
    try {
      const k = localStorage.getItem(KEY_STORE) ?? "";
      const o = JSON.parse(localStorage.getItem(GV_STORE) ?? "null") as { on?: boolean; voice?: string; model?: string } | null;
      if (k) setGKey(k);
      if (o?.voice && GEMINI_VOICES.includes(o.voice)) setGVoice(o.voice);
      if (o?.model) setGModel(o.model);
      if (o?.on && k) { setEngine("gemini"); void checkKey(k); }
    } catch { /* storage blocked: device voice only */ }
  }, [checkKey]);

  useEffect(() => {
    try { localStorage.setItem(GV_STORE, JSON.stringify({ on: engine === "gemini", voice: gVoice, model: gModel })); } catch { /* ignore */ }
  }, [engine, gVoice, gModel]);

  const keepAwake = useCallback(async (on: boolean) => {
    try {
      if (on) { if (!wake.current && "wakeLock" in navigator) wake.current = await navigator.wakeLock.request("screen"); }
      else { await wake.current?.release(); wake.current = null; }
    } catch { /* not supported or refused: reading still works */ }
  }, []);

  const stop = useCallback(() => {
    turn.current++;
    play.current = null;
    gStop.current?.();
    gStop.current = null;
    gAudio.current?.pause();
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    setSpeaking(false);
    setCur(-1);
    void keepAwake(false);
  }, [keepAwake]);

  /** Speaks sentence by sentence from `from`. The place is remembered, so a browser that pauses the voice while the page is hidden carries on from the same sentence, not from the start or further on. */
  const speakDev = useCallback((lines: string[], onEnd?: () => void, from = 0) => {
    if (typeof speechSynthesis === "undefined" || !lines.length) return;
    speechSynthesis.cancel();
    const mine = ++turn.current;
    setSpeaking(true);
    setStartAt(0);
    void keepAwake(true);
    const next = (i: number) => {
      if (mine !== turn.current) return;
      if (i >= lines.length) { play.current = null; setSpeaking(false); setCur(-1); void keepAwake(false); try { localStorage.removeItem(POS_STORE); } catch { /* ignore */ } onEnd?.(); return; }
      play.current = { lines, i, onEnd };
      setCur(i);
      try { localStorage.setItem(POS_STORE, JSON.stringify({ key: fileKeyRef.current, idx: idxRef.current, pos: i, exKey: exKey.current } satisfies Pos)); } catch { /* ignore */ }
      const u = new SpeechSynthesisUtterance(lines[i]);
      if (chosen) { u.voice = chosen; u.lang = chosen.lang; }
      u.rate = rate;
      const t0 = Date.now();
      // While the page is hidden, a sentence that "ends" far too fast was cut off by the browser: stay here and carry on from it when the page is back, instead of skipping ahead.
      const cutOff = () => Date.now() - t0 < (lines[i].length * 35) / rate;
      u.onend = () => { if (document.hidden && cutOff()) return; next(i + 1); };
      u.onerror = (e) => { if (e.error === "interrupted" || e.error === "canceled") return; next(i + 1); };
      speechSynthesis.speak(u);
    };
    next(from);
  }, [chosen, rate, keepAwake]);

  /** "Gemini awaaz": the visitor's own key makes natural speech, a short piece at a time, the next pieces are made while one plays. Any failure carries on with the device voice from the same sentence. */
  const speakG = useCallback(async (lines: string[], onEnd?: () => void, from = 0) => {
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    const mine = ++turn.current;
    setSpeaking(true);
    setStartAt(0);
    void keepAwake(true);
    const groups = groupLines(lines);
    const audio = gAudio.current ?? (gAudio.current = new Audio());
    const jobs = new Map<number, Promise<Blob>>();
    const job = (k: number) => {
      let j = jobs.get(k);
      if (!j) {
        j = gvAudio(gKey, gModels, gModel, gVoice, lang, groups[k].text).then((r) => { if (r.model !== gModel) setGModel(r.model); return r.blob; });
        j.catch(() => jobs.delete(k));
        jobs.set(k, j);
      }
      return j;
    };
    const fallback = (k: number, why: string) => {
      if (mine !== turn.current) return;
      setStatus(`${why} Device ki awaaz se jari hai.`);
      speakDev(lines, onEnd, groups[k].from);
    };
    let k = Math.max(0, groups.findIndex((g) => g.to > from));
    for (; k < groups.length; k++) {
      if (mine !== turn.current) return;
      const first = groups[k].from;
      play.current = { lines, i: Math.max(first, k === 0 ? from : first), onEnd, g: true };
      setCur(Math.max(first, k === 0 ? from : first));
      let blob: Blob;
      try {
        if (!jobs.has(k)) setStatus("Gemini awaaz bana raha hun…");
        const pending = job(k);
        for (let a = 1; a <= 2 && k + a < groups.length; a++) void job(k + a).catch(() => undefined);
        blob = await pending;
      } catch (e) {
        fallback(k, e instanceof Error ? e.message.slice(0, 120) : "Gemini awaaz nahi bani.");
        return;
      }
      if (mine !== turn.current) return;
      setStatus("");
      const url = URL.createObjectURL(blob);
      const g = groups[k];
      const total = g.text.length || 1;
      const ends = lines.slice(g.from, g.to).map((l, n, arr) => arr.slice(0, n + 1).reduce((t, x) => t + x.length + 1, 0) / (total + arr.length));
      let at = -1;
      const done = await new Promise<"end" | "stop" | "blocked">((res) => {
        gStop.current = () => res("stop");
        audio.onended = () => res("end");
        audio.onerror = () => res("blocked");
        audio.ontimeupdate = () => {
          if (!audio.duration) return;
          const f = audio.currentTime / audio.duration;
          let n = ends.findIndex((e) => f <= e);
          if (n < 0) n = ends.length - 1;
          const i = g.from + n;
          if (i !== at) {
            at = i;
            setCur(i);
            if (play.current) play.current.i = i;
            try { localStorage.setItem(POS_STORE, JSON.stringify({ key: fileKeyRef.current, idx: idxRef.current, pos: i, exKey: exKey.current } satisfies Pos)); } catch { /* ignore */ }
          }
        };
        audio.src = url;
        audio.playbackRate = rate;
        audio.play().catch(() => res("blocked"));
      });
      audio.onended = audio.onerror = audio.ontimeupdate = null;
      URL.revokeObjectURL(url);
      if (done === "stop" || mine !== turn.current) return;
      if (done === "blocked") { fallback(k, "Browser ne Gemini awaaz chalne nahi di."); return; }
    }
    if (mine !== turn.current) return;
    play.current = null;
    setSpeaking(false);
    setCur(-1);
    void keepAwake(false);
    try { localStorage.removeItem(POS_STORE); } catch { /* ignore */ }
    onEnd?.();
  }, [gKey, gModels, gModel, gVoice, lang, rate, keepAwake, speakDev]);

  const gReady = engine === "gemini" && gKey.trim().length > 10 && gModels.length > 0;
  const speak = useCallback((lines: string[], onEnd?: () => void, from = 0) => {
    if (gReady) void speakG(lines, onEnd, from);
    else speakDev(lines, onEnd, from);
  }, [gReady, speakG, speakDev]);

  // Coming back to the page: carry on from the sentence that was playing.
  useEffect(() => {
    const back = () => {
      if (document.hidden || typeof speechSynthesis === "undefined") return;
      const p = play.current;
      if (p?.g) { const a = gAudio.current; if (a && a.paused && !a.ended && a.src) void a.play().catch(() => undefined); void keepAwake(true); return; }
      if (p && (!speechSynthesis.speaking || speechSynthesis.paused)) speakDev(p.lines, p.onEnd, p.i);
      else if (p) void keepAwake(true);
    };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("pageshow", back);
    return () => { document.removeEventListener("visibilitychange", back); window.removeEventListener("pageshow", back); };
  }, [speakDev, keepAwake]);

  const load = (text: string, key: string, name: string) => {
    const s = toSections(text);
    stop();
    setSections(s);
    setIdx(0);
    setExplanation([]);
    setQuiz([]);
    setSummary([]);
    setFileKey(key);
    setFileName(name);
    cache.current.clear();
    setStatus(s.length ? `${s.length} sections ban gaye. Pehle section se shuru karein.` : "Is mein parhne layak text nahi mila (shayad scanned PDF hai).");
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setStatus("PDF parh raha hun…");
    try {
      const text = await pdfToText(file, (d, t) => setStatus(`PDF parh raha hun… ${d}/${t}`));
      load(text, `${file.name}|${file.size}`, file.name);
    } catch {
      setStatus("PDF nahi khul saki. Dobara try karein ya text paste karein.");
    }
    setBusy(false);
  };

  /** One request to the tutor; the answer is kept so reading the same part again never calls the AI twice. */
  const ask = async (mode: Mode, text: string, key: string, extra = ""): Promise<string | null> => {
    const hit = cache.current.get(key);
    if (hit) return hit.join("\n");
    setBusy(true);
    setStatus(mode === "quiz" ? "Sawal bana raha hun…" : mode === "summary" ? "Khulasa bana raha hun…" : "Samjha raha hun…");
    try {
      const res = await fetch("/api/notes-tutor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, lang, depth, extra, mode }) });
      const data = (await res.json()) as { explanation?: string; error?: string };
      if (!res.ok || !data.explanation) { setStatus(data.error ?? "Jawab nahi aaya. Dobara try karein."); setBusy(false); return null; }
      cache.current.set(key, data.explanation.split("\n"));
      setStatus("");
      setBusy(false);
      return data.explanation;
    } catch {
      setStatus("Network ka masla hai. Dobara try karein.");
      setBusy(false);
      return null;
    }
  };

  const explain = async (index: number, extra = "", playNow = true) => {
    const sec = sections[index];
    if (!sec) return;
    stop();
    const key = `explain|${index}|${lang}|${depth}|${extra}`;
    exKey.current = key;
    const cached = cache.current.get(key);
    const lines = cached ?? (await ask("explain", sec.text, key, extra).then((a) => (a ? sentences(a) : null)));
    if (!lines) return;
    if (!cached) cache.current.set(key, lines);
    setExplanation(lines);
    if (playNow) speak(lines, () => advance(index));
  };

  const groupText = (index: number) => {
    const ch = sections[index]?.chapter;
    const group = ch ? sections.filter((s) => s.chapter === ch) : sections.slice(index, index + 3);
    return { text: group.map((s) => s.text).join(" ").slice(0, 3600), label: ch ?? "Ye aur agle hisse" };
  };

  const summarise = async () => {
    stop();
    const g = groupText(idx);
    const key = `summary|${g.label}|${idx}|${lang}`;
    const a = await ask("summary", g.text, key);
    if (!a) return;
    const lines = sentences(a);
    setSummary(lines);
    speak(lines);
  };

  const makeQuiz = async () => {
    stop();
    const key = `quiz|${idx}|${lang}`;
    const a = await ask("quiz", sections[idx].text, key);
    if (!a) return;
    const items: { q: string; a: string }[] = [];
    for (const line of a.split("\n")) {
      const t = line.trim();
      if (/^Q\s*[:.)]/i.test(t)) items.push({ q: t.replace(/^Q\s*[:.)]\s*/i, ""), a: "" });
      else if (/^A\s*[:.)]/i.test(t) && items.length) items[items.length - 1].a = t.replace(/^A\s*[:.)]\s*/i, "");
    }
    if (!items.length) { setStatus("Sawal nahi ban sake. Dobara try karein."); return; }
    setQuiz(items.filter((i) => i.q));
  };

  const resume = () => {
    if (!saved) return;
    stop();
    cache.current = new Map(Object.entries(saved.cache ?? {}));
    setSections(saved.sections);
    setIdx(Math.min(saved.idx, saved.sections.length - 1));
    setLang(saved.lang);
    setDepth(saved.depth);
    setFileKey(saved.key);
    setFileName(saved.name);
    setExplanation([]);
    setStartAt(0);
    const at = readPos();
    const hit = at && at.key === saved.key && at.idx === Math.min(saved.idx, saved.sections.length - 1) ? cache.current.get(at.exKey) : undefined;
    if (at && hit) { exKey.current = at.exKey; setExplanation(hit); setStartAt(Math.min(at.pos, hit.length - 1)); }
    setStatus(`"${saved.name}" wahin se shuru: section ${saved.idx + 1}${hit && at ? `, jumla ${at.pos + 1}` : ""}.`);
    setSaved(null);
  };

  const forget = () => { try { localStorage.removeItem(STORE); } catch { /* ignore */ } setSaved(null); };

  const advance = (from: number) => {
    if (!auto) return;
    if (from + 1 < sections.length) { setIdx(from + 1); void explain(from + 1); }
  };

  const go = (i: number) => { stop(); setIdx(i); setExplanation([]); setQuiz([]); setSummary([]); };
  const chapters = sections.reduce<{ name: string; at: number }[]>((acc, s, i) => (s.chapter && acc[acc.length - 1]?.name !== s.chapter ? [...acc, { name: s.chapter, at: i }] : acc), []);
  const sec = sections[idx];
  const score = (v: SpeechSynthesisVoice) => (lang === "ud" && /^ur/i.test(v.lang) ? 2 : 0) + (NATURAL.test(v.name) ? 1 : 0);
  const langVoices = voices.filter((v) => /^(en|hi|ur)/i.test(v.lang)).sort((a, b) => score(b) - score(a));
  const hasUrdu = voices.some((v) => /^ur/i.test(v.lang));

  return (
    <main className="tl" lang="en">
      <h1>Notes Tutor</h1>
      <p className="tl-lead">Apne notes ka PDF dein. Har section ko aasan zaban mein gehrai se samjha kar awaaz mein sunaya jayega.</p>

      <div className="tl-card">
        <label className="tl-l" htmlFor="nt-file">PDF chunein</label>
        <input id="nt-file" className="tl-in" type="file" accept="application/pdf" disabled={busy} onChange={(e) => void onFile(e.target.files?.[0])} />
        <details style={{ marginTop: 10 }}>
          <summary className="tl-muted">Ya text paste karein</summary>
          <textarea className="tl-in" rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Notes yahan paste karein" />
          <button className="tl-btn alt" style={{ marginTop: 8 }} disabled={paste.trim().length < 30} onClick={() => load(paste, `paste|${paste.length}|${paste.slice(0, 40)}`, "Paste kiya hua text")}>Is text ko use karein</button>
        </details>
        {status && <p className="tl-muted" role="status" style={{ marginTop: 10 }}>{status}</p>}
        <p className="tl-muted" style={{ marginTop: 8 }}>PDF aap ke phone/computer mein hi parhi jati hai. Sirf wo ek section jo aap sunna chahte hain, samjhane ke liye bheja jata hai.</p>
      </div>

      {saved && sections.length === 0 && (
        <div className="tl-card">
          <strong>Pichla session mila</strong>
          <p className="tl-muted" style={{ margin: "6px 0 10px" }}>{saved.name}: section {saved.idx + 1} / {saved.sections.length}</p>
          <div className="tl-row">
            <button className="tl-btn" onClick={resume}>Wahin se jari rakhein</button>
            <button className="tl-btn alt" onClick={forget}>Bhool jao</button>
          </div>
        </div>
      )}

      {sections.length > 0 && (
        <>
          <div className="tl-card">
            <div className="tl-grid">
              <div>
                <span className="tl-l">Zaban</span>
                <div className="tl-row">
                  <button className="tl-chip" aria-pressed={lang === "ud"} onClick={() => setLang("ud")}>اردو (Pakistani awaaz)</button>
                  <button className="tl-chip" aria-pressed={lang === "ur"} onClick={() => setLang("ur")}>Roman Urdu</button>
                  <button className="tl-chip" aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
                </div>
              </div>
              <div>
                <span className="tl-l">Kitni gehrai</span>
                <div className="tl-row">
                  {([1, 2, 3] as const).map((d) => (
                    <button key={d} className="tl-chip" aria-pressed={depth === d} onClick={() => setDepth(d)}>{d === 1 ? "Aasan" : d === 2 ? "Detail" : "Bohat gehra"}</button>
                  ))}
                </div>
              </div>
              <div>
                <label className="tl-l" htmlFor="nt-voice">Awaaz</label>
                <select id="nt-voice" className="tl-in" value={voiceUri || chosen?.voiceURI || ""} onChange={(e) => setVoiceUri(e.target.value)}>
                  {langVoices.length === 0 && <option value="">Is device par awaaz nahi mili</option>}
                  {langVoices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{NATURAL.test(v.name) ? "★ " : ""}{v.name} ({v.lang})</option>)}
                </select>
              </div>
              <div>
                <label className="tl-l" htmlFor="nt-rate">Raftaar: {rate.toFixed(2)}x</label>
                <input id="nt-rate" type="range" min="0.6" max="1.4" step="0.05" value={rate} onChange={(e) => setRate(Number(e.target.value))} style={{ width: "100%" }} />
              </div>
            </div>
            <div style={{ marginTop: 12 }}>
              <span className="tl-l">Kis se parhwayein</span>
              <div className="tl-row">
                <button className="tl-chip" aria-pressed={engine === "device"} onClick={() => { stop(); setEngine("device"); }}>Device ki awaaz</button>
                <button className="tl-chip" aria-pressed={engine === "gemini"} onClick={() => { stop(); setEngine("gemini"); if (gKey && !gModels.length) void checkKey(gKey); }}>Gemini awaaz (tajurba)</button>
              </div>
              {engine === "gemini" && (
                <div style={{ marginTop: 8 }}>
                  <p className="tl-muted" style={{ margin: "0 0 6px" }}>Zyada qudrati insani awaaz, lekin har hissa bannay mein kuch second leta hai (agla hissa peechay se banta rehta hai). Aap ki key sirf aap ke browser mein rehti hai aur sirf Google ko jati hai. Kuch na chale to khud device ki awaaz par aa jata hai.</p>
                  <div className="tl-row">
                    <input className="tl-in" style={{ flex: 1, minWidth: 220 }} type="password" autoComplete="off" value={gKey} onChange={(e) => { setGKey(e.target.value); setGModels([]); try { if (e.target.value.trim()) localStorage.setItem(KEY_STORE, e.target.value.trim()); else localStorage.removeItem(KEY_STORE); } catch { /* ignore */ } }} placeholder="Gemini API key (AIza…)" aria-label="Gemini API key" />
                    <button className="tl-btn alt" disabled={gKey.trim().length < 10} onClick={() => void checkKey(gKey)}>Key check karo</button>
                  </div>
                  {gModels.length > 0 && (
                    <div className="tl-row" style={{ marginTop: 8 }}>
                      <label className="tl-l" htmlFor="nt-gv" style={{ margin: 0 }}>Gemini awaaz</label>
                      <select id="nt-gv" className="tl-in" style={{ maxWidth: 200 }} value={gVoice} onChange={(e) => setGVoice(e.target.value)}>
                        {GEMINI_VOICES.map((v) => <option key={v} value={v}>{v}</option>)}
                      </select>
                    </div>
                  )}
                  {gMsg && <p className="tl-muted" role="status" style={{ margin: "6px 0 0" }}>{gMsg}</p>}
                  {lang === "ur" && <p className="tl-warn" style={{ marginTop: 6 }}>Gemini ke liye "اردو (Pakistani awaaz)" zaban chunein, wo Roman Urdu se behtar parhta hai.</p>}
                </div>
              )}
            </div>
            <label className="tl-muted" style={{ display: "block", marginTop: 10 }}>
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Ek section ke baad agla khud shuru ho
            </label>
            <p className="tl-muted" style={{ marginTop: 6 }}>★ wali awaazein zyada qudrati hain. Microsoft Edge mein ye free milti hain (maslan "Natural" wali). {lang === "ur" ? "Roman Urdu ke liye English-India ya Hindi awaaz behtar chalti hai." : ""}</p>
            {lang === "ud" && !hasUrdu && voices.length > 0 && <p className="tl-warn" style={{ marginTop: 6 }}>Is device par Urdu awaaz nahi mili. Microsoft Edge kholein (isme "Asad" aur "Uzma" Natural Urdu awaazein free hain), ya Android mein Settings, Text-to-speech, Google, Languages mein Urdu (Pakistan) install karein. Tab tak Roman Urdu chunein.</p>}
          </div>

          <div className="tl-card">
            <div className="tl-row" style={{ justifyContent: "space-between" }}>
              <strong>Section {idx + 1} / {sections.length}</strong>
              <div className="tl-row">
                <button className="tl-btn alt" disabled={idx === 0} onClick={() => go(idx - 1)}>Pichla</button>
                <button className="tl-btn alt" disabled={idx >= sections.length - 1} onClick={() => go(idx + 1)}>Agla</button>
              </div>
            </div>
            {chapters.length > 1 && (
              <div style={{ marginTop: 10 }}>
                <label className="tl-l" htmlFor="nt-ch">Chapter chunein</label>
                <select id="nt-ch" className="tl-in" value={sections[idx]?.chapter ?? ""} onChange={(e) => { const c = chapters.find((x) => x.name === e.target.value); if (c) go(c.at); }}>
                  {chapters.map((c) => <option key={c.at} value={c.name}>{c.name}</option>)}
                </select>
              </div>
            )}
            <div className="tl-bar" style={{ margin: "10px 0" }}><i style={{ width: `${((idx + 1) / sections.length) * 100}%` }} /></div>
            <details>
              <summary className="tl-muted">Aap ke notes ka ye hissa</summary>
              <p style={{ whiteSpace: "pre-wrap", opacity: 0.85 }}>{sec?.text}</p>
            </details>
            <div className="tl-row" style={{ marginTop: 12 }}>
              <button className="tl-btn" disabled={busy} onClick={() => void explain(idx)}>{explanation.length ? "Dobara samjhao" : "Samjhao aur suna do"}</button>
              {explanation.length > 0 && !speaking && startAt > 0 && <button className="tl-btn" onClick={() => speak(explanation, () => advance(idx), startAt)}>Wahin se suno (jumla {startAt + 1})</button>}
              {explanation.length > 0 && !speaking && <button className="tl-btn alt" onClick={() => speak(explanation, () => advance(idx))}>{startAt > 0 ? "Shuru se suno" : "Dobara suno"}</button>}
              {speaking && <button className="tl-btn alt" onClick={stop}>Roko</button>}
              <button className="tl-btn alt" disabled={busy} onClick={() => void summarise()}>{sections[idx]?.chapter ? "Chapter ka 1 minute ka khulasa" : "Khulasa"}</button>
              <button className="tl-btn alt" disabled={busy} onClick={() => void makeQuiz()}>Mera imtihan lo</button>
              {depth < 3 && explanation.length > 0 && <button className="tl-btn alt" disabled={busy} onClick={() => { setDepth(3); void explain(idx, "Explain this again in much more depth.") }}>Aur gehra samjhao</button>}
            </div>
          </div>

          {summary.length > 0 && (
            <div className="tl-card" aria-live="polite">
              <strong>Khulasa</strong>
              <p style={{ lineHeight: 1.75, margin: "6px 0 0" }}>{summary.join(" ")}</p>
            </div>
          )}

          {quiz.length > 0 && (
            <div className="tl-card">
              <strong>Imtihan: pehle khud jawab sochein</strong>
              {quiz.map((it, i) => (
                <details key={i} style={{ marginTop: 10 }}>
                  <summary>{i + 1}. {it.q}</summary>
                  <p style={{ margin: "6px 0 0", opacity: 0.9 }}>{it.a}</p>
                  <button className="tl-btn alt" style={{ marginTop: 6 }} onClick={() => speak([it.q, it.a])}>Suno</button>
                </details>
              ))}
            </div>
          )}

          {explanation.length > 0 && (
            <div className="tl-card" aria-live="polite">
              <p dir={lang === "ud" ? "rtl" : undefined} lang={lang === "ud" ? "ur" : undefined} style={{ lineHeight: lang === "ud" ? 2.1 : 1.75, fontSize: lang === "ud" ? "1.15em" : undefined, margin: 0 }}>
                {explanation.map((s, i) => <span key={i} style={{ background: i === cur ? "rgba(20,184,166,.28)" : undefined, borderRadius: 4 }}>{s} </span>)}
              </p>
              <div style={{ marginTop: 14 }}>
                <label className="tl-l" htmlFor="nt-q">Is hisse par koi sawal?</label>
                <div className="tl-row">
                  <input id="nt-q" className="tl-in" style={{ flex: 1, minWidth: 200 }} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="maslan: ye kyun hota hai?" />
                  <button className="tl-btn" disabled={busy || question.trim().length < 3} onClick={() => { void explain(idx, question.trim()); setQuestion(""); }}>Poochein</button>
                </div>
              </div>
            </div>
          )}
          <p className="tl-warn">Ye sirf seekhne ke liye hai. Kisi mareez ki tashkhees ya ilaaj ke liye use na karein. Notes mein ghalti ho to ye bata sakta hai, lekin final jawab hamesha apni kitab se check karein.</p>
        </>
      )}
    </main>
  );
}
