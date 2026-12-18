import type * as THREE_NS from "three";
import { motionReduced } from "@/lib/motion";

export type RunState = { laneX: number; p: number; gateNames: string[] | null; gateId: number; t: number; speed: number; flash: number; flashC: number; shake: number; zone: number };
export type GateTheme = { bg: number; zones: number[]; seg: number; wall: number; floor: number; accent: number; spark: number; orb: number; halo: number; p1: string; p2: string; num: string; hue: number; fibres: number };
export type NerveScene = { render: (s: RunState, dt: number) => void; burst: (lane: number, ok: boolean) => void; dispose: () => void };

const LANE = 2.7;
/** Themed runner tunnel for the gate games (same engine as the Nerve Runner scene, with its own colours and shapes). Created lazily so three.js stays out of the first load. */
export async function createGateScene(host: HTMLElement, T: GateTheme): Promise<NerveScene | null> {
  const THREE = await import("three");
  let renderer: THREE_NS.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }); } catch { return null; }
  const reduce = motionReduced();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const bg = new THREE.Color(T.bg); scene.background = bg; scene.fog = new THREE.FogExp2(T.bg, 0.022);
  const cam = new THREE.PerspectiveCamera(66, 1, 0.1, 140); cam.position.set(0, 0.2, 6.2);
  scene.add(new THREE.AmbientLight(0x88aaff, 0.7));
  const lamp = new THREE.PointLight(T.zones[0], 30, 40); lamp.position.set(0, 3, -6); scene.add(lamp);
  // sheath tunnel: moving rings + translucent walls
  const zones = T.zones;
  const ringMat = new THREE.MeshBasicMaterial({ color: zones[0], transparent: true, opacity: 0.7 });
  const RN = 26, GAP = 4.5, rings: THREE_NS.Mesh[] = [];
  for (let i = 0; i < RN; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.09, 6, T.seg), ringMat); r.position.z = -i * GAP; scene.add(r); rings.push(r); }
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(5.9, 5.9, 140, T.seg, 1, true), new THREE.MeshBasicMaterial({ color: T.wall, side: THREE.BackSide, transparent: true, opacity: 0.85 }));
  wall.rotation.x = Math.PI / 2; wall.position.z = -60; scene.add(wall);
  // fibres: long glowing strands along the wall
  const fibreMat = new THREE.MeshBasicMaterial({ color: zones[0], transparent: true, opacity: 0.35 }); const fibres: THREE_NS.Mesh[] = [];
  for (let i = 0; i < T.fibres; i++) { const a = (i / T.fibres) * Math.PI * 2; const f = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 140, 4), fibreMat); f.rotation.x = Math.PI / 2; f.position.set(Math.cos(a) * 5.5, Math.sin(a) * 5.5, -60); scene.add(f); fibres.push(f); }
  // track
  const track = new THREE.Mesh(new THREE.PlaneGeometry(LANE * 3 + 0.8, 140), new THREE.MeshBasicMaterial({ color: T.floor, transparent: true, opacity: 0.9 }));
  track.rotation.x = -Math.PI / 2; track.position.set(0, -2.2, -60); scene.add(track);
  for (const x of [-1.5, -0.5, 0.5, 1.5]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 140), new THREE.MeshBasicMaterial({ color: T.accent, transparent: true, opacity: 0.55 })); l.rotation.x = -Math.PI / 2; l.position.set(x * LANE, -2.19, -60); scene.add(l); }
  // streaming signal particles
  const SN = 420, sp = new Float32Array(SN * 3), sv = new Float32Array(SN);
  for (let i = 0; i < SN; i++) { const a = Math.random() * 6.283, r = 1 + Math.random() * 4.6; sp[i * 3] = Math.cos(a) * r; sp[i * 3 + 1] = Math.sin(a) * r * 0.8; sp[i * 3 + 2] = -Math.random() * 100; sv[i] = 0.5 + Math.random(); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  const stream = new THREE.Points(sg, new THREE.PointsMaterial({ color: T.spark, size: 0.1, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(stream);
  // player signal
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), new THREE.MeshBasicMaterial({ color: T.orb })); scene.add(orb);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.85, 20, 16), new THREE.MeshBasicMaterial({ color: T.halo, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })); orb.add(halo);
  const orbLight = new THREE.PointLight(T.halo, 14, 12); orb.add(orbLight);
  // gate: three hologram panels with nerve names
  const gate = new THREE.Group(); scene.add(gate); gate.visible = false;
  const panels: { mesh: THREE_NS.Mesh; cv: HTMLCanvasElement; tex: THREE_NS.CanvasTexture; frame: THREE_NS.LineSegments }[] = [];
  for (let i = 0; i < 3; i++) {
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = 512;
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    mesh.position.set((i - 1) * LANE, 0.0, 0); gate.add(mesh);
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(2.5, 2.5)), new THREE.LineBasicMaterial({ color: T.accent })); frame.position.copy(mesh.position); gate.add(frame);
    panels.push({ mesh, cv, tex, frame });
  }
  const drawPanel = (i: number, text: string) => {
    const { cv, tex } = panels[i]; const c = cv.getContext("2d")!;
    c.clearRect(0, 0, 512, 512);
    const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, T.p1); g.addColorStop(1, T.p2);
    c.fillStyle = g; c.fillRect(0, 0, 512, 512);
    c.strokeStyle = "#" + T.accent.toString(16).padStart(6, "0"); c.lineWidth = 10; c.strokeRect(5, 5, 502, 502);
    c.fillStyle = T.num; c.font = "900 120px system-ui,sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(i + 1), 256, 120);
    c.fillStyle = "#ffffff"; let size = 78; c.font = `800 ${size}px system-ui,sans-serif`;
    const words = text.split(" "); const lines: string[] = []; let cur = "";
    const fit = () => { lines.length = 0; cur = ""; for (const w of words) { const t = cur ? cur + " " + w : w; if (c.measureText(t).width > 460 && cur) { lines.push(cur); cur = w; } else cur = t; } lines.push(cur); };
    fit(); while ((lines.some((l) => c.measureText(l).width > 450) || lines.length > 3) && size > 30) { size -= 4; c.font = `800 ${size}px system-ui,sans-serif`; fit(); }
    lines.forEach((l, k) => c.fillText(l, 256, 300 + (k - (lines.length - 1) / 2) * size * 1.15));
    tex.needsUpdate = true;
  };
  // bursts
  const MAXP = 300, bp = new Float32Array(MAXP * 3), bc = new Float32Array(MAXP * 3), bv = new Float32Array(MAXP * 3), bl = new Float32Array(MAXP);
  const bg2 = new THREE.BufferGeometry(); bg2.setAttribute("position", new THREE.BufferAttribute(bp, 3)); bg2.setAttribute("color", new THREE.BufferAttribute(bc, 3));
  const bursts = new THREE.Points(bg2, new THREE.PointsMaterial({ size: 0.2, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); bursts.frustumCulled = false; scene.add(bursts);
  let bi = 0;
  const burst = (lane: number, ok: boolean) => {
    const col = new THREE.Color(ok ? 0x2dd4bf : 0xf43f5e);
    for (let k = 0; k < (ok ? 70 : 90); k++) { const i = bi++ % MAXP; bp[i * 3] = (lane - 1) * LANE; bp[i * 3 + 1] = -1.5; bp[i * 3 + 2] = 0; const a = Math.random() * 6.283, s = 2 + Math.random() * 5; bv[i * 3] = Math.cos(a) * s; bv[i * 3 + 1] = Math.abs(Math.sin(a)) * s; bv[i * 3 + 2] = (Math.random() - 0.3) * s; bl[i] = 1; bc[i * 3] = col.r; bc[i * 3 + 1] = col.g; bc[i * 3 + 2] = col.b; }
  };
  const resize = () => { const w = host.clientWidth || 600, h = host.clientHeight || 380; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < 1.3 ? 78 : 66; cam.updateProjectionMatrix(); };
  resize(); const ro = new ResizeObserver(resize); ro.observe(host);
  let lastGate = -1, ringOff = 0, zoneNow = -1;
  const render = (s: RunState, dt: number) => {
    // zone colour (changes every 20 gates)
    if (s.zone !== zoneNow) { zoneNow = s.zone; const c = zones[s.zone % zones.length]; ringMat.color.setHex(c); fibreMat.color.setHex(c); lamp.color.setHex(c); }
    ringOff = (ringOff + s.speed * 38 * dt) % GAP;
    rings.forEach((r, i) => { r.position.z = -i * GAP + ringOff; });
    for (let i = 0; i < SN; i++) { sp[i * 3 + 2] += sv[i] * s.speed * 60 * dt; if (sp[i * 3 + 2] > 6) sp[i * 3 + 2] = -100; }
    sg.attributes.position.needsUpdate = true;
    if (s.gateId !== lastGate) { lastGate = s.gateId; if (s.gateNames) s.gateNames.forEach((n, i) => drawPanel(i, n)); }
    gate.visible = !!s.gateNames;
    if (s.gateNames) { gate.position.set(0, -0.6, -70 * (1 - s.p / 0.9)); const near = 1 - Math.min(1, -gate.position.z / 30); panels.forEach((pn) => { (pn.frame.material as THREE_NS.LineBasicMaterial).color.setHSL(T.hue, 0.8, 0.5 + near * 0.2); }); }
    const x = (s.laneX - 1) * LANE;
    orb.position.set(x, -1.5 + Math.sin(s.t * 6) * 0.05, 0.4);
    halo.scale.setScalar(1 + Math.sin(s.t * 8) * 0.1);
    for (let i = 0; i < MAXP; i++) { if (bl[i] <= 0) { bp[i * 3 + 1] = -50; continue; } bl[i] -= dt * 1.1; bv[i * 3 + 1] -= dt * 8; bp[i * 3] += bv[i * 3] * dt; bp[i * 3 + 1] += bv[i * 3 + 1] * dt; bp[i * 3 + 2] += bv[i * 3 + 2] * dt; }
    bg2.attributes.position.needsUpdate = true; bg2.attributes.color.needsUpdate = true;
    const f = s.flash; bg.setHex(T.bg).lerp(new THREE.Color(s.flashC), f * 0.22);
    const sk = reduce ? 0 : s.shake * 0.35;
    cam.position.set(x * 0.35 + (Math.random() - 0.5) * sk, 0.2 + (Math.random() - 0.5) * sk, 6.2);
    cam.lookAt(x * 0.15, -0.3, -10); cam.rotation.z = -(s.laneX - 1) * 0.04;
    renderer.render(scene, cam);
  };
  const dispose = () => {
    ro.disconnect();
    scene.traverse((o) => { const m = o as THREE_NS.Mesh; if (m.geometry) m.geometry.dispose(); const mm = m.material as THREE_NS.Material | THREE_NS.Material[] | undefined; if (mm) (Array.isArray(mm) ? mm : [mm]).forEach((x) => x.dispose()); });
    panels.forEach((p) => p.tex.dispose()); renderer.dispose(); renderer.domElement.remove();
  };
  return { render, burst, dispose };
}
