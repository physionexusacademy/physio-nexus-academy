"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./tools.css";

type Lang = "en" | "ur";
type Section = { title: string; text: string };

const CHUNK = 1300;

/** Splits the notes into sections of about a page-third each, at paragraph or sentence edges. */
function toSections(raw: string): Section[] {
  const paragraphs = raw.replace(/\r/g, "").split(/\n{2,}|\n(?=[A-Z0-9][^\n]{0,70}\n)/).map((p) => p.replace(/\s+/g, " ").trim()).filter((p) => p.length > 0);
  const out: string[] = [];
  let cur = "";
  const push = () => { if (cur.trim().length > 20) out.push(cur.trim()); cur = ""; };
  for (const para of paragraphs) {
    const pieces = para.length > CHUNK ? para.match(/[^.!?]+[.!?]+\s*|[^.!?]+$/g) ?? [para] : [para];
    for (const piece of pieces) {
      if (cur.length + piece.length > CHUNK) push();
      cur += (cur ? " " : "") + piece;
    }
    if (cur.length > CHUNK * 0.7) push();
  }
  push();
  return out.map((text, i) => ({ title: `${i + 1}. ${text.slice(0, 60).replace(/\s+\S*$/, "")}…`, text }));
}

type PdfItem = { str?: string; hasEOL?: boolean; transform: number[] };
type PdfJs = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (src: { data: ArrayBuffer }) => { promise: Promise<{ numPages: number; getPage: (n: number) => Promise<{ getTextContent: () => Promise<{ items: PdfItem[] }> }> }> };
};

/** The PDF reader is a static file loaded in the browser only when a PDF is chosen, so it never enters the server bundle. */
async function pdfToText(file: File, onPage: (done: number, total: number) => void): Promise<string> {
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

const sentences = (t: string) => (t.match(/[^.!?\n]+[.!?]*/g) ?? [t]).map((s) => s.trim()).filter((s) => s.length > 1);

export function NotesTutor() {
  const [sections, setSections] = useState<Section[]>([]);
  const [idx, setIdx] = useState(0);
  const [paste, setPaste] = useState("");
  const [status, setStatus] = useState("");
  const [lang, setLang] = useState<Lang>("ur");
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
  const turn = useRef(0);
  const cache = useRef(new Map<string, string[]>());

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
    return (lang === "ur" ? pick(/^en[-_]IN/i) ?? pick(/^hi/i) ?? pick(/^ur/i) : pick(/^en[-_](IN|GB)/i)) ?? pick(/^en/i) ?? voices[0];
  }, [voices, voiceUri, lang]);

  const stop = useCallback(() => {
    turn.current++;
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    setSpeaking(false);
    setCur(-1);
  }, []);

  const speak = useCallback((lines: string[], onEnd?: () => void) => {
    if (typeof speechSynthesis === "undefined" || !lines.length) return;
    speechSynthesis.cancel();
    const mine = ++turn.current;
    setSpeaking(true);
    const next = (i: number) => {
      if (mine !== turn.current) return;
      if (i >= lines.length) { setSpeaking(false); setCur(-1); onEnd?.(); return; }
      setCur(i);
      const u = new SpeechSynthesisUtterance(lines[i]);
      if (chosen) { u.voice = chosen; u.lang = chosen.lang; }
      u.rate = rate;
      u.onend = () => next(i + 1);
      u.onerror = () => next(i + 1);
      speechSynthesis.speak(u);
    };
    next(0);
  }, [chosen, rate]);

  const load = (text: string) => {
    const s = toSections(text);
    stop();
    setSections(s);
    setIdx(0);
    setExplanation([]);
    cache.current.clear();
    setStatus(s.length ? `${s.length} sections ban gaye. Pehle section se shuru karein.` : "Is mein parhne layak text nahi mila (shayad scanned PDF hai).");
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setStatus("PDF parh raha hun…");
    try {
      const text = await pdfToText(file, (d, t) => setStatus(`PDF parh raha hun… ${d}/${t}`));
      load(text);
    } catch {
      setStatus("PDF nahi khul saki. Dobara try karein ya text paste karein.");
    }
    setBusy(false);
  };

  const explain = async (index: number, extra = "", playNow = true) => {
    const sec = sections[index];
    if (!sec) return;
    const key = `${index}|${lang}|${depth}|${extra}`;
    stop();
    const hit = cache.current.get(key);
    if (hit) { setExplanation(hit); if (playNow) speak(hit, () => advance(index)); return; }
    setBusy(true);
    setStatus("Samjha raha hun…");
    try {
      const res = await fetch("/api/notes-tutor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: sec.text, lang, depth, extra }) });
      const data = (await res.json()) as { explanation?: string; error?: string };
      if (!res.ok || !data.explanation) { setStatus(data.error ?? "Explain nahi ho saka. Dobara try karein."); setBusy(false); return; }
      const lines = sentences(data.explanation);
      cache.current.set(key, lines);
      setExplanation(lines);
      setStatus("");
      if (playNow) speak(lines, () => advance(index));
    } catch {
      setStatus("Network ka masla hai. Dobara try karein.");
    }
    setBusy(false);
  };

  const advance = (from: number) => {
    if (!auto) return;
    if (from + 1 < sections.length) { setIdx(from + 1); void explain(from + 1); }
  };

  const go = (i: number) => { stop(); setIdx(i); setExplanation([]); };
  const sec = sections[idx];
  const langVoices = voices.filter((v) => /^(en|hi|ur)/i.test(v.lang));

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
          <button className="tl-btn alt" style={{ marginTop: 8 }} disabled={paste.trim().length < 30} onClick={() => load(paste)}>Is text ko use karein</button>
        </details>
        {status && <p className="tl-muted" role="status" style={{ marginTop: 10 }}>{status}</p>}
        <p className="tl-muted" style={{ marginTop: 8 }}>PDF aap ke phone/computer mein hi parhi jati hai. Sirf wo ek section jo aap sunna chahte hain, samjhane ke liye bheja jata hai.</p>
      </div>

      {sections.length > 0 && (
        <>
          <div className="tl-card">
            <div className="tl-grid">
              <div>
                <span className="tl-l">Zaban</span>
                <div className="tl-row">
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
                  {langVoices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
                </select>
              </div>
              <div>
                <label className="tl-l" htmlFor="nt-rate">Raftaar: {rate.toFixed(2)}x</label>
                <input id="nt-rate" type="range" min="0.6" max="1.4" step="0.05" value={rate} onChange={(e) => setRate(Number(e.target.value))} style={{ width: "100%" }} />
              </div>
            </div>
            <label className="tl-muted" style={{ display: "block", marginTop: 10 }}>
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Ek section ke baad agla khud shuru ho
            </label>
            {lang === "ur" && <p className="tl-muted" style={{ marginTop: 6 }}>Roman Urdu ko awaaz mein parhne ke liye English-India ya Hindi awaaz behtar chalti hai.</p>}
          </div>

          <div className="tl-card">
            <div className="tl-row" style={{ justifyContent: "space-between" }}>
              <strong>Section {idx + 1} / {sections.length}</strong>
              <div className="tl-row">
                <button className="tl-btn alt" disabled={idx === 0} onClick={() => go(idx - 1)}>Pichla</button>
                <button className="tl-btn alt" disabled={idx >= sections.length - 1} onClick={() => go(idx + 1)}>Agla</button>
              </div>
            </div>
            <div className="tl-bar" style={{ margin: "10px 0" }}><i style={{ width: `${((idx + 1) / sections.length) * 100}%` }} /></div>
            <details>
              <summary className="tl-muted">Aap ke notes ka ye hissa</summary>
              <p style={{ whiteSpace: "pre-wrap", opacity: 0.85 }}>{sec?.text}</p>
            </details>
            <div className="tl-row" style={{ marginTop: 12 }}>
              <button className="tl-btn" disabled={busy} onClick={() => void explain(idx)}>{explanation.length ? "Dobara samjhao" : "Samjhao aur suna do"}</button>
              {explanation.length > 0 && !speaking && <button className="tl-btn alt" onClick={() => speak(explanation, () => advance(idx))}>Dobara suno</button>}
              {speaking && <button className="tl-btn alt" onClick={stop}>Roko</button>}
              {depth < 3 && explanation.length > 0 && <button className="tl-btn alt" disabled={busy} onClick={() => { setDepth(3); void explain(idx, "Explain this again in much more depth.") }}>Aur gehra samjhao</button>}
            </div>
          </div>

          {explanation.length > 0 && (
            <div className="tl-card" aria-live="polite">
              <p style={{ lineHeight: 1.75, margin: 0 }}>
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
