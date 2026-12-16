"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowRight, HeartPulse, MousePointerClick, PersonStanding, Stethoscope } from "lucide-react";
import { Ur } from "@/components/Ur";
import { useLang } from "@/lib/lang";
import { FX_EVENT, currentFx } from "@/lib/perf-mode";
import { HOTSPOTS, flatPos, linksFor } from "./body-hero-data";
import "./body-hero.css";

const Body3D = dynamic(() => import("./BodyHero3D"), { ssr: false });

/** A limb drawn as an outlined capsule (viewBox 200 × 440): the flat picture shown before the 3D loads, and on devices that keep to pictures. */
const PARTS: { x1: number; y1: number; x2: number; y2: number; w: number }[] = [
  { x1: 100, y1: 62, x2: 100, y2: 80, w: 14 }, { x1: 100, y1: 108, x2: 100, y2: 170, w: 52 }, { x1: 70, y1: 96, x2: 130, y2: 96, w: 20 },
  { x1: 66, y1: 100, x2: 48, y2: 168, w: 16 }, { x1: 134, y1: 100, x2: 152, y2: 168, w: 16 }, { x1: 48, y1: 168, x2: 38, y2: 236, w: 13 }, { x1: 152, y1: 168, x2: 162, y2: 236, w: 13 },
  { x1: 84, y1: 196, x2: 116, y2: 196, w: 30 }, { x1: 86, y1: 204, x2: 82, y2: 300, w: 24 }, { x1: 114, y1: 204, x2: 118, y2: 300, w: 24 },
  { x1: 82, y1: 300, x2: 80, y2: 392, w: 17 }, { x1: 118, y1: 300, x2: 120, y2: 392, w: 17 },
];

/** Same rules as the other homepage 3D cards: a capable device starts it when the browser is idle; every other device keeps the picture and offers a button. */
function capable() {
  if (currentFx() === "lite") return false;
  if (/[?&]3d=on\b/.test(location.search)) return true;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    const name = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    if (!gl || /swiftshader|llvmpipe|software|basic render|softpipe/i.test(name)) return false;
  } catch { return false; }
  if (nav.connection?.saveData || /(^|-)2g$|^3g$/.test(nav.connection?.effectiveType ?? "")) return false;
  return (nav.deviceMemory ?? 8) >= 4 && (nav.hardwareConcurrency ?? 8) >= 4;
}

/**
 * "The body is the menu": a 3D skeleton with glowing points; tap one and the card below lists that area's condition guides, 3D exercises, manual therapy
 * and the 3D explorer. The picture, the points and every link are plain HTML, so the hero works (and is read by search engines) without the 3D.
 */
export function BodyHero() {
  const [lang] = useLang();
  const ur = lang === "ur";
  const [sel, setSel] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [ready, setReady] = useState(false);
  const [auto, setAuto] = useState(false);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const onReady = useCallback(() => setReady(true), []);
  const onFail = useCallback(() => { setFailed(true); setLive(false); }, []);
  const active = HOTSPOTS.find((h) => h.id === sel) ?? null;

  useEffect(() => {
    const ok = capable();
    setAuto(ok);
    if (!ok) return;
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    let idle = 0;
    const t = window.setTimeout(() => { if (w.requestIdleCallback) idle = w.requestIdleCallback(() => setLive(true), { timeout: 2500 }); else setLive(true); }, 500);
    const onFx = (e: Event) => { if ((e as CustomEvent).detail === "lite") { setLive(false); setReady(false); setAuto(false); } };
    window.addEventListener(FX_EVENT, onFx);
    return () => { window.clearTimeout(t); if (idle) w.cancelIdleCallback?.(idle); window.removeEventListener(FX_EVENT, onFx); };
  }, []);

  const flat = !(live && ready);
  const toggle = (id: string) => setSel((s) => (s === id ? null : id));

  return (
    <section className="bh" aria-labelledby="bh-title" ref={box}>
      <div className="bh-top">
        <span className="bh-live"><span className="nx-live" aria-hidden="true" /> <Ur en="Tap your body" ur="Apne jism par tap karein" /></span>
        <a className="bh-check" href="/symptom-checker"><Stethoscope className="h-3.5 w-3.5" aria-hidden="true" /> <Ur en="Symptom checker" ur="Symptom checker" /></a>
      </div>
      <h2 id="bh-title" className="bh-title"><Ur en="Where does it hurt?" ur="Dard kahan hai?" /></h2>

      <div className="bh-stage" data-live={flat ? "0" : "1"}>
        {live && !failed ? <div className="bh-3d"><Body3D selected={sel} onSelect={toggle} onReady={onReady} onFail={onFail} labelOf={(id) => { const h = HOTSPOTS.find((x) => x.id === id)!; return ur ? h.ur : h.en; }} /></div> : null}
        <div className="bh-flat" hidden={!flat ? true : undefined} aria-hidden={flat ? undefined : true}>
          <svg viewBox="0 0 200 440" className="bh-svg" aria-hidden="true">
            <g className="bh-outline">{PARTS.map((p, i) => <line key={i} x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} strokeWidth={p.w + 3} />)}<circle cx="100" cy="38" r="22" /></g>
            <g className="bh-fill">{PARTS.map((p, i) => <line key={i} x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} strokeWidth={p.w} />)}<circle cx="100" cy="38" r="20" /></g>
            <line className="bh-spine" x1="100" y1="84" x2="100" y2="182" />
          </svg>
          {HOTSPOTS.map((h) => {
            const p = flatPos(h.at);
            return (
              <button key={h.id} type="button" className={"bh-dot" + (sel === h.id ? " is-on" : "") + (sel && sel !== h.id ? " is-dim" : "")} style={{ left: `${p.left}%`, top: `${p.top}%` }} aria-pressed={sel === h.id} onClick={() => toggle(h.id)} aria-label={ur ? h.ur : h.en}>
                <span className="bh-dot-label">{ur ? h.ur : h.en}</span>
              </button>
            );
          })}
        </div>
        {!auto && !live && !failed ? (
          <button type="button" className="bh-play" onClick={() => setLive(true)}><PersonStanding className="h-4 w-4" aria-hidden="true" /> <Ur en="Turn it in 3D" ur="3D mein ghumayein" /></button>
        ) : null}
        {live && !ready && !failed ? <p className="bh-loading" role="status"><Ur en="Loading the 3D body…" ur="3D jism load ho raha hai…" /></p> : null}
      </div>

      <div className="bh-card" aria-live="polite">
        {active ? (
          <>
            <p className="bh-card-head"><strong>{ur ? active.ur : active.en}</strong><span>{ur ? active.hintUr : active.hintEn}</span></p>
            <div className="bh-links">
              {linksFor(active).map((l) => (
                <a key={l.kind} href={l.href} className={"bh-link bh-link-" + l.kind}>{ur ? l.ur : l.en} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></a>
              ))}
            </div>
          </>
        ) : (
          <p className="bh-empty"><MousePointerClick className="h-4 w-4" aria-hidden="true" /> <Ur en="Tap a glowing point. Drag to turn the body." ur="Chamakte point par tap karein. Jism ghumane ke liye drag karein." /></p>
        )}
      </div>

      <ul className="bh-more" aria-label="More">
        <li><a href="/learn">{<Ur en="Lessons" ur="Lessons" />}</a></li>
        <li><a href="/academia">PNA Academia</a></li>
        <li><a href="/daily-challenge"><HeartPulse className="h-3.5 w-3.5" aria-hidden="true" /> <Ur en="Daily challenge" ur="Rozana challenge" /></a></li>
        <li><a href="/mock-exam"><Ur en="Mock exam" ur="Mock exam" /></a></li>
        <li><a href="/exam-prep"><Ur en="DHA / SCFHS exam prep" ur="DHA / SCFHS exam prep" /></a></li>
        <li><a href="/study-plan"><Ur en="Study plan" ur="Study plan" /></a></li>
        <li><a href="/rehabverse">RehabVerse</a></li>
        <li><a href="/virtual-patient">Virtual Patient</a></li>
      </ul>
    </section>
  );
}
