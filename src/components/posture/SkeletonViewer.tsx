"use client";

/**
 * The illustrative 3D skeleton of the Full Posture Scan: drag to turn it, or use the Front / Side / Back buttons. It draws only while it is on screen and the tab is
 * visible, never spins when the person has asked for reduced motion, and frees its graphics memory when it closes. See skeleton-build.ts for what it is (and is not).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { SkeletonPose } from "@/lib/posture/scan";
import { loadSkeleton, type Severities, type SkeletonRig } from "./skeleton-rig";
import { motionReduced } from "@/lib/motion";

/** What a parent can ask of the viewer: a still picture of the skeleton turned to an angle (0 front, 90 side, 180 back), on a navy ground, as a JPEG data URL. Used for the PDF report. */
export type SkeletonApi = { snapshot: (yawDegrees: number) => string | null };

export type ViewerLabels = { front: string; side: string; back: string; spin: string; stop: string; noGl: string; hint: string; loading: string; loadFailed: string };
const PRESETS = { front: 0, side: 90, back: 180 } as const;

export default function SkeletonViewer({ pose, severities, labels, autoSpin = false, bare = false, onApi }: { pose: SkeletonPose; severities: Severities; labels: ViewerLabels; autoSpin?: boolean; bare?: boolean; onApi?: (api: SkeletonApi | null) => void }) {
  const apiRef = useRef(onApi);
  apiRef.current = onApi;
  const host = useRef<HTMLDivElement>(null);
  const state = useRef<{ renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; rig: SkeletonRig | null; yaw: number; pitch: number; dirty: boolean; spin: boolean } | null>(null);
  const [rig, setRig] = useState<SkeletonRig | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [spin, setSpin] = useState(false);

  // one renderer for the life of the component
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power", preserveDrawingBuffer: true });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(bare ? 1.25 : 2, window.devicePixelRatio || 1)); // the homepage picture does not need more
    renderer.domElement.className = "sv-canvas";
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x4a5c6a, 1.15));
    const key = new THREE.DirectionalLight(0xffffff, 1.5);
    key.position.set(2, 3, 3);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x8fe8ff, 0.7);
    rim.position.set(-3, 2, -2);
    scene.add(rim);
    const floor = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.45, 64), new THREE.MeshBasicMaterial({ color: 0x2ee6d6, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.002;
    scene.add(floor);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    const s = { renderer, scene, camera, rig: null as SkeletonRig | null, yaw: 0, pitch: 0, dirty: true, spin: false };
    state.current = s;
    const snapshot = (yaw: number): string | null => {
      try {
        const cur = state.current;
        if (!cur || !cur.rig) return null;
        const prev = { yaw: cur.yaw, pitch: cur.pitch };
        cur.rig.root.rotation.y = (yaw * Math.PI) / 180;
        cur.rig.root.rotation.x = 0;
        cur.renderer.render(cur.scene, cur.camera);
        const src = cur.renderer.domElement;
        const out = document.createElement("canvas");
        out.width = src.width; out.height = src.height;
        const g = out.getContext("2d");
        if (!g) return null;
        const bg = g.createRadialGradient(out.width / 2, out.height * 0.4, 10, out.width / 2, out.height * 0.4, Math.max(out.width, out.height) * 0.8);
        bg.addColorStop(0, "#123b66"); bg.addColorStop(1, "#071a33");
        g.fillStyle = bg; g.fillRect(0, 0, out.width, out.height);
        g.drawImage(src, 0, 0);
        const url = out.toDataURL("image/jpeg", 0.88);
        cur.yaw = prev.yaw; cur.pitch = prev.pitch; cur.dirty = true; // back to where the visitor had turned it
        return url;
      } catch { return null; }
    };
    apiRef.current?.({ snapshot });

    const fit = () => {
      const w = el.clientWidth || 300, h = el.clientHeight || 420;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // keep the whole figure (about 1.8 m tall) in view on any shape of box
      const half = Math.tan((camera.fov * Math.PI) / 360);
      const dist = Math.max(3.3, 0.98 / half, 0.5 / (camera.aspect * half));
      camera.position.set(0, 0.95, dist);
      camera.lookAt(0, 0.9, 0);
      camera.updateProjectionMatrix();
      s.dirty = true;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);

    let visible = true;
    const io = new IntersectionObserver((entries) => { visible = entries[0]?.isIntersecting ?? true; }, { threshold: 0.05 });
    io.observe(el);
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!visible || document.hidden) return;
      if (s.spin) { s.yaw += 0.6; s.dirty = true; }
      if (!s.dirty) return;
      if (s.rig) { s.rig.root.rotation.y = (s.yaw * Math.PI) / 180; s.rig.root.rotation.x = (s.pitch * Math.PI) / 180; }
      renderer.render(scene, camera);
      s.dirty = false;
    };
    raf = requestAnimationFrame(tick);

    // drag to turn: sideways turns the figure, up and down tips it a little
    let down: { x: number; y: number; yaw: number; pitch: number } | null = null;
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY, yaw: s.yaw, pitch: s.pitch }; el.setPointerCapture(e.pointerId); s.spin = false; setSpin(false); };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      s.yaw = down.yaw + (e.clientX - down.x) * 0.6;
      s.pitch = Math.max(-25, Math.min(25, down.pitch + (e.clientY - down.y) * 0.25));
      s.dirty = true;
    };
    const onUp = () => { down = null; };
    el.addEventListener("pointerdown", onDown); el.addEventListener("pointermove", onMove); el.addEventListener("pointerup", onUp); el.addEventListener("pointercancel", onUp);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") { s.yaw -= 10; s.dirty = true; e.preventDefault(); }
      if (e.key === "ArrowRight") { s.yaw += 10; s.dirty = true; e.preventDefault(); }
    };
    el.addEventListener("keydown", onKey);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect();
      el.removeEventListener("pointerdown", onDown); el.removeEventListener("pointermove", onMove); el.removeEventListener("pointerup", onUp); el.removeEventListener("pointercancel", onUp); el.removeEventListener("keydown", onKey);
      if (s.rig) { scene.remove(s.rig.root); s.rig.dispose(); s.rig = null; }
      floor.geometry.dispose(); (floor.material as THREE.Material).dispose();
      renderer.dispose();
      renderer.domElement.remove();
      state.current = null;
      apiRef.current?.(null);
    };
  }, []);

  // load the bones once (a static file, read on this device)
  useEffect(() => {
    let cancelled = false;
    loadSkeleton().then((loaded) => {
      const s = state.current;
      if (cancelled || !s) { loaded.dispose(); return; }
      s.rig = loaded; s.scene.add(loaded.root); s.dirty = true;
      if (autoSpin && !motionReduced()) { s.spin = true; setSpin(true); }
      setRig(loaded);
    }).catch(() => { if (!cancelled) setLoadFailed(true); });
    return () => { cancelled = true; };
  }, [autoSpin]);

  // pose the bones whenever the pose or the tints change
  useEffect(() => {
    const s = state.current;
    if (!s || !rig) return;
    rig.apply(pose, severities);
    s.dirty = true;
  }, [rig, pose, severities]);

  const turn = useCallback((yaw: number) => { const s = state.current; if (!s) return; s.yaw = yaw; s.pitch = 0; s.spin = false; s.dirty = true; setSpin(false); }, []);
  const toggleSpin = () => { const s = state.current; if (!s || motionReduced()) return; s.spin = !s.spin; setSpin(s.spin); };

  if (failed) return <p className="sv-fail" role="status">{labels.noGl}</p>;
  if (loadFailed) return <p className="sv-fail" role="status">{labels.loadFailed}</p>;
  return (
    <div className="sv">
      <div ref={host} className="sv-host" role="img" tabIndex={0} aria-label={labels.hint}>{!rig && <p className="sv-loading" role="status">{labels.loading}</p>}</div>
      {bare ? null : <div className="sv-bar" role="group" aria-label={labels.hint}>
        <button type="button" onClick={() => turn(PRESETS.front)}>{labels.front}</button>
        <button type="button" onClick={() => turn(PRESETS.side)}>{labels.side}</button>
        <button type="button" onClick={() => turn(PRESETS.back)}>{labels.back}</button>
        <button type="button" onClick={toggleSpin} aria-pressed={spin}>{spin ? labels.stop : labels.spin}</button>
      </div>}
    </div>
  );
}
