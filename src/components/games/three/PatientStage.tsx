"use client";

import { useEffect, useRef, useState } from "react";
import type * as THREE_NS from "three";
import { motionReduced } from "@/lib/motion";

export type Action = { n: number; kind: "reflex" | "power" | "pin"; id: string; value: number } | null; // value: reflex 1 reduced / 2 normal, power grade 2..5, pin 0 normal / 1 reduced
type Props = { side: "right" | "left"; region: "arm" | "leg"; action: Action; label: string };
const KEY_POINTS = ["c5", "c6", "c7", "c8", "l3", "l4", "l5", "s1"];

/** A seated 3D patient on a clinic couch. The tested limb moves for reflexes and power tests, key sensory points glow for pin-prick. */
export default function PatientStage({ side, region, action, label }: Props) {
  const box = useRef<HTMLDivElement | null>(null);
  const api = useRef<{ run: (a: NonNullable<Action>) => void; look: (s: "right" | "left", r: "arm" | "leg") => void } | null>(null);
  const [ready, setReady] = useState(false);
  const [fb, setFb] = useState(false);

  useEffect(() => {
    const host = box.current; if (!host) return;
    let stop = false, raf = 0, cleanup = () => {};
    (async () => {
      const THREE = await import("three");
      if (stop) return;
      let renderer: THREE_NS.WebGLRenderer;
      try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch { setFb(true); return; }
      const reduce = motionReduced();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
      host.appendChild(renderer.domElement);
      const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b1424); scene.fog = new THREE.Fog(0x0b1424, 7, 16);
      const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 40);
      scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x1a2238, 1.1));
      const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(2, 4, 4); scene.add(key);
      const back = new THREE.PointLight(0x2dd4bf, 12, 12); back.position.set(-2, 2, -2); scene.add(back);
      // room
      const floor = new THREE.Mesh(new THREE.CircleGeometry(5, 40), new THREE.MeshStandardMaterial({ color: 0x14213d, roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), new THREE.MeshStandardMaterial({ color: 0x182a4a, roughness: 1 })); wall.position.set(0, 3, -2.6); scene.add(wall);
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(14, 0.08), new THREE.MeshBasicMaterial({ color: 0x2dd4bf })); stripe.position.set(0, 1.9, -2.58); scene.add(stripe);
      const couch = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, 0.9), new THREE.MeshStandardMaterial({ color: 0x3b4f7a, roughness: 0.7 })); couch.position.set(0, 0.21, 0.05); scene.add(couch);
      const skin = new THREE.MeshStandardMaterial({ color: 0xe8b894, roughness: 0.8 }), shirt = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, roughness: 0.6 }), pants = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
      const person = new THREE.Group(); person.position.set(0, 0.42, 0); scene.add(person);
      const cyl = (rt: number, rb: number, h: number, m: THREE_NS.Material) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 12), m); g.position.y = -h / 2; return g; };
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.5, 6, 14), shirt); torso.position.y = 0.72; torso.scale.z = 0.7; person.add(torso);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), skin); head.position.y = 1.34; person.add(head);
      const hips = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.28), pants); hips.position.y = 0.36; person.add(hips);
      type Limb = { shoulder: THREE_NS.Group; elbow: THREE_NS.Group; wrist: THREE_NS.Group; hip: THREE_NS.Group; knee: THREE_NS.Group; ankle: THREE_NS.Group; toe: THREE_NS.Group; pts: Record<string, THREE_NS.Mesh> };
      const dotGeo = new THREE.SphereGeometry(0.028, 10, 8);
      const mkLimb = (out: number): Limb => {
        const pts: Record<string, THREE_NS.Mesh> = {};
        const dot = (id: string, parent: THREE_NS.Object3D, x: number, y: number, z: number) => { const d = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.55 })); d.position.set(x, y, z); parent.add(d); pts[id] = d; };
        const shoulder = new THREE.Group(); shoulder.position.set(out * 0.27, 1.0, 0); person.add(shoulder); shoulder.rotation.z = -out * 0.1;
        shoulder.add(cyl(0.062, 0.055, 0.3, shirt));
        const elbow = new THREE.Group(); elbow.position.y = -0.3; shoulder.add(elbow); elbow.add(cyl(0.052, 0.042, 0.27, skin));
        const wrist = new THREE.Group(); wrist.position.y = -0.27; elbow.add(wrist);
        const hand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.035), skin); hand.position.y = -0.055; wrist.add(hand);
        dot("c5", elbow, out * 0.06, 0, 0.05); dot("c6", wrist, out * 0.05, -0.07, 0.03); dot("c7", wrist, 0, -0.13, 0.03); dot("c8", wrist, -out * 0.04, -0.11, 0.03);
        const hip = new THREE.Group(); hip.position.set(out * 0.11, 0.34, 0); person.add(hip); hip.rotation.x = -Math.PI / 2; hip.add(cyl(0.085, 0.07, 0.44, pants));
        const knee = new THREE.Group(); knee.position.y = -0.44; hip.add(knee); knee.rotation.x = Math.PI / 2; knee.add(cyl(0.065, 0.05, 0.42, pants));
        const ankle = new THREE.Group(); ankle.position.y = -0.42; knee.add(ankle);
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.22), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 })); foot.position.set(0, -0.025, 0.07); ankle.add(foot);
        const toe = new THREE.Group(); toe.position.set(0, -0.02, 0.17); ankle.add(toe); const toeM = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.05), skin); toeM.position.z = 0.025; toe.add(toeM);
        dot("l3", knee, -out * 0.075, 0.02, 0.05); dot("l4", ankle, -out * 0.055, 0.0, 0); dot("l5", ankle, 0, 0.0, 0.12); dot("s1", ankle, out * 0.055, -0.03, -0.03);
        return { shoulder, elbow, wrist, hip, knee, ankle, toe, pts };
      };
      const limbs = { right: mkLimb(-1), left: mkLimb(1) };
      const rest = { elbow: -0.75, knee: Math.PI / 2 };
      limbs.right.elbow.rotation.x = limbs.left.elbow.rotation.x = rest.elbow;
      // reflex hammer
      const hammer = new THREE.Group(); const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 8), new THREE.MeshStandardMaterial({ color: 0x9ca3af })); handle.position.y = 0.14; hammer.add(handle);
      const hhead = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 10), new THREE.MeshStandardMaterial({ color: 0xef4444 })); hhead.rotation.z = Math.PI / 2; hammer.add(hhead); hammer.visible = false; scene.add(hammer);
      let cur = limbs.right, region0: "arm" | "leg" = "arm", camT = new THREE.Vector3(), lookT = new THREE.Vector3(), anim: NonNullable<Action> | null = null, t0 = 0, t = 0;
      const look = (s: "right" | "left", r: "arm" | "leg") => {
        cur = limbs[s]; region0 = r; const o = s === "right" ? -1 : 1;
        for (const k of ["right", "left"] as const) for (const [id, m] of Object.entries(limbs[k].pts)) { const isArmPt = id.startsWith("c"); m.visible = k === s && ((r === "arm") === isArmPt); }
        if (r === "arm") { camT.set(o * 1.0, 1.45, 2.6); lookT.set(o * 0.25, 1.05, 0.15); } else { camT.set(o * 1.0, 0.95, 2.9); lookT.set(o * 0.1, 0.5, 0.3); }
      };
      const run = (a: NonNullable<Action>) => { anim = a; t0 = t; };
      api.current = { run, look };
      look(side0.current, region0r.current);
      const camPos = camT.clone(), lookPos = lookT.clone(); cam.position.copy(camPos);
      const resize = () => { const w = host.clientWidth || 600, h = host.clientHeight || 340; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < 1.3 ? 52 : 40; cam.updateProjectionMatrix(); };
      resize(); const ro = new ResizeObserver(resize); ro.observe(host);
      const pulse = (x: number) => Math.sin(Math.PI * Math.min(1, x)) * Math.exp(-x * 0.6);
      const hold = (x: number) => (x < 0.35 ? x / 0.35 : x < 1.3 ? 1 : Math.max(0, 1 - (x - 1.3) / 0.5));
      let last = performance.now();
      const loop = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
        const L = cur;
        // rest pose
        L.elbow.rotation.x = rest.elbow; L.wrist.rotation.x = 0; L.knee.rotation.x = rest.knee; L.ankle.rotation.x = 0; L.hip.rotation.x = -Math.PI / 2; L.toe.rotation.x = 0;
        hammer.visible = false;
        for (const m of Object.values(L.pts)) { m.scale.setScalar(1); (m.material as THREE_NS.MeshBasicMaterial).color.setHex(0xfbbf24); (m.material as THREE_NS.MeshBasicMaterial).opacity = 0.55; }
        if (anim) {
          const x = t - t0;
          if (anim.kind === "reflex") {
            const amp = anim.value === 1 ? 0.14 : 0.5;
            const hit = 0.35, k = Math.max(0, x - hit) / 0.9;
            const swing = x < hit ? Math.sin((x / hit) * Math.PI * 0.5) : Math.max(0, 1 - (x - hit) * 5);
            const p = pulse(k) * amp * (x > hit ? 1 : 0);
            const place = (parent: THREE_NS.Object3D, ox: number, oy: number, oz: number) => { const v = new THREE.Vector3(ox, oy, oz); parent.updateWorldMatrix(true, false); parent.localToWorld(v); hammer.position.copy(v).add(new THREE.Vector3(0, 0.0, 0.0)); };
            if (anim.id === "biceps" || anim.id === "brachioradialis") { L.elbow.rotation.x = rest.elbow - p; L.elbow.updateWorldMatrix(true, true); place(L.elbow, 0, anim.id === "biceps" ? -0.02 : -0.2, 0.05); }
            else if (anim.id === "triceps") { L.elbow.rotation.x = rest.elbow + p; L.elbow.updateWorldMatrix(true, true); place(L.elbow, 0, 0.04, -0.05); }
            else if (anim.id === "patellar") { L.knee.rotation.x = rest.knee - p * 1.1; L.knee.updateWorldMatrix(true, true); place(L.knee, 0, -0.02, 0.07); }
            else if (anim.id === "achilles") { L.ankle.rotation.x = p * 0.9; L.ankle.updateWorldMatrix(true, true); place(L.ankle, 0, -0.01, -0.06); }
            hammer.visible = x < 0.9; hammer.rotation.set(0, 0, (anim.id === "achilles" || anim.id === "triceps" ? 1 : -1) * (1.2 - swing * 1.1));
          } else if (anim.kind === "power") {
            const amp = ({ 5: 0.7, 4: 0.5, 3: 0.3, 2: 0.12 } as Record<number, number>)[anim.value] ?? 0.7; const h = hold(x) * amp; const jitter = anim.value < 5 ? Math.sin(x * 40) * 0.012 * hold(x) : 0;
            switch (anim.id) {
              case "elbow-flex": L.elbow.rotation.x = rest.elbow - h + jitter; break;
              case "elbow-ext": L.elbow.rotation.x = rest.elbow + h + jitter; break;
              case "wrist-ext": L.wrist.rotation.x = h + jitter; break;
              case "finger-flex": L.wrist.rotation.x = -h * 0.8 + jitter; break;
              case "knee-ext": L.knee.rotation.x = rest.knee - h * 1.4 + jitter; break;
              case "ankle-df": L.ankle.rotation.x = -h * 0.8 + jitter; break;
              case "toe-ext": L.toe.rotation.x = -h * 1.3 + jitter; break;
              case "ankle-pf": L.ankle.rotation.x = h * 0.8 + jitter; break;
            }
          } else {
            const m = L.pts[anim.id];
            if (m) { m.visible = true; const f = 1 + 0.9 * pulse(Math.min(1, x / 1.2)) * 2.2; m.scale.setScalar(f); const mat = m.material as THREE_NS.MeshBasicMaterial; mat.color.setHex(anim.value ? 0xf43f5e : 0x2dd4bf); mat.opacity = 1; }
          }
        }
        // camera glide
        camPos.lerp(camT, Math.min(1, dt * 3)); lookPos.lerp(lookT, Math.min(1, dt * 3));
        cam.position.copy(camPos).add(new THREE.Vector3(reduce ? 0 : Math.sin(t * 0.3) * 0.08, 0, 0)); cam.lookAt(lookPos);
        void region0;
        renderer.render(scene, cam);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop); setReady(true);
      cleanup = () => { cancelAnimationFrame(raf); ro.disconnect(); scene.traverse((o) => { const m = o as THREE_NS.Mesh; if (m.geometry) m.geometry.dispose(); const mm = m.material as THREE_NS.Material | THREE_NS.Material[] | undefined; if (mm) (Array.isArray(mm) ? mm : [mm]).forEach((x) => x.dispose()); }); renderer.dispose(); renderer.domElement.remove(); api.current = null; };
    })();
    return () => { stop = true; cleanup(); };
  }, []);
  const side0 = useRef(side); side0.current = side; const region0r = useRef(region); region0r.current = region;
  useEffect(() => { if (ready) api.current?.look(side, region); }, [ready, side, region]);
  useEffect(() => { if (ready && action) api.current?.run(action); }, [ready, action]);
  return (
    <div className="gm-stage gm-patient" role="img" aria-label={label}>
      <div ref={box} className="gm-stage-gl" />
      {(fb || !ready) && <div className="gm-stage-fb" aria-hidden="true">🧑‍⚕️</div>}
    </div>
  );
}
