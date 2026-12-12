"use client";

/**
 * The 3D half of the homepage body hero: PNA's own skeleton (the one of the Posture Scan), swaying gently, with the glowing points laid over it as real buttons
 * that follow the bones. Browser only (loaded with next/dynamic, ssr: false), draws only while on screen, stops for reduced motion and frees its graphics memory on exit.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { loadSkeleton, type SkeletonRig } from "@/components/posture/skeleton-rig";
import { motionReduced } from "@/lib/motion";
import { HOTSPOTS } from "./body-hero-data";

type Props = { selected: string | null; onSelect: (id: string) => void; onReady: () => void; onFail: () => void; labelOf: (id: string) => string };

export default function BodyHero3D({ selected, onSelect, onReady, onFail, labelOf }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const dots = useRef<Record<string, HTMLButtonElement | null>>({});
  const sel = useRef<string | null>(selected);
  sel.current = selected;
  const cb = useRef({ onReady, onFail });
  cb.current = { onReady, onFail };

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    } catch {
      cb.current.onFail();
      return;
    }
    renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    renderer.domElement.className = "bh-canvas";
    el.prepend(renderer.domElement);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x4a5c6a, 1.15));
    const key = new THREE.DirectionalLight(0xffffff, 1.5);
    key.position.set(2, 3, 3);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x8fe8ff, 0.8);
    rim.position.set(-3, 2, -2);
    scene.add(rim);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    let rig: SkeletonRig | null = null;
    let yaw = 0, drag: { x: number; yaw: number } | null = null, idleSince = 0, w = 1, h = 1, raf = 0, visible = true, alive = true;
    const reduced = motionReduced();
    const v = new THREE.Vector3();

    const fit = () => {
      w = el.clientWidth || 300; h = el.clientHeight || 400;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const half = Math.tan((camera.fov * Math.PI) / 360);
      const dist = Math.max(3.3, 0.98 / half, 0.5 / (camera.aspect * half));
      camera.position.set(0, 0.95, dist);
      camera.lookAt(0, 0.9, 0);
      camera.updateProjectionMatrix();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    const io = new IntersectionObserver((e) => { visible = e[0]?.isIntersecting ?? true; }, { threshold: 0.05 });
    io.observe(el);

    const place = () => {
      if (!rig) return;
      rig.root.updateMatrixWorld(true);
      for (const hs of HOTSPOTS) {
        const b = dots.current[hs.id];
        if (!b) continue;
        v.set(...hs.at).applyMatrix4(rig.root.matrixWorld).project(camera);
        b.style.left = `${((v.x + 1) / 2) * 100}%`;
        b.style.top = `${((1 - v.y) / 2) * 100}%`;
        // a point on the far side of the figure fades out, one facing us shines
        const facing = THREE.MathUtils.clamp(0.35 + Math.cos(yaw * Math.PI / 180) * 0.65 * (hs.id === "back" ? -0.4 : 1), 0.18, 1);
        b.style.opacity = String(sel.current && sel.current !== hs.id ? Math.min(facing, 0.35) : facing);
      }
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!rig || !visible || document.hidden) return;
      const target = sel.current ? 0 : null;
      if (drag) idleSince = now;
      else if (target !== null) yaw += (target - yaw) * 0.12; // turn to face the chosen point
      else if (!reduced && now - idleSince > 2500) yaw = 26 * Math.sin(now / 2600); // sways gently when nobody is touching it
      rig.root.rotation.y = (yaw * Math.PI) / 180;
      renderer.render(scene, camera);
      place();
    };

    const onDown = (e: PointerEvent) => { drag = { x: e.clientX, yaw }; el.setPointerCapture(e.pointerId); };
    const onMove = (e: PointerEvent) => { if (drag) { yaw = drag.yaw + (e.clientX - drag.x) * 0.6; } };
    const onUp = () => { drag = null; idleSince = performance.now(); };
    const stage = el;
    stage.addEventListener("pointerdown", onDown); stage.addEventListener("pointermove", onMove); stage.addEventListener("pointerup", onUp); stage.addEventListener("pointercancel", onUp);

    loadSkeleton().then((loaded) => {
      if (!alive) { loaded.dispose(); return; }
      rig = loaded;
      scene.add(loaded.root);
      idleSince = performance.now() - 1500;
      cb.current.onReady();
      raf = requestAnimationFrame(tick);
    }).catch(() => { if (alive) cb.current.onFail(); });

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect();
      stage.removeEventListener("pointerdown", onDown); stage.removeEventListener("pointermove", onMove); stage.removeEventListener("pointerup", onUp); stage.removeEventListener("pointercancel", onUp);
      if (rig) { scene.remove(rig.root); rig.dispose(); rig = null; }
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div ref={host} className="bh-host" role="group" aria-label="3D skeleton: drag to turn it, tap a glowing point">
      {HOTSPOTS.map((h) => (
        <button key={h.id} ref={(n) => { dots.current[h.id] = n; }} type="button" className={"bh-dot" + (selected === h.id ? " is-on" : "") + (selected && selected !== h.id ? " is-dim" : "")} style={{ left: "50%", top: "50%" }} aria-pressed={selected === h.id} aria-label={labelOf(h.id)} onClick={() => onSelect(h.id)}>
          <span className="bh-dot-label">{labelOf(h.id)}</span>
        </button>
      ))}
    </div>
  );
}
