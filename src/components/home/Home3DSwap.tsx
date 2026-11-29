"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import "./home-3d.css";

const RvPlayer = dynamic(() => import("./HomeRvPlayer"), { ssr: false });
const Skeleton = dynamic(() => import("./HomeSkeleton"), { ssr: false });

/**
 * Shows the picture (children) first. When this box is on screen and the device is capable (enough memory and cores, not "save data"), it loads the real 3D
 * (three.js and the model) once the browser is idle, and swaps it in. A visitor never waits for 3D, and a weaker phone keeps the picture. If 3D fails, the picture stays.
 * (The 3D parts are loaded with next/dynamic, ssr: false, so three.js stays out of the Worker.)
 */
function capable() {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return (nav.deviceMemory ?? 8) >= 4 && (nav.hardwareConcurrency ?? 8) >= 4 && !nav.connection?.saveData;
}

export function Home3DSwap({ kind, children }: { kind: "rehab" | "skeleton"; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const onFail = useCallback(() => setFailed(true), []);
  const onReady = useCallback(() => setReady(true), []);
  useEffect(() => {
    if (!capable()) return;
    const el = box.current;
    if (!el) return;
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    let timer = 0;
    let idle = 0;
    const io = new IntersectionObserver((entries) => {
      window.clearTimeout(timer);
      if (idle) w.cancelIdleCallback?.(idle);
      if (!entries.some((e) => e.isIntersecting)) return;
      timer = window.setTimeout(() => {
        if (w.requestIdleCallback) idle = w.requestIdleCallback(() => setOn(true), { timeout: 3000 });
        else setOn(true);
      }, 800);
    }, { rootMargin: "100px" });
    io.observe(el);
    return () => { io.disconnect(); window.clearTimeout(timer); if (idle) w.cancelIdleCallback?.(idle); };
  }, []);
  const live = on && !failed;
  return (
    <div ref={box} className="h3d" data-kind={kind} data-live={live && ready ? "1" : "0"}>
      <div className="h3d-pic" hidden={live && ready}>{children}</div>
      {live ? <div className="h3d-3d">{kind === "rehab" ? <RvPlayer onFail={onFail} onReady={onReady} /> : <Skeleton onFail={onFail} onReady={onReady} />}</div> : null}
    </div>
  );
}
