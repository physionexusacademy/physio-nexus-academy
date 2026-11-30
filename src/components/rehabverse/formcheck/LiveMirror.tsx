"use client";

/**
 * The 3D mirror of the camera check: PNA's standard skeleton, copying the person's arms, legs and trunk from the same pose points the check already reads, and coloured where a
 * cue is about a part of the body. It is drawn only after a picture has been read (never on its own timer), at most about 30 times a second, and not at all while the page is
 * hidden. Nothing is read back from the canvas, recorded or sent. It is a copy of the person's movement by a standard skeleton, not an X-ray and not a scan.
 */
import { useEffect, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { loadSkeleton, type Severities, type SkeletonRig } from "@/components/posture/skeleton-rig";
import { BodySmoother, bodyFromLandmarks, type MirrorRegion } from "@/lib/formcheck/live-body";
import type { Landmark } from "@/lib/formcheck/types";
import type { SkeletonPose } from "@/lib/posture/scan";

export type MirrorApi = {
  /** one picture's pose points, the picture's width over height, and the parts of the body a cue is about right now */
  push: (landmarks: Landmark[] | null, aspect: number, flagged: MirrorRegion[]) => void;
};

const FLAT: SkeletonPose = { headForward: 0, trunkLean: 0, kneeFlex: 0, shoulderTilt: 0, hipTilt: 0, headTilt: 0, trunkShift: 0, leftKnee: 0, rightKnee: 0, known: {} };
const CLEAR: Severities = { neck: null, shoulders: null, trunk: null, pelvis: null, leftKnee: null, rightKnee: null };
const MIN_GAP_MS = 33;

export default function LiveMirror({ apiRef, onUnavailable }: { apiRef: MutableRefObject<MirrorApi | null>; onUnavailable?: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const unavailable = useRef(onUnavailable);
  unavailable.current = onUnavailable;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: "low-power" });
    } catch {
      unavailable.current?.();
      return;
    }
    renderer.setPixelRatio(Math.min(1.25, window.devicePixelRatio || 1));
    renderer.domElement.className = "fc-mirror-canvas";
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x4a5c6a, 1.2));
    const key = new THREE.DirectionalLight(0xffffff, 1.4);
    key.position.set(2, 3, 3);
    scene.add(key);
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    const fit = () => {
      const w = el.clientWidth || 120, h = el.clientHeight || 170;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const half = Math.tan((camera.fov * Math.PI) / 360);
      const dist = Math.max(3.3, 1.0 / half, 0.75 / (camera.aspect * half)); // arms raised or out to the side still fit
      camera.position.set(0, 0.95, dist);
      camera.lookAt(0, 0.9, 0);
      camera.updateProjectionMatrix();
      dirty = true;
    };
    let dirty = true;
    let rig: SkeletonRig | null = null;
    let cancelled = false;
    let lastDraw = 0;
    let latest: { body: ReturnType<BodySmoother["push"]>; flagged: string } = { body: null, flagged: "" };
    const smoother = new BodySmoother();
    let sev: Severities = CLEAR;

    const draw = () => {
      if (!rig || document.hidden) return;
      const now = performance.now();
      if (now - lastDraw < MIN_GAP_MS) return;
      lastDraw = now;
      const b = latest.body;
      const pose: SkeletonPose = b ? { ...FLAT, trunkLean: b.trunkLean, trunkShift: b.trunkShift, shoulderTilt: b.shoulderTilt, hipTilt: b.hipTilt, headTilt: b.headTilt } : FLAT;
      rig.apply(pose, sev, b);
      renderer.render(scene, camera);
      dirty = false;
    };

    apiRef.current = {
      push: (landmarks, aspect, flagged) => {
        latest.body = smoother.push(bodyFromLandmarks(landmarks, aspect));
        const keyOf = flagged.join(",");
        if (keyOf !== latest.flagged) {
          latest.flagged = keyOf;
          sev = { ...CLEAR };
          for (const r of flagged) sev[r] = 2;
        }
        dirty = true;
        draw();
      },
    };

    const onLost = (e: Event) => { e.preventDefault(); unavailable.current?.(); };
    renderer.domElement.addEventListener("webglcontextlost", onLost);
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();
    const visible = () => { if (!document.hidden && dirty) draw(); };
    document.addEventListener("visibilitychange", visible);

    loadSkeleton().then((loaded) => {
      if (cancelled) { loaded.dispose(); return; }
      rig = loaded;
      scene.add(loaded.root);
      lastDraw = 0;
      draw();
    }).catch(() => { if (!cancelled) unavailable.current?.(); });

    return () => {
      cancelled = true;
      apiRef.current = null;
      ro.disconnect();
      document.removeEventListener("visibilitychange", visible);
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      if (rig) { scene.remove(rig.root); rig.dispose(); rig = null; }
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [apiRef]);

  return <div ref={host} className="fc-mirror-host" aria-hidden="true" />;
}
