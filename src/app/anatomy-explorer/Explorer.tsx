"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Eye, EyeOff, Layers, Loader2, RotateCcw, Search, Target, X } from "lucide-react";
import { Ur } from "@/components/Ur";
import { useLang } from "@/lib/lang";
import { LENS_REGIONS } from "@/lib/anatomy-lens/lens-regions";
import { describe } from "@/lib/anatomy-lens/descriptions";
import { CONDITION_TITLES } from "@/lib/anatomy-lens/condition-titles";
import type { ModelIndex } from "@/components/anatomy-lens/engine";
import { ExplorerEngine, LAYERS, type FocusMode, type Item, type Layer } from "@/components/anatomy-explorer/explorer-engine";
import { AREA_IDS, type AreaId } from "@/lib/anatomy-explorer/areas";
import { buildPool, isCorrect, makeRound, promptFor, type Question, type QuizKind, type QuizLevel } from "@/lib/anatomy-explorer/quiz";
import { loadCard, type TreatmentCard } from "@/lib/anatomy-explorer/treatment";
import "./explorer.css";

const MODELS = "/anatomy-explorer/models/"; // light copy of the Anatomy Lens models (see scripts/optimize-explorer-models.mjs)
const CREDIT = "Anatomy: BodyParts3D © The Database Center for Life Science (CC BY 4.0), adapted by Physio Nexus Academy.";
const LAYER_NAME: Record<Layer, { en: string; ur: string; dot: string }> = {
  bone: { en: "Bones", ur: "Haddiyan", dot: "#e8dcc2" },
  muscle: { en: "Muscles", ur: "Muscles", dot: "#b23f3a" },
  tendon: { en: "Tendons", ur: "Tendons", dot: "#f1e6b8" },
  ligament: { en: "Ligaments", ur: "Ligaments", dot: "#efe3b0" },
  disc: { en: "Discs & cartilage", ur: "Disc aur cartilage", dot: "#7fc4d8" },
  nerve: { en: "Nerves", ur: "Nerves", dot: "#f2d33c" },
  vessel: { en: "Arteries", ur: "Nasen (arteries)", dot: "#d8342c" },
};
const TYPE_NAME: Record<string, { en: string; ur: string }> = {
  bone: { en: "Bone", ur: "Haddi" }, muscle: { en: "Muscle", ur: "Muscle" }, ligament: { en: "Ligament", ur: "Ligament" }, tendon: { en: "Tendon", ur: "Tendon" },
  joint: { en: "Disc or cartilage", ur: "Disc ya cartilage" }, nerve: { en: "Nerve", ur: "Nerve" }, vessel: { en: "Artery", ur: "Nas (artery)" },
};
const AREA_BY_ID = new Map(LENS_REGIONS.map((r) => [r.id, r]));
const areaName = (a: AreaId, ur: boolean) => { const r = AREA_BY_ID.get(a)!; return ur ? r.name.ur : r.name.en; };
const sideName = (s: Item["side"], ur: boolean) => (s === "left" ? (ur ? "Left " : "Left ") : s === "right" ? (ur ? "Right " : "Right ") : "");

export default function Explorer() {
  const [lang] = useLang();
  const ur = lang === "ur";
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ExplorerEngine | null>(null);
  const [quiz, setQuiz] = useState<{ round: Question[]; at: number; score: number; streak: number; best: number; state: "ask" | "right" | "wrong" | "done"; tapped?: string } | null>(null);
  const [qKind, setQKind] = useState<QuizKind>("muscle");
  const [qLevel, setQLevel] = useState<QuizLevel>("common");
  const quizRef = useRef(quiz); quizRef.current = quiz;
  const [missing, setMissing] = useState(0);
  const retryMissing = useCallback(async () => {
    const eng = engine.current; if (!eng) return;
    const only = eng.failed.slice();
    setMissing(0); setProgress({ done: 0, total: only.length || 1 });
    await eng.load(MODELS, { only, onProgress: (done, total) => setProgress({ done, total }), onAdded: () => setCount(eng.items.length) });
    eng.addConnective(); setProgress(null); setCount(eng.items.length); setMissing(eng.failed.length);
  }, []);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>({ done: 0, total: 1 });
  const [error, setError] = useState(false);
  const [count, setCount] = useState(0);
  const [layers, setLayers] = useState<Set<Layer>>(new Set(LAYERS));
  const [mode, setMode] = useState<FocusMode>("isolate");
  const [selected, setSelected] = useState<Item | null>(null);
  const [area, setArea] = useState<AreaId | null>(null);
  const [hidden, setHidden] = useState(0);
  const [query, setQuery] = useState("");
  const [cond, setCond] = useState<string | null>(null);
  const [card, setCard] = useState<TreatmentCard | null | "loading">(null);
  const [saveData, setSaveData] = useState(false);

  useEffect(() => {
    let alive = true;
    const el = canvas.current;
    if (!el) return;
    const conn = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
    const lite = !!conn?.saveData;
    setSaveData(lite);
    const choose1 = (item: Item) => { const eng = engine.current; if (!eng) return; setSelected(item); const g = eng.groupOf(item); eng.select(g); eng.focusItems(g); };
    (async () => {
      try {
        const index = (await (await fetch(MODELS + "regions.json")).json()) as ModelIndex;
        if (!alive) return;
        const eng = new ExplorerEngine(el, index);
        engine.current = eng;
        if (process.env.NODE_ENV !== "production") (window as unknown as Record<string, unknown>).__ax = eng;
        eng.addSchematic().then(() => alive && setCount(eng.items.length));
        await eng.load(MODELS, {
          skipSupplements: lite,
          onProgress: (done, total) => alive && setProgress({ done, total }),
          onAdded: () => alive && setCount(eng.items.length),
        });
        if (alive) {
          eng.addConnective(); setProgress(null); setCount(eng.items.length); setMissing(eng.failed.length);
          // a link from another page: ?area=knee opens at that area, ?focus=gastrocnemius,soleus highlights those structures (see src/lib/anatomy-explorer/links.ts)
          const q = new URLSearchParams(window.location.search);
          const wanted = (q.get("focus") ?? "").split(",").filter(Boolean).slice(0, 12);
          const items = wanted.length ? eng.items.filter((i) => wanted.includes(i.slug)) : [];
          const a = q.get("area") as AreaId | null;
          if (items.length) {
            eng.setMode("highlight"); setMode("highlight"); setArea(items[0].area);
            if (items.length === 1) choose1(items[0]); else { eng.select(items); eng.focusItems(items); }
          } else if (a && (AREA_IDS as readonly string[]).includes(a)) { setArea(a); eng.focusArea(a); }
        }
      } catch { if (alive) { setError(true); setProgress(null); } }
    })();
    return () => { alive = false; engine.current?.dispose(); engine.current = null; };
  }, []);

  const answerRef = useRef<(i: Item | null) => void>(() => {});
  const choose = useCallback((item: Item | null, focus = false) => {
    const eng = engine.current; if (!eng) return;
    setSelected(item); setCond(null); setCard(null);
    if (item) { const group = eng.groupOf(item); eng.select(group); setArea(item.area); if (focus) eng.focusItems(group); }
    else eng.select([]);
  }, []);

  // tap / click on the model: a press that did not move is a pick, one that moved is a turn
  useEffect(() => {
    const el = canvas.current; if (!el) return;
    let down: { x: number; y: number; t: number } | null = null;
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
    const onUp = (e: PointerEvent) => {
      const d = down; down = null;
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 600) return;
      const hit = engine.current?.pick(e.clientX, e.clientY) ?? null;
      if (quizRef.current) answerRef.current(hit); else choose(hit);
    };
    let last = 0;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.buttons) return;
      const now = performance.now(); if (now - last < 60) return; last = now;
      if (quizRef.current) return;
      engine.current?.setHover(engine.current.pick(e.clientX, e.clientY));
    };
    const onLeave = () => engine.current?.setHover(null);
    el.addEventListener("pointerdown", onDown); el.addEventListener("pointerup", onUp); el.addEventListener("pointermove", onMove); el.addEventListener("pointerleave", onLeave);
    return () => { el.removeEventListener("pointerdown", onDown); el.removeEventListener("pointerup", onUp); el.removeEventListener("pointermove", onMove); el.removeEventListener("pointerleave", onLeave); };
  }, [choose]);

  const toggleLayer = (l: Layer) => {
    const next = new Set(layers); if (next.has(l)) next.delete(l); else next.add(l);
    setLayers(next); engine.current?.setLayer(l, next.has(l));
  };
  const onlyLayer = (l: Layer) => { const next = new Set<Layer>([l]); setLayers(next); for (const x of LAYERS) engine.current?.setLayer(x, next.has(x)); };
  const allLayers = () => { setLayers(new Set(LAYERS)); for (const x of LAYERS) engine.current?.setLayer(x, true); };
  const changeMode = (m: FocusMode) => { setMode(m); engine.current?.setMode(m); };
  const peel = () => { const eng = engine.current; if (!eng || !selected) return; eng.hide(eng.groupOf(selected)); setHidden(eng.hiddenCount()); setSelected(null); eng.select([]); };
  const restore = () => { engine.current?.restoreHidden(); setHidden(0); };
  const goArea = (a: AreaId) => { setArea(a); setSelected(null); setCond(null); setCard(null); engine.current?.select([]); engine.current?.focusArea(a); };
  const clearAll = () => { choose(null); setArea(null); engine.current?.resetView(); };

  const startQuiz = () => {
    const eng = engine.current; if (!eng) return;
    const pool = buildPool(eng.items, qKind, qLevel);
    const round = makeRound(pool, 10);
    if (!round.length) return;
    choose(null); setArea(null); eng.setMode("highlight"); eng.setHover(null); eng.resetView();
    // only the layer being asked about is shown, so a bone is not hidden under the muscles and a muscle is not lost among nerves
    const want = new Set<Layer>(qKind === "bone" ? ["bone"] : qKind === "muscle" ? ["muscle", "tendon"] : ["bone", "muscle", "tendon"]);
    setLayers(want); for (const x of LAYERS) eng.setLayer(x, want.has(x));
    setQuiz({ round, at: 0, score: 0, streak: 0, best: 0, state: "ask" });
  };
  const stopQuiz = () => { setQuiz(null); setLayers(new Set(LAYERS)); for (const x of LAYERS) engine.current?.setLayer(x, true); engine.current?.select([]); engine.current?.setMode(mode); engine.current?.resetView(); };
  const nextQ = () => setQuiz((q) => { if (!q) return q; const at = q.at + 1; engine.current?.select([]); return at >= q.round.length ? { ...q, at, state: "done" } : { ...q, at, state: "ask", tapped: undefined }; });
  answerRef.current = (hit) => {
    const q = quizRef.current; const eng = engine.current; if (!q || !eng || q.state !== "ask") return;
    if (!hit) return; // a tap on empty space is not an answer
    const target = q.round[q.at];
    const ok = isCorrect(target, hit);
    const all = eng.items.filter((i) => i.slug === target.slug && i.side === target.side && !i.approx);
    eng.select(all);
    if (!ok) eng.focusItems(all);
    setQuiz({ ...q, state: ok ? "right" : "wrong", score: q.score + (ok ? 1 : 0), streak: ok ? q.streak + 1 : 0, best: ok ? Math.max(q.best, q.streak + 1) : q.best, tapped: ok ? undefined : `${sideName(hit.side, ur)}${hit.label}` });
    if (ok) window.setTimeout(() => { if (quizRef.current?.state === "right") nextQ(); }, 1100);
  };

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const eng = engine.current;
    if (q.length < 2 || !eng) return [];
    const seen = new Set<string>();
    return eng.items.filter((i) => { const k = i.gk + i.side; if (seen.has(k) || !i.label.toLowerCase().includes(q)) return false; seen.add(k); return true; }).slice(0, 8);
  // count makes the list refresh while the model is still arriving
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, count]);

  const problems = area ? AREA_BY_ID.get(area)?.problems ?? [] : [];
  useEffect(() => {
    if (!cond) return;
    let alive = true; setCard("loading");
    loadCard(cond).then((c) => alive && setCard(c));
    return () => { alive = false; };
  }, [cond]);

  const text = selected ? describe(selected.slug, selected.type) : null;
  const t = (en: string, u: string) => (ur ? u : en);

  return (
    <section className="ax-shell" aria-label={t("3D Body Explorer", "3D Body Explorer")}>
      <div className="ax-bar" role="toolbar" aria-label={t("Turn the body", "Jism ko ghumayein")}>
        {(["front", "back", "left", "right"] as const).map((v) => (
          <button key={v} type="button" onClick={() => engine.current?.setView(v)}>{{ front: t("Front", "Saamne"), back: t("Back", "Peeche"), left: t("Left", "Left"), right: t("Right", "Right") }[v]}</button>
        ))}
        <button type="button" onClick={clearAll}><RotateCcw aria-hidden="true" /> {t("Reset", "Reset")}</button>
        {!quiz && (
          <span className="ax-qopts">
            <select aria-label={t("Quiz questions about", "Quiz kis ke baare mein")} value={qKind} onChange={(e) => setQKind(e.target.value as QuizKind)}>
              <option value="muscle">{t("Muscles", "Muscles")}</option><option value="bone">{t("Bones", "Haddiyan")}</option><option value="both">{t("Both", "Dono")}</option>
            </select>
            <select aria-label={t("Quiz level", "Quiz ka level")} value={qLevel} onChange={(e) => setQLevel(e.target.value as QuizLevel)}>
              <option value="common">{t("Common", "Aam")}</option><option value="all">{t("All", "Sab")}</option>
            </select>
          </span>
        )}
        <button type="button" aria-pressed={!!quiz} onClick={() => (quiz ? stopQuiz() : startQuiz())}>{quiz ? t("Stop quiz", "Quiz band karein") : t("Quiz me", "Quiz karein")}</button>
        <div className="ax-mode" role="group" aria-label={t("When a part is chosen", "Jab koi hissa chuna jaye")}>
          <button type="button" aria-pressed={mode === "isolate"} onClick={() => changeMode("isolate")}>{t("Show only it", "Sirf ye dikhayein")}</button>
          <button type="button" aria-pressed={mode === "highlight"} onClick={() => changeMode("highlight")}>{t("Highlight it", "Isay highlight karein")}</button>
        </div>
      </div>

      <div className="ax-chips" role="group" aria-label={t("Layers", "Layers")}>
        {LAYERS.map((l) => (
          <span key={l} className="ax-chipwrap">
            <button type="button" className="ax-chip" aria-pressed={layers.has(l)} onClick={() => toggleLayer(l)} onDoubleClick={() => onlyLayer(l)} title={t("Click to show or hide. Double-click to show only this layer.", "Dikhane ya chhupane ke liye click. Sirf ye layer dekhne ke liye double-click.")}>
              <i style={{ background: LAYER_NAME[l].dot }} aria-hidden="true" />{ur ? LAYER_NAME[l].ur : LAYER_NAME[l].en}
            </button>
          </span>
        ))}
        <button type="button" className="ax-link" onClick={allLayers}><Layers aria-hidden="true" /> {t("All layers", "Saari layers")}</button>
      </div>

      <div className="ax-grid">
        <div className="ax-stage">
          <canvas ref={canvas} role="img" aria-label={t("3D model of the whole body. Drag to turn it, pinch or scroll to zoom, tap a structure to choose it.", "Poore jism ka 3D model. Ghumane ke liye drag, zoom ke liye pinch ya scroll, kisi hisse ko chunne ke liye tap.")} />
          {quiz && (
            <div className="ax-quizbar" role="status" aria-live="polite">
              {quiz.state === "done" ? (
                <>
                  <strong>{t(`Round done: ${quiz.score} of ${quiz.round.length} correct`, `Round khatam: ${quiz.round.length} mein se ${quiz.score} sahi`)}{quiz.best > 1 ? t(` · best streak ${quiz.best}`, ` · sab se lambi streak ${quiz.best}`) : ""}</strong>
                  <span><button type="button" onClick={startQuiz}>{t("Play again", "Dobara khelein")}</button><button type="button" onClick={stopQuiz}>{t("Back to exploring", "Explorer par wapas")}</button></span>
                </>
              ) : (
                <>
                  <small>{t(`Question ${quiz.at + 1} of ${quiz.round.length} · score ${quiz.score}`, `Sawal ${quiz.at + 1} / ${quiz.round.length} · score ${quiz.score}`)}{quiz.streak > 1 ? ` · 🔥${quiz.streak}` : ""}</small>
                  <strong>{ur ? `Tap karein: ${promptFor(quiz.round[quiz.at]).replace("Tap the ", "")}` : promptFor(quiz.round[quiz.at])}</strong>
                  {quiz.state === "right" && <span className="ax-qok">{t("Correct!", "Bilkul sahi!")}</span>}
                  {quiz.state === "wrong" && (
                    <span className="ax-qno">
                      {t(`Not quite${quiz.tapped ? `: you tapped the ${quiz.tapped.toLowerCase()}` : ""}. The right one is highlighted.`, `Sahi nahi${quiz.tapped ? `: aap ne ${quiz.tapped} par tap kiya` : ""}. Sahi hissa highlight hai.`)}
                      <button type="button" onClick={nextQ}>{quiz.at + 1 >= quiz.round.length ? t("See result", "Result dekhein") : t("Next", "Agla")}</button>
                    </span>
                  )}
                  {quiz.state === "ask" && <span className="ax-qhint">{t("Rotate and zoom to find it. Deep ones are hard to see from the front: try the back or side.", "Dhoondne ke liye ghumayein aur zoom karein. Gehre hisse saamne se mushkil dikhte hain: peeche ya side se dekhein.")}</span>}
                </>
              )}
            </div>
          )}
          {progress && (
            <div className="ax-loading" role="status">
              <Loader2 className="ax-spin" aria-hidden="true" />
              <span>{t("Loading the body", "Jism load ho raha hai")} {progress.total > 1 ? `${Math.round((progress.done / progress.total) * 100)}%` : ""}</span>
            </div>
          )}
          {error && <div className="ax-loading" role="alert">{t("The 3D model could not load. Check your connection and reload.", "3D model load nahi ho saka. Connection check karke dobara load karein.")}</div>}
          {!progress && !selected && !error && <p className="ax-hint">{t("Drag to turn · scroll or pinch to zoom · tap any part", "Ghumane ke liye drag · zoom ke liye scroll ya pinch · kisi bhi hisse par tap")}</p>}
          {missing > 0 && !progress && (
            <div className="ax-loading" role="alert">
              <span>{t("Some parts did not load (weak connection).", "Kuch hisse load nahi hue (connection kamzor).")}</span>
              <button type="button" className="ax-link" onClick={retryMissing}>{t("Try again", "Dobara koshish karein")}</button>
            </div>
          )}
          {saveData && <p className="ax-hint">{t("Data saver is on: muscles and ligaments were not loaded.", "Data saver on hai: muscles aur ligaments load nahi hue.")}</p>}
          {hidden > 0 && <button type="button" className="ax-restore" onClick={restore}><Eye aria-hidden="true" /> {t(`Show ${hidden} hidden`, `${hidden} chhupe hue dikhayein`)}</button>}
        </div>

        <aside className="ax-panel" aria-live="polite">
          <div className="ax-search">
            <Search aria-hidden="true" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Find a muscle, bone, nerve…", "Muscle, haddi, nerve dhoondein…")} aria-label={t("Find a structure", "Hissa dhoondein")} />
            {results.length > 0 && (
              <ul className="ax-results">{results.map((r) => <li key={r.id}><button type="button" onClick={() => { choose(r, true); setQuery(""); }}>{sideName(r.side, ur)}{r.gl} <small>{ur ? TYPE_NAME[r.type]?.ur : TYPE_NAME[r.type]?.en}</small></button></li>)}</ul>
            )}
          </div>

          <div className="ax-areas" role="group" aria-label={t("Go to an area", "Kisi hisse par jayein")}>
            {AREA_IDS.map((a) => <button key={a} type="button" aria-pressed={area === a && !selected} onClick={() => goArea(a)}>{areaName(a, ur)}</button>)}
          </div>

          {selected && text ? (
            <div className="ax-card">
              <div className="ax-card-head">
                <div>
                  <span className="ax-kind"><i style={{ background: LAYER_NAME[selected.layer].dot }} aria-hidden="true" />{ur ? TYPE_NAME[selected.type]?.ur : TYPE_NAME[selected.type]?.en}</span>
                  <h2>{sideName(selected.side, ur)}{selected.gl}</h2>
                </div>
                <button type="button" className="ax-x" onClick={() => choose(null)} aria-label={t("Clear", "Hatayein")}><X aria-hidden="true" /></button>
              </div>
              <p>{ur ? text.ur : text.en}</p>
              <div className="ax-row">
                <button type="button" onClick={() => engine.current?.focusItems(engine.current.groupOf(selected))}><Target aria-hidden="true" /> {t("Zoom to it", "Isay zoom karein")}</button>
                <button type="button" onClick={peel}><EyeOff aria-hidden="true" /> {t("Hide it to look beneath", "Neeche dekhne ke liye chhupayein")}</button>
              </div>
            </div>
          ) : null}

          {area && (
            <div className="ax-conds">
              <h3>{selected ? t("Problems that happen here", "Yahan hone wale masail") : `${areaName(area, ur)}: ${t("common problems", "aam masail")}`}</h3>
              <ul>
                {problems.map((slug) => (
                  <li key={slug}><button type="button" aria-expanded={cond === slug} onClick={() => setCond(cond === slug ? null : slug)}>{CONDITION_TITLES[slug] ?? slug}<ChevronRight aria-hidden="true" /></button></li>
                ))}
              </ul>
              {cond && (
                <div className="ax-treat">
                  {card === "loading" && <p className="ax-note"><Loader2 className="ax-spin" aria-hidden="true" /> {t("Loading…", "Load ho raha hai…")}</p>}
                  {card === null && <p className="ax-note">{t("This guide could not be loaded.", "Ye guide load nahi ho saki.")}</p>}
                  {card && card !== "loading" && (
                    <>
                      <h4>{card.name}</h4>
                      {card.summary && <p>{card.summary}</p>}
                      {card.looksLike.length > 0 && <><h5>{t("What it can feel like", "Ye kaisa mehsoos hota hai")}</h5><ul>{card.looksLike.map((x) => <li key={x}>{x}</li>)}</ul></>}
                      {card.firstSteps.length > 0 && <><h5>{t("Usual treatment approach", "Aam ilaj ka tareeqa")}</h5><ul>{card.firstSteps.map((x) => <li key={x}>{x}</li>)}</ul></>}
                      {card.selfCare.length > 0 && <><h5>{t("Self-care", "Khud ki dekh-bhal")}</h5><ul>{card.selfCare.map((x) => <li key={x}>{x}</li>)}</ul></>}
                      {card.redFlags.length > 0 && <div className="ax-flags"><h5>{t("See a doctor urgently if", "Foran doctor ko dikhayein agar")}</h5><ul>{card.redFlags.map((x) => <li key={x}>{x}</li>)}</ul></div>}
                      <Link className="ax-full" href={card.href}>{t("Read the full guide", "Poori guide parhein")} <ChevronRight aria-hidden="true" /></Link>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
          {!area && !selected && <p className="ax-note">{t("Tap any part of the body, or pick an area above, to see what it does and which problems happen there.", "Jism ke kisi bhi hisse par tap karein, ya oopar se area chunein, taake pata chale ye kya karta hai aur yahan kon se masail hote hain.")}</p>}
        </aside>
      </div>
      <p className="ax-credit">{CREDIT} <Ur en="Educational use only: not a diagnosis. Nerves and arteries are drawn along their usual course (approximate)." ur="Sirf taleem ke liye: tashkhees nahi. Nerves aur arteries unke aam raaste par (andazan) bani hain." /></p>
      <details className="ax-about">
        <summary>{t("How accurate is this model?", "Ye model kitna durust hai?")}</summary>
        <ul>
          <li><b>{t("Real anatomy:", "Asli anatomy:")}</b> {t("the bones, about 55 muscles, the spinal discs and a few ligaments come from BodyParts3D, a scan-based atlas of one average adult male body. Left and right, and the joint positions, were checked on the model.", "Haddiyan, takreeban 55 muscles, reedh ki discs aur kuch ligaments BodyParts3D se hain, jo ek aam balig mard ke jism ka scan-based atlas hai. Left-right aur joints ki jagah model par check ki gayi hai.")}</li>
          <li><b>{t("Drawn as a guide (marked \"approx.\"):", "Guide ke taur par bane (\"approx.\" likha):")}</b> {t("the nerves, the main arteries, the four knee ligaments and the patellar tendon. They sit between the real bones along their usual course; their exact shape is not from a scan.", "Nerves, bari arteries, ghutne ke chaar ligaments aur patellar tendon. Ye asli haddiyon ke darmiyan aam raaste par hain; inki sahi shakal scan se nahi.")}</li>
          <li><b>{t("Not in the data, so not shown:", "Data mein nahi, isliye nahi dikhaye:")}</b> {t("the sternum, internal oblique, transversus abdominis, rectus abdominis, latissimus dorsi, multifidus, menisci, shoulder and hip labrum, individual rotator cuff tendons, the spinal cord, organs, fascia and skin.", "Sternum, internal oblique, transversus abdominis, rectus abdominis, latissimus dorsi, multifidus, menisci, shoulder aur hip labrum, alag rotator cuff tendons, spinal cord, andruni ajza, fascia aur jild.")}</li>
          <li><b>{t("Real people differ:", "Asli logon mein farq hota hai:")}</b> {t("size, shape and the course of nerves and vessels vary from person to person. The problems and treatment cards are general education and are being reviewed by a physiotherapist; they are not a diagnosis.", "Qad, shakal aur nerves/vessels ka raasta har shakhs mein alag hota hai. Masail aur treatment cards aam taleem hain aur physiotherapist se review ho rahe hain; ye tashkhees nahi.")}</li>
        </ul>
      </details>
    </section>
  );
}
