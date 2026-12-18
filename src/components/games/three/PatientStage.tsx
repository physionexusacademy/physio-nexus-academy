"use client";

import { useEffect, useRef, useState } from "react";
import type * as THREE_NS from "three";
import { motionReduced } from "@/lib/motion";

export type Action = { n: number; kind: "reflex" | "power" | "pin"; id: string; value: number } | null; // value: reflex 1 reduced / 2 normal, power grade 2..5, pin 0 normal 1 reduced
type Props = { side: "right" | "left"; region: "arm" | "leg"; action: Action; label: string };
type Api = { run: (a: NonNullable<Action>) => void; look: (s: "right" | "left", r: "arm" | "leg") => void };

/** Sitting rest posture of the examined patient (degrees). */
const REST = { elbow: 90, knee: 85 };

/**
 * The real PNA Virtual Patient (rigged CC0 body, same ExamRoom as the Virtual Patient page) seated in the clinic. The tested limb moves for
 * power tests and reflexes, the examiner's hammer swings onto the tendon, and for pin-prick the true dermatome glows on the patient's skin.
 * Loaded only in the browser (dynamic import), so three.js and the model never touch the Cloudflare Worker.
 */
export default function PatientStage({ side, region, action, label }: Props) {
  const box = useRef<HTMLDivElement | null>(null);
  const api = useRef<Api | null>(null);
  const [pct, setPct] = useState(0);
  const [ready, setReady] = useState(false);
  const [fb, setFb] = useState(false);
  const side0 = useRef(side); side0.current = side;
  const region0 = useRef(region); region0.current = region;

  useEffect(() => {
    const host = box.current; if (!host) return;
    let stop = false, raf = 0, cleanup = () => {};
    (async () => {
      const [THREE, eng] = await Promise.all([import("three"), import("@/lib/virtual-patient/engine")]);
      if (stop) return;
      if (!eng.webglAvailable()) { setFb(true); return; }
      const exam = new eng.ExamRoom(host);
      const reduce = motionReduced();
      try { await exam.load("/virtual-patient/patient.glb", (f) => setPct(Math.round(f * 100))); } catch { if (!stop) setFb(true); exam.dispose(); return; }
      if (stop) { exam.dispose(); return; }
      void exam.setClinic(true);
      exam.setOutfit("sport");
      exam.setPosition("sitting", false);
      const S = (s: "left" | "right") => (s === "left" ? "left" : "right") as "left" | "right";
      const base: Record<string, { flex?: number; abd?: number; rot?: number }> = {};
      for (const s of ["left", "right"] as const) {
        base[`shoulder.${s}`] = { flex: 8 }; base[`elbow.${s}`] = { flex: REST.elbow }; base[`wrist.${s}`] = { flex: 0 }; base[`hand.${s}`] = { flex: 0 };
        base[`hip.${s}`] = { flex: 88 }; base[`knee.${s}`] = { flex: REST.knee }; base[`ankle.${s}`] = { flex: 0 }; base[`toe.${s}`] = { flex: 0 };
      }
      const put = (over: Record<string, { flex?: number }>) => exam.setPose({ ...base, ...over } as never, { animate: false });
      put({});
      exam.placeOnSupport();

      // props: hammer, resisting hand, key-point dot
      const extras = exam.extras;
      const hammer = new THREE.Group();
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 10), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.4, roughness: 0.4 })); handle.position.y = 0.14;
      const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.05, 14), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })); hd.rotation.z = Math.PI / 2; hd.position.y = 0.012;
      hammer.add(handle, hd); hammer.visible = false; extras.add(hammer);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.034, 18, 12), new THREE.MeshStandardMaterial({ color: 0xe0ac86, roughness: 0.7 })); hand.visible = false; extras.add(hand);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.012, 14, 10), new THREE.MeshBasicMaterial({ color: 0xfbbf24 })); dot.visible = false; extras.add(dot);

      const UP = new THREE.Vector3(0, 1, 0);
      const frame = () => {
        const lat = exam.jointWorld("upperarm01.L").sub(exam.jointWorld("upperarm01.R")).setY(0).normalize();
        const front = new THREE.Vector3().crossVectors(lat, UP).normalize();
        return { lat, front };
      };
      const sideSign = () => (side0.current === "left" ? 1 : -1);
      const key = (id: string, s: "left" | "right") => {
        switch (id) {
          case "c5": return exam.boneOffset("lowerarm01", s, [0.035, 0.01, 0.045]);
          case "c6": return exam.boneEnd("finger1-3", s);
          case "c7": return exam.boneEnd("finger3-3", s);
          case "c8": return exam.boneEnd("finger5-3", s);
          case "t1": return exam.boneOffset("lowerarm01", s, [-0.035, 0.01, 0.045]);
          case "l2": return exam.boneOffset("upperleg02", s, [0, -0.17, 0.085]);
          case "l3": return exam.boneOffset("lowerleg01", s, [-0.05, 0.02, 0.06]);
          case "l4": return exam.boneOffset("foot", s, [-0.03, 0, 0.012]);
          case "l5": return exam.boneOffset("toe3-1", s, [0, 0.012, 0]);
          default: return exam.boneOffset("foot", s, [0.03, -0.04, -0.06]); // s1 outer heel
        }
      };
      const tendon = (id: string, s: "left" | "right") => {
        const { front } = frame();
        switch (id) {
          case "biceps": return exam.jointWorld(`lowerarm01.${s === "left" ? "L" : "R"}`).add(new THREE.Vector3(0, 0.03, 0)).addScaledVector(front, 0.01);
          case "brachioradialis": return exam.jointWorld(`lowerarm01.${s === "left" ? "L" : "R"}`).lerp(exam.jointWorld(`wrist.${s === "left" ? "L" : "R"}`), 0.8).add(new THREE.Vector3(0, 0.035, 0));
          case "triceps": return exam.jointWorld(`lowerarm01.${s === "left" ? "L" : "R"}`).addScaledVector(front, -0.045).add(new THREE.Vector3(0, 0.02, 0));
          case "patellar": return exam.jointWorld(`lowerleg01.${s === "left" ? "L" : "R"}`).addScaledVector(front, 0.05).add(new THREE.Vector3(0, -0.035, 0));
          default: return exam.jointWorld(`foot.${s === "left" ? "L" : "R"}`).addScaledVector(front, -0.045).add(new THREE.Vector3(0, 0.03, 0)); // achilles
        }
      };
      const distal = (id: string, s: "left" | "right") => {
        const k = s === "left" ? "L" : "R";
        switch (id) {
          case "elbow-flex": case "elbow-ext": return exam.jointWorld(`wrist.${k}`);
          case "wrist-ext": case "finger-flex": return exam.boneEnd("metacarpal2", s);
          case "finger-abd": return exam.boneEnd("finger5-3", s);
          case "hip-flex": return exam.jointWorld(`lowerleg01.${k}`).add(new THREE.Vector3(0, 0.06, 0));
          case "knee-ext": return exam.jointWorld(`foot.${k}`).add(new THREE.Vector3(0, 0.05, 0));
          case "ankle-df": case "ankle-pf": return exam.boneEnd("toe3-1", s);
          default: return exam.boneEnd("toe1-2", s);
        }
      };

      let zoneSet = false; let cur: Action = null, t0 = 0, t = 0, curSide: "left" | "right" = "right", curRegion: "arm" | "leg" = "arm", settle = 0;
      const look = (s: "right" | "left", r: "arm" | "leg") => {
        curSide = s; curRegion = r; cur = null; settle = 0.2;
        hammer.visible = false; hand.visible = false; dot.visible = false; exam.highlightZone(null);
        put({}); exam.placeOnSupport();
        const o = s === "left" ? 1 : -1; const { lat, front } = frame(); const k = s === "left" ? "L" : "R";
        const focus = r === "arm" ? exam.jointWorld(`lowerarm01.${k}`).lerp(exam.jointWorld(`wrist.${k}`), 0.5) : exam.jointWorld(`lowerleg01.${k}`).lerp(exam.jointWorld(`foot.${k}`), 0.15);
        const from = front.clone().multiplyScalar(0.8).addScaledVector(lat, o * 0.75).add(new THREE.Vector3(0, r === "arm" ? 0.45 : 0.8, 0));
        exam.frameCamera(true, focus, r === "arm" ? 1.25 : 1.85, from);
      };
      const run = (a: NonNullable<Action>) => { cur = a; t0 = t; zoneSet = false; hammer.visible = false; hand.visible = false; dot.visible = false; exam.highlightZone(null); };
      api.current = { run, look };
      if (process.env.NODE_ENV !== "production") (window as unknown as { __neuro?: unknown }).__neuro = { exam, hammer, get x() { return t - t0; } };
      look(side0.current, region0.current);
      const ro = new ResizeObserver(() => exam.invalidate()); ro.observe(host);

      const pulse = (x: number) => Math.sin(Math.PI * Math.min(1, x)) * Math.exp(-x * 0.6);
      const hold = (x: number) => (x < 0.35 ? x / 0.35 : x < 1.3 ? 1 : Math.max(0, 1 - (x - 1.3) / 0.5));
      const POWER_AMP: Record<number, number> = { 5: 1, 4: 0.72, 3: 0.42, 2: 0.16 };
      let last = performance.now();
      const loop = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!(window as unknown as { __freeze?: number }).__freeze) t += dt;
        const sd = curSide, k = sd; // pose key suffix
        const ov: Record<string, { flex?: number }> = {};
        if (cur) {
          const x = t - t0;
          if (cur.kind === "reflex") {
            const amp = cur.value === 1 ? 0.28 : 1;
            const hit = 0.4;
            const swing = x < hit ? x / hit : 1;
            const p = x > hit ? pulse((x - hit) / 0.9) * amp : 0;
            const a = (1 - swing) * 1.1; // raised hammer angle falls to the tendon
            const tp = tendon(cur.id, sd); const { lat, front } = frame(); const o = sideSign();
            const approach = new THREE.Vector3().addScaledVector(lat, o * Math.cos(a + 0.1)).addScaledVector(front, cur.id === "patellar" || cur.id === "achilles" ? 0.55 : 0.2).add(new THREE.Vector3(0, Math.sin(a + 0.1), 0)).normalize();
            hammer.position.copy(tp); hammer.quaternion.setFromUnitVectors(UP, approach); hammer.visible = x < 1.0;
            if (cur.id === "biceps") ov[`elbow.${k}`] = { flex: REST.elbow + p * 22 };
            else if (cur.id === "brachioradialis") ov[`elbow.${k}`] = { flex: REST.elbow + p * 14 };
            else if (cur.id === "triceps") ov[`elbow.${k}`] = { flex: REST.elbow - p * 24 };
            else if (cur.id === "patellar") ov[`knee.${k}`] = { flex: REST.knee - p * 42 };
            else ov[`ankle.${k}`] = { flex: -p * 22 };
          } else if (cur.kind === "power") {
            const amp = POWER_AMP[cur.value] ?? 1; const h = hold(x) * amp; const tr = cur.value < 5 && !reduce ? Math.sin(t * 40) * 0.8 * hold(x) : 0;
            switch (cur.id) {
              case "elbow-flex": ov[`elbow.${k}`] = { flex: REST.elbow + h * 40 + tr }; break;
              case "elbow-ext": ov[`elbow.${k}`] = { flex: REST.elbow - h * 45 + tr }; break;
              case "wrist-ext": ov[`wrist.${k}`] = { flex: -h * 45 + tr }; break;
              case "finger-flex": ov[`hand.${k}`] = { flex: h * 100 }; break;
              case "finger-abd": ov[`hand.${k}`] = { flex: 10 + h * 10 }; break;
              case "hip-flex": ov[`hip.${k}`] = { flex: 88 + h * 18 + tr }; break;
              case "knee-ext": ov[`knee.${k}`] = { flex: REST.knee - h * 50 + tr }; break;
              case "ankle-df": ov[`ankle.${k}`] = { flex: h * 25 + tr }; break;
              case "toe-ext": ov[`toe.${k}`] = { flex: h * 40 + tr }; break;
              case "ankle-pf": ov[`ankle.${k}`] = { flex: -h * 30 + tr }; break;
            }
            hand.visible = x < 1.8;
          } else if (x < 1.6) {
            // pin-prick: the true dermatome glows, red if the patient reports it dull or numb
            if (!zoneSet) { zoneSet = true; exam.highlightZone({ dermatomes: [cur.id.toUpperCase()], side: sd }, cur.value === 1 ? "#ef4444" : "#2ee6d6"); }
            exam.pulseZone(0.55 + 0.45 * Math.sin(x * 7), x);
            dot.visible = true; dot.position.copy(key(cur.id, sd)); dot.scale.setScalar(1 + 0.8 * pulse(Math.min(1, x / 1.2)) * 2);
          }
          if (cur.kind !== "pin") put(ov);
          if (cur.kind === "power") { const { lat, front } = frame(); hand.position.copy(distal(cur.id, sd)).addScaledVector(lat, 0.0).addScaledVector(front, 0); hand.position.y += cur.id === "elbow-ext" || cur.id === "knee-ext" ? 0.03 : cur.id === "ankle-pf" ? -0.02 : 0.03; }
          exam.invalidate();
        }
        void curRegion; void settle;
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop); setReady(true);
      cleanup = () => { cancelAnimationFrame(raf); ro.disconnect(); exam.dispose(); };
    })();
    return () => { stop = true; cleanup(); };
  }, []);

  useEffect(() => { if (ready) api.current?.look(side, region); }, [ready, side, region]);
  useEffect(() => { if (ready && action) api.current?.run(action); }, [ready, action]);
  return (
    <div className="gm-stage gm-patient" role="img" aria-label={label}>
      <div ref={box} className="gm-stage-gl" />
      {(fb || !ready) && <div className="gm-stage-fb" aria-hidden="true">{fb ? "🧑‍⚕️" : `${pct}%`}</div>}
    </div>
  );
}
