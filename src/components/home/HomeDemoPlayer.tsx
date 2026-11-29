"use client";

import { useEffect, useRef } from "react";
import Demo3DPlayer from "@/components/skills/Demo3DPlayer";

/** The real 3D patient doing a Skills Lab test, as a picture only (the controls are on the Skills Lab page). Loaded on demand by Home3DSwap. */
const DEMOS = {
  skills: { key: "goniometry/shoulder-flexion", title: "Shoulder flexion with a goniometer" },
  patient: { key: "manual-muscle-testing/knee-extension", title: "Knee extension muscle test" },
} as const;

export default function HomeDemoPlayer({ which, onFail, onReady }: { which: keyof typeof DEMOS; onFail: () => void; onReady: () => void }) {
  const d = DEMOS[which];
  const box = useRef<HTMLDivElement>(null);
  // ready (the picture is put away) only once the 3D canvas is really there
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (el.querySelector("canvas")) { onReady(); return; }
    const mo = new MutationObserver(() => { if (el.querySelector("canvas")) { onReady(); mo.disconnect(); } });
    mo.observe(el, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [onReady]);
  return <div className="h3d-demo" ref={box}><Demo3DPlayer demoKey={d.key} title={d.title} onFail={onFail} bare /></div>;
}
