"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { Play } from "lucide-react";
import { FX_EVENT, currentFx } from "@/lib/perf-mode";
import "./home-3d.css";

const RvPlayer = dynamic(() => import("./HomeRvPlayer"), { ssr: false });
const Skeleton = dynamic(() => import("./HomeSkeleton"), { ssr: false });

export type Kind = "rehab" | "skeleton";

/**
 * The real 3D (the RehabVerse guide and the PNA skeleton) swapped in over the homepage pictures.
 *
 * Every picture is shown first and the page never waits for 3D. The rules, so that no device is slowed down:
 *  - A capable device (4 GB or more, 4 or more cores, not "save data", not a slow connection, not in "lite" effects mode) starts the 3D by itself,
 *    only while the card is on screen and once the browser is idle.
 *  - Any other device keeps the picture and shows a "Play in 3D" button: the 3D (three.js, the models) is downloaded only if the visitor taps.
 *  - Only one 3D scene runs at a time: scrolling to another card puts the previous one back to its picture and frees its graphics memory.
 *  - A card that has been off screen for a few seconds is put back to its picture too.
 *  - If a running scene stays below about 12 frames a second (measured only after it has settled and while the page is still), 3D stops starting by
 *    itself for the rest of the visit; the pictures and the "Play in 3D" buttons stay.
 * three.js stays out of the Worker (next/dynamic with ssr: false).
 */
function capable() {
  if (autoOff || currentFx() === "lite") return false;
  if (/[?&]3d=on\b/.test(location.search)) return true; // a test/debug switch
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
  if (!hasWebGL()) return false;
  if (nav.connection?.saveData || /(^|-)2g$|^3g$/.test(nav.connection?.effectiveType ?? "")) return false;
  return (nav.deviceMemory ?? 8) >= 4 && (nav.hardwareConcurrency ?? 8) >= 4;
}

let webgl: boolean | null = null;
function hasWebGL() {
  if (webgl === null) {
    try {
      const c = document.createElement("canvas");
      const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
      // a software renderer (no graphics chip) cannot draw 3D smoothly: keep the pictures
      const info = gl?.getExtension("WEBGL_debug_renderer_info");
      const name = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
      webgl = !!gl && !/swiftshader|llvmpipe|software|basic render|softpipe/i.test(name);
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

/** Set when a scene ran slowly: 3D no longer starts by itself in this visit (every card keeps its picture and a "Play in 3D" button). */
let autoOff = false;
try { autoOff = window.sessionStorage.getItem("pna-3d-auto-off") === "1"; } catch { /* storage blocked */ }
const SLOW_EVENT = "pna-3d-slow";

/** One 3D scene at a time: the card that starts last wins; the others go back to their pictures. */
let activeId = 0;
const listeners = new Set<(id: number) => void>();
let nextId = 1;
/** id > 0: that card takes the 3D (the others go back to pictures); 0: the 3D is free again (a visible card may take it). */
const claim = (id: number) => { activeId = id; listeners.forEach((l) => l(id)); };

export function Home3DSwap({ kind, children }: { kind: Kind; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const me = useRef(0);
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [auto, setAuto] = useState(false);
  const onFail = useCallback(() => setFailed(true), []);
  const onReady = useCallback(() => setReady(true), []);
  const visibleRef = useRef(false);
  const stop = useCallback(() => {
    setOn(false);
    setReady(false);
    if (activeId === me.current) claim(0);
  }, []);
  const start = useCallback(() => { claim(me.current); setOn(true); }, []);
  const startIfFree = useCallback(() => { if (activeId === 0) start(); }, [start]);

  useEffect(() => {
    me.current = nextId++;
    setAuto(capable());
    const onClaim = (id: number) => {
      if (id !== 0 && id !== me.current) { setOn(false); setReady(false); }
      // the 3D is free again: a card that is still on screen takes it (staggered, so two cards do not start together)
      else if (id === 0 && visibleRef.current && capable()) window.setTimeout(startIfFree, 600 + me.current * 150);
    };
    listeners.add(onClaim);
    // if the page goes to "lite" effects (PerfGovernor saw a slow device, or the visitor chose it), every 3D scene goes back to its picture
    const onFx = (e: Event) => { if ((e as CustomEvent).detail === "lite") { setOn(false); setReady(false); setAuto(false); } };
    const onSlow = () => { setOn(false); setReady(false); setAuto(false); };
    window.addEventListener(FX_EVENT, onFx);
    window.addEventListener(SLOW_EVENT, onSlow);
    return () => { listeners.delete(onClaim); window.removeEventListener(FX_EVENT, onFx); window.removeEventListener(SLOW_EVENT, onSlow); if (activeId === me.current) activeId = 0; };
  }, [startIfFree]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    let enter = 0, idle = 0, leave = 0;
    const io = new IntersectionObserver((entries) => {
      const visible = entries.some((e) => e.isIntersecting);
      visibleRef.current = visible;
      window.clearTimeout(enter); window.clearTimeout(leave);
      if (idle) w.cancelIdleCallback?.(idle);
      if (visible) {
        if (!auto || activeId !== 0) return; // another card has the 3D: this one waits (or the visitor taps or points at it)
        enter = window.setTimeout(() => {
          if (w.requestIdleCallback) idle = w.requestIdleCallback(startIfFree, { timeout: 3000 });
          else startIfFree();
        }, 800 + me.current * 150);
      } else {
        leave = window.setTimeout(stop, 4000);
      }
    }, { rootMargin: "80px" });
    io.observe(el);
    return () => { io.disconnect(); window.clearTimeout(enter); window.clearTimeout(leave); if (idle) w.cancelIdleCallback?.(idle); };
  }, [auto, startIfFree, stop]);

  // Watch the frame rate of a running scene. It starts only after the model has had time to load and settle, counts only moments when the page
  // is not being scrolled (scroll jank is not the 3D's fault), and needs a sustained slow run. If it is slow, 3D stops starting by itself in this
  // visit; every card keeps its picture and a "Play in 3D" button, so the visitor can still choose it.
  useEffect(() => {
    if (!ready) return;
    let raf = 0, frames = 0, t0 = 0, lastScroll = 0, tries = 0;
    const onScroll = () => { lastScroll = performance.now(); };
    window.addEventListener("scroll", onScroll, { passive: true });
    const begin = window.setTimeout(() => {
      const tick = (now: number) => {
        if (document.hidden || now - lastScroll < 600) { t0 = 0; frames = 0; } // not a fair moment to measure
        else {
          if (!t0) t0 = now;
          frames++;
          if (now - t0 >= 4000) {
            if ((frames * 1000) / (now - t0) < 12) {
              autoOff = true;
              try { window.sessionStorage.setItem("pna-3d-auto-off", "1"); } catch { /* storage blocked */ }
              setOn(false); setReady(false);
              window.dispatchEvent(new Event(SLOW_EVENT));
              return;
            }
            return; // fine
          }
        }
        if (++tries < 4000) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, 6000);
    return () => { window.clearTimeout(begin); cancelAnimationFrame(raf); window.removeEventListener("scroll", onScroll); };
  }, [ready]);

  const live = on && !failed;
  const what = kind === "rehab" ? <RvPlayer onFail={onFail} onReady={onReady} /> : <Skeleton onFail={onFail} onReady={onReady} />;
  return (
    <div ref={box} className="h3d" data-kind={kind} data-live={live && ready ? "1" : "0"} onPointerEnter={() => { if (auto && !on && !failed) start(); }}>
      <div className="h3d-pic" hidden={live && ready}>
        {children}
        {!auto && !live && !failed ? (
          <button type="button" className="h3d-play" onClick={start} aria-label="Play this in 3D"><Play className="h-4 w-4" aria-hidden="true" /> Play in 3D</button>
        ) : null}
      </div>
      {live ? <div className="h3d-3d">{what}</div> : null}
    </div>
  );
}
