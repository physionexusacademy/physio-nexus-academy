"use client";

import { useEffect, useRef, useState } from "react";
import type * as THREE_NS from "three";
import { motionReduced } from "@/lib/motion";
import { SPECS, buildMonster, type Monster } from "./monsters";

export type Cue = { n: number; rating: "strong" | "ok" | "weak" | "harmful" | "redflag" } | null;
type Props = { bossId: string; emoji: string; hp: number; health: number; cue: Cue; defeated: boolean; label: string };
type Api = { spawn: (id: string) => void; cue: (c: NonNullable<Cue>) => void; setHp: (f: number) => void; setHealth: (f: number) => void; defeat: () => void };

/** 3D arena: monster, patient with a shield, light show and particles. three.js loads only when this component mounts. */
export default function BossStage({ bossId, emoji, hp, health, cue, defeated, label }: Props) {
  const box = useRef<HTMLDivElement | null>(null);
  const api = useRef<Api | null>(null);
  const [ready, setReady] = useState(false);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const host = box.current; if (!host) return;
    let stop = false, raf = 0, cleanup = () => {};
    (async () => {
      const THREE = await import("three");
      if (stop) return;
      let renderer: THREE_NS.WebGLRenderer;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" }); } catch { setFallback(true); return; }
      const reduce = motionReduced();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = false;
      renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
      host.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x070b18);
      scene.fog = new THREE.FogExp2(0x070b18, 0.045);
      const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
      const camBase = new THREE.Vector3(0, 2.6, 8.2);
      cam.position.copy(camBase); cam.lookAt(0, 1.9, 0);
      // lights
      scene.add(new THREE.HemisphereLight(0x9fb7ff, 0x1b1230, 0.9));
      const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 6, 6); scene.add(key);
      const rim = new THREE.PointLight(0x4cc9f0, 25, 22); rim.position.set(-5, 3, -3); scene.add(rim);
      const fill = new THREE.PointLight(0xff8a3d, 14, 22); fill.position.set(5, 2, 2); scene.add(fill);
      // arena floor + glowing rings
      const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshStandardMaterial({ color: 0x0f1730, roughness: 0.9, metalness: 0.2 }));
      floor.rotation.x = -Math.PI / 2; scene.add(floor);
      const rings: THREE_NS.Mesh[] = [];
      for (const [r, c] of [[2.6, 0x4cc9f0], [4.2, 0x2dd4bf], [6.0, 0x7c3aed]] as [number, number][]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 6, 80), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.55 }));
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.02; scene.add(ring); rings.push(ring);
      }
      // columns around the arena
      const colMat = new THREE.MeshStandardMaterial({ color: 0x1a2447, roughness: 0.7, emissive: 0x1d3a8a, emissiveIntensity: 0.25, flatShading: true });
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3; if (Math.sin(a) > 0.1) continue; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 4 + (i % 3), 6), colMat); c.position.set(Math.cos(a) * 8.2, 1.5 + (i % 3) * 0.4, Math.sin(a) * 8.2 - 2); scene.add(c); }
      // floating dust
      const N = 260, dp = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) { dp[i * 3] = (Math.random() - 0.5) * 18; dp[i * 3 + 1] = Math.random() * 7; dp[i * 3 + 2] = (Math.random() - 0.5) * 14 - 2; }
      const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute("position", new THREE.BufferAttribute(dp, 3));
      const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x9ec5ff, size: 0.05, transparent: true, opacity: 0.6 })); scene.add(dust);
      // patient with shield (front-left)
      const patient = new THREE.Group();
      const skin = new THREE.MeshStandardMaterial({ color: 0xf0c9a4, roughness: 0.8 });
      const shirt = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, roughness: 0.6, emissive: 0x0f766e, emissiveIntensity: 0.35 });
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.7, 6, 12), shirt); torso.position.y = 1.0; patient.add(torso);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), skin); head.position.y = 1.8; patient.add(head);
      for (const sx of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.6, 4, 8), new THREE.MeshStandardMaterial({ color: 0x334155 })); leg.position.set(sx * 0.17, 0.35, 0); patient.add(leg); const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.55, 4, 8), shirt); arm.position.set(sx * 0.5, 1.05, 0); arm.rotation.z = sx * 0.25; patient.add(arm); }
      const shieldMat = new THREE.MeshBasicMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.25, depthWrite: false });
      const shield = new THREE.Mesh(new THREE.SphereGeometry(1.5, 24, 18), shieldMat); shield.position.y = 1.1; patient.add(shield);
      patient.position.set(-4.4, 0, 2.4); patient.rotation.y = 0.5; patient.scale.setScalar(1.15); scene.add(patient);
      // particles (additive burst pool)
      const MAXP = 400; const pp = new Float32Array(MAXP * 3), pc = new Float32Array(MAXP * 3), pv = new Float32Array(MAXP * 3), pl = new Float32Array(MAXP);
      const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute("position", new THREE.BufferAttribute(pp, 3)); pGeo.setAttribute("color", new THREE.BufferAttribute(pc, 3));
      const parts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); parts.frustumCulled = false; scene.add(parts);
      let pi = 0;
      const burst = (x: number, y: number, z: number, color: number, n: number, speed = 4) => {
        const c = new THREE.Color(color);
        for (let k = 0; k < n; k++) { const i = pi++ % MAXP; pp[i * 3] = x; pp[i * 3 + 1] = y; pp[i * 3 + 2] = z; const a = Math.random() * 6.283, b = Math.random() * 3.14 - 1.2, s = speed * (0.4 + Math.random()); pv[i * 3] = Math.cos(a) * Math.cos(b) * s; pv[i * 3 + 1] = Math.sin(b) * s + 2; pv[i * 3 + 2] = Math.sin(a) * Math.cos(b) * s; pl[i] = 1; pc[i * 3] = c.r; pc[i * 3 + 1] = c.g; pc[i * 3 + 2] = c.b; }
      };
      // state
      let monster: Monster | null = null, spawnT = 0, t = 0, shake = 0, flash = 0, pFlash = 0, kb = 0, grow = 1, growTarget = 1, dying = 0, defeatedNow = false;
      let hpF = 1, healthF = 1, siren = false;
      const slash = new THREE.PointLight(0xffffff, 0, 16); slash.position.set(0, 3, 4); scene.add(slash);
      let slashI = 0;
      const spawn = (id: string) => {
        if (monster) scene.remove(monster.group);
        const spec = SPECS[id] ?? SPECS["ankle-sprain"];
        monster = buildMonster(THREE, spec); monster.group.position.set(0.8, 0, 0); scene.add(monster.group);
        spawnT = 0; dying = 0; defeatedNow = false; grow = 1; growTarget = 1; hpF = 1; siren = !!spec.red;
        rim.color.setHex(spec.glow); fill.color.setHex(spec.red ? 0xff1744 : 0xff8a3d);
        burst(0.8, 0.2, 0, spec.glow, 60, 5);
      };
      const colors = { strong: 0x2dd4bf, ok: 0xfbbf24, weak: 0x94a3b8, harmful: 0xf43f5e, redflag: 0xff1744 };
      api.current = {
        spawn,
        setHp: (f) => { hpF = f; growTarget = 0.72 + 0.28 * f; },
        setHealth: (f) => { healthF = f; },
        defeat: () => { defeatedNow = true; dying = 0.0001; burst(0.8, 2.2, 0, 0xffd166, 140, 7); burst(0.8, 2.2, 0, 0x2dd4bf, 80, 5); },
        cue: ({ rating }) => {
          slash.color.setHex(colors[rating]); slashI = 40;
          if (rating === "strong" || rating === "ok") { flash = 1; kb = rating === "strong" ? 1 : 0.5; shake = rating === "strong" ? 1 : 0.4; burst(0.8, 2.2, 1.2, colors[rating], rating === "strong" ? 90 : 36, 5); }
          else if (rating === "weak") { burst(0.8, 2.2, 1.2, colors.weak, 16, 2); }
          else { pFlash = 1; shake = 1; growTarget = Math.min(1.1, growTarget + 0.12); burst(patient.position.x, 1.4, patient.position.z, colors[rating], 70, 5); burst(0.8, 2.6, 0.8, colors[rating], 30, 3); }
        },
      };
      const resize = () => { const w = host.clientWidth || 600, h = host.clientHeight || 340; renderer.setSize(w, h, false); cam.aspect = w / h; const narrow = w / h < 1.8; cam.fov = narrow ? 58 : 42; camBase.z = narrow ? 9.6 : 8.2; patient.position.x = narrow ? -2.6 : -4.2; patient.position.z = narrow ? 4.4 : 2.6; patient.scale.setScalar(narrow ? 0.85 : 1.15); patient.position.y = 0; cam.updateProjectionMatrix(); };
      resize(); const ro = new ResizeObserver(resize); ro.observe(host);
      let last = performance.now();
      const loop = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
        if (monster) {
          spawnT = Math.min(1, spawnT + dt * 1.3);
          const ease = 1 - Math.pow(1 - spawnT, 3);
          grow += (growTarget - grow) * Math.min(1, dt * 4);
          const mg = monster.group, bossScale = (SPECS[bossIdRef.current]?.scale ?? 1);
          mg.scale.setScalar(bossScale * grow * (0.2 + 0.8 * ease));
          mg.position.y = (1 - ease) * 3 + Math.sin(t * 1.6) * (reduce ? 0.02 : 0.12);
          mg.position.x = 0.8 + kb * 0.9 * Math.sin(Math.min(1, kb) * 3);
          mg.rotation.y = Math.sin(t * 0.7) * 0.18;
          monster.update(t, dt);
          kb = Math.max(0, kb - dt * 2.2);
          flash = Math.max(0, flash - dt * 3.5); monster.flash(flash);
          if (dying > 0) { dying += dt; const k = Math.max(0, 1 - dying * 1.1); mg.scale.multiplyScalar(k); mg.rotation.z = dying * 2; if (k <= 0) mg.visible = false; } else mg.visible = true;
        }
        // patient shield follows health
        const sc = 0.55 + 0.45 * healthF; shield.scale.setScalar(sc * (1 + Math.sin(t * 3) * 0.02));
        shieldMat.opacity = 0.12 + 0.25 * healthF + pFlash * 0.4; shieldMat.color.setHex(pFlash > 0.1 ? 0xf43f5e : healthF < 0.35 ? 0xfbbf24 : 0x4cc9f0);
        patient.position.y = Math.sin(t * 2) * 0.03; pFlash = Math.max(0, pFlash - dt * 2.5);
        // lights, rings, dust
        slashI = Math.max(0, slashI - dt * 90); slash.intensity = slashI;
        rim.intensity = siren ? 18 + 14 * Math.sin(t * 7) : 25;
        rings.forEach((r, i) => { r.rotation.z = t * (0.15 + i * 0.1) * (i % 2 ? -1 : 1); (r.material as THREE_NS.MeshBasicMaterial).opacity = 0.35 + 0.25 * Math.sin(t * 2 + i); });
        if (!reduce) for (let i = 0; i < N; i++) { dp[i * 3 + 1] += dt * 0.15; if (dp[i * 3 + 1] > 7) dp[i * 3 + 1] = 0; }
        dustGeo.attributes.position.needsUpdate = true;
        // particles
        for (let i = 0; i < MAXP; i++) { if (pl[i] <= 0) { pp[i * 3 + 1] = -50; continue; } pl[i] -= dt * 0.9; pv[i * 3 + 1] -= dt * 6; pp[i * 3] += pv[i * 3] * dt; pp[i * 3 + 1] += pv[i * 3 + 1] * dt; pp[i * 3 + 2] += pv[i * 3 + 2] * dt; const f = Math.max(0, pl[i]); pc[i * 3] *= 0.5 + 0.5 * f; }
        pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
        // camera
        shake = Math.max(0, shake - dt * 2.5); const sk = reduce ? 0 : shake * 0.25;
        cam.position.set(camBase.x + Math.sin(t * 0.3) * 0.5 + (Math.random() - 0.5) * sk, camBase.y + (Math.random() - 0.5) * sk, camBase.z);
        cam.lookAt(0, 1.9, 0);
        renderer.render(scene, cam);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      setReady(true);
      cleanup = () => {
        cancelAnimationFrame(raf); ro.disconnect();
        scene.traverse((o) => { const m = o as THREE_NS.Mesh; if (m.geometry) m.geometry.dispose(); const mm = m.material as THREE_NS.Material | THREE_NS.Material[] | undefined; if (mm) (Array.isArray(mm) ? mm : [mm]).forEach((x) => x.dispose()); });
        renderer.dispose(); renderer.domElement.remove(); api.current = null;
      };
    })();
    return () => { stop = true; cleanup(); };
  }, []);

  const bossIdRef = useRef(bossId); bossIdRef.current = bossId;
  useEffect(() => { if (ready) api.current?.spawn(bossId); }, [ready, bossId]);
  useEffect(() => { if (ready) { api.current?.setHp(hp); } }, [ready, hp]);
  useEffect(() => { if (ready) api.current?.setHealth(health); }, [ready, health]);
  useEffect(() => { if (ready && cue) api.current?.cue(cue); }, [ready, cue]);
  useEffect(() => { if (ready && defeated) api.current?.defeat(); }, [ready, defeated]);

  return (
    <div className="gm-stage" role="img" aria-label={label}>
      <div ref={box} className="gm-stage-gl" />
      {(fallback || !ready) && <div className="gm-stage-fb" aria-hidden="true">{emoji}</div>}
    </div>
  );
}
