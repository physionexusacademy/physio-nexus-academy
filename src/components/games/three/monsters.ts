import type * as THREE_NS from "three";
type T = typeof THREE_NS;

export type Spec = { color: number; glow: number; scale?: number; shape?: [number, number, number]; props: string[]; red?: boolean; ghost?: boolean };
/** Visual identity of every boss: colour, glow and the props that tell you what condition it is. */
export const SPECS: Record<string, Spec> = {
  "ankle-sprain": { shape: [1.0,0.9,1.1], color: 0xd9822b, glow: 0xff9d2e, props: ["horns", "twistring"] },
  "frozen-shoulder": { shape: [1.25,1.05,1.05], color: 0x7fd6ee, glow: 0x4cc9f0, scale: 1.1, props: ["crystals"] },
  "knee-oa": { shape: [0.95,1.3,0.9], color: 0xd8d2c2, glow: 0xb9a98b, props: ["gears", "bumps"] },
  "tennis-elbow": { shape: [1.0,1.15,1.0], color: 0x6aa84f, glow: 0xb6e04a, props: ["tennisball", "horns"] },
  "acute-lbp": { shape: [0.9,1.35,0.9], color: 0xc2362b, glow: 0xff6a1a, props: ["flames", "spikes"] },
  "plantar-heel": { shape: [1.3,0.8,1.1], color: 0x8b5a3c, glow: 0xff8a3d, props: ["heelspike", "spikes"] },
  pfp: { shape: [1.15,0.9,1.0], color: 0x3b6fb6, glow: 0x4fd1c5, props: ["tentacles", "kneecap"] },
  "hemi-shoulder": { shape: [1.0,1.2,0.9], color: 0x7a5fb0, glow: 0xa78bfa, props: ["limparm"] },
  "parkinson-fog": { shape: [0.9,1.25,0.9], color: 0x6b7f99, glow: 0x9fb7d9, props: ["chains"] },
  "cuff-pain": { shape: [1.25,1.0,1.0], color: 0xb53a3a, glow: 0xff5a5a, props: ["claws", "horns"] },
  achilles: { shape: [0.9,1.35,0.95], color: 0xb0a032, glow: 0xffd23f, props: ["cord", "spikes"] },
  whiplash: { shape: [0.85,1.5,0.8], color: 0xc7d6f2, glow: 0x9ec5ff, ghost: true, props: ["wisps"] },
  "cauda-equina": { shape: [1.1,1.25,1.1], color: 0x7a1020, glow: 0xff1744, scale: 1.15, red: true, props: ["siren", "spikes"] },
  dvt: { shape: [1.2,0.95,1.0], color: 0x5a0d18, glow: 0xff3355, red: true, props: ["siren", "clots"] },
  scaphoid: { shape: [1.0,1.0,1.0], color: 0xe8e0d0, glow: 0xff5566, red: true, props: ["siren", "shards"] },
};

export type Monster = { group: THREE_NS.Group; update: (t: number, dt: number) => void; flash: (a: number) => void; bodyY: number };

export function buildMonster(THREE: T, spec: Spec): Monster {
  const g = new THREE.Group();
  const mats: { m: THREE_NS.MeshStandardMaterial; base: THREE_NS.Color; bi: number }[] = [];
  const mat = (color: number, glow = 0x000000, gi = 0, o: THREE_NS.MeshStandardMaterialParameters = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, flatShading: true, emissive: glow, emissiveIntensity: gi, ...o });
    mats.push({ m, base: new THREE.Color(glow), bi: gi });
    return m;
  };
  const add = (mesh: THREE_NS.Object3D, parent: THREE_NS.Object3D = g) => { parent.add(mesh); return mesh; };
  const bodyMat = mat(spec.color, spec.glow, 0.18, spec.ghost ? { transparent: true, opacity: 0.72 } : {});
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 2), bodyMat);
  const sh = spec.shape ?? [1, 1, 1]; body.userData.sh = sh; body.scale.set(sh[0], 1.08 * sh[1], 0.95 * sh[2]); body.position.y = 1.6; add(body);
  // glowing aura behind the monster
  const cv = document.createElement("canvas"); cv.width = cv.height = 128; const cx = cv.getContext("2d")!; const gr = cx.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,.9)"); gr.addColorStop(0.5, "rgba(255,255,255,.25)"); gr.addColorStop(1, "rgba(255,255,255,0)"); cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
  const aura = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), color: spec.glow, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); aura.position.set(0, 2.0, -1.6); add(aura);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.8, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.03; add(shadow);
  // belly plate and face
  const eyeW = mat(0xffffff, 0xffffff, 0.5), pupil = mat(0x111111, spec.glow, 1.4);
  const eyes: THREE_NS.Group[] = [];
  for (const sx of [-1, 1]) {
    const e = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), eyeW); e.add(ball);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), pupil); p.position.z = 0.22; e.add(p);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.2), mat(0x1a1a1a)); brow.position.set(0, 0.34, 0.08); brow.rotation.z = sx * -0.42; e.add(brow);
    e.position.set(sx * 0.5, 1.95, 1.0); add(e); eyes.push(e);
  }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.28, 0.2), mat(0x1b0b0b)); mouth.position.set(0, 1.35, 1.17); add(mouth);
  const teeth = mat(0xfaf5e8);
  for (let i = -2; i <= 2; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 5), teeth); t.position.set(i * 0.17, 1.45, 1.23); t.rotation.x = Math.PI; add(t); }
  // arms
  const arms: THREE_NS.Group[] = [];
  for (const sx of [-1, 1]) {
    const a = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 1.0, 8), mat(spec.color, spec.glow, 0.1)); upper.position.y = -0.5; a.add(upper);
    const fist = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), mat(spec.color, spec.glow, 0.1)); fist.position.y = -1.08; a.add(fist);
    a.position.set(sx * 1.35, 1.9, 0.1); a.rotation.z = sx * 0.35; add(a); arms.push(a);
  }
  const anims: ((t: number, dt: number) => void)[] = [];
  const cone = (r: number, h: number, m: THREE_NS.Material, seg = 6) => new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m);
  for (const prop of spec.props) {
    switch (prop) {
      case "horns": for (const sx of [-1, 1]) { const h = cone(0.2, 0.9, mat(0xf2ead0, spec.glow, 0.2)); h.position.set(sx * 0.75, 2.85, 0.1); h.rotation.z = sx * -0.45; add(h); } break;
      case "spikes": for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const s = cone(0.14, 0.6, mat(0x1f1f1f, spec.glow, 0.5)); s.position.set(Math.cos(a) * 1.0, 2.1 + Math.sin(a * 2) * 0.2, -0.7 - Math.abs(Math.sin(a)) * 0.2); s.rotation.set(-0.9, 0, -Math.cos(a) * 0.8); add(s); } break;
      case "crystals": for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const c = cone(0.22 + (i % 3) * 0.06, 1.1 + (i % 4) * 0.35, mat(0xbdefff, 0x39c0f0, 0.8, { transparent: true, opacity: 0.85 }), 5); c.position.set(Math.cos(a) * 1.1, 2.4 + (i % 2) * 0.3, Math.sin(a) * 0.8 - 0.2); c.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.6); add(c); } break;
      case "gears": for (const [x, y, s] of [[-1.6, 0.9, 1], [1.5, 1.2, 0.8]] as number[][]) { const gr = new THREE.Mesh(new THREE.TorusGeometry(0.55 * s, 0.2 * s, 6, 10), mat(0x8c8c94, 0x000000, 0, { metalness: 0.6 })); gr.position.set(x, y, 0.6); add(gr); anims.push((t) => { gr.rotation.z = t * (x < 0 ? 1.1 : -1.5); }); } break;
      case "bumps": for (let i = 0; i < 14; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14 + (i % 3) * 0.05, 0), mat(0xefe6cf)); const a = i * 2.4, y = 0.6 + (i % 7) * 0.38; b.position.set(Math.cos(a) * 1.05, y + 0.9, 0.7 + Math.sin(a) * 0.35); add(b); } break;
      case "tennisball": { const ball = new THREE.Group(); const sph = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 14), mat(0xd7ef3b, 0x8fb300, 0.25, { flatShading: false })); ball.add(sph); for (const r of [0, Math.PI / 2]) { const seam = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 6, 24, Math.PI), mat(0xffffff)); seam.rotation.set(r, 0.9, 0); ball.add(seam); } ball.position.set(2.0, 0.55, 0.9); add(ball); anims.push((t) => { ball.position.y = 0.55 + Math.abs(Math.sin(t * 2.2)) * 0.55; ball.rotation.x = t * 2; }); break; }
      case "flames": for (let i = 0; i < 7; i++) { const f = cone(0.22, 0.9, mat(0xff7a1a, 0xff4d00, 1.2, { transparent: true, opacity: 0.9 }), 5); f.position.set((i - 3) * 0.42, 3.0 - Math.abs(i - 3) * 0.12, -0.1); add(f); anims.push((t) => { f.scale.y = 1 + 0.35 * Math.sin(t * 9 + i * 1.7); f.scale.x = 1 + 0.15 * Math.sin(t * 7 + i); }); } break;
      case "heelspike": { const sp = cone(0.55, 1.6, mat(0xf0e0c0, 0xff7a1a, 0.5), 7); sp.position.set(0, 0.3, 0.3); sp.rotation.x = Math.PI; add(sp); anims.push((t) => { sp.position.y = 0.3 + Math.abs(Math.sin(t * 2.5)) * 0.4; }); break; }
      case "kneecap": { const k = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), mat(0x2d4f86, spec.glow, 0.25, { flatShading: false })); k.scale.set(1, 0.7, 0.5); k.position.set(0, 1.0, 1.0); add(k); break; }
      case "tentacles": for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI - Math.PI; const pts = [0, 1, 2, 3].map((k) => new THREE.Vector3(Math.cos(a) * (0.5 + k * 0.5), 0.9 - k * 0.12, Math.sin(a * 2) * 0.3 + k * 0.1)); const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.16 - i * 0.004, 6), mat(0x4a86d6, spec.glow, 0.2)); const pv = new THREE.Group(); pv.add(tube); pv.position.set(0, 0.9, 0.2); add(pv); anims.push((t) => { pv.rotation.z = Math.sin(t * 1.8 + i) * 0.22; pv.rotation.y = Math.cos(t * 1.3 + i) * 0.15; }); } break;
      case "limparm": { arms[1].children.forEach((c) => { c.scale.y *= 1.0; }); arms[1].rotation.z = 0.05; arms[1].scale.y = 1.55; anims.push((t) => { arms[1].rotation.z = 0.05 + Math.sin(t * 1.2) * 0.04; }); const sling = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 6, 18), mat(0x9ca3af)); sling.position.set(1.25, 3.0, 0.2); sling.rotation.y = 1.2; add(sling); break; }
      case "chains": for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 6, 10), mat(0x9aa7b8, 0x000000, 0, { metalness: 0.7 })); r.position.set(-1.1 + i * 0.44, 0.35, 0.8); r.rotation.y = i % 2 ? 0 : Math.PI / 2; add(r); } for (const sx of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, 0.8), mat(0xaee6ff, 0x4cc9f0, 0.5, { transparent: true, opacity: 0.8 })); b.position.set(sx * 0.7, 0.35, 0.1); add(b); } break;
      case "claws": for (const sx of [-1, 1]) { const c = new THREE.Group(); const upper = cone(0.3, 1.5, mat(0x2a2a2a, spec.glow, 0.6), 5); upper.position.y = 0.7; const lower = cone(0.3, 1.5, mat(0x2a2a2a, spec.glow, 0.6), 5); lower.position.y = 0.7; upper.rotation.z = 0.25; lower.rotation.z = -0.25; c.add(upper, lower); c.position.set(sx * 1.9, 0.6, 0.8); c.rotation.z = sx * -0.2; add(c); anims.push((t) => { const o = 0.2 + 0.2 * Math.sin(t * 3 + sx); upper.rotation.z = o; lower.rotation.z = -o; }); } break;
      case "cord": { const cd = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.4, 8), mat(0xe8d69a, 0xffc400, 0.7)); cd.position.set(0, 0.2, 1.0); add(cd); const frayed = cone(0.3, 0.6, mat(0xf5ecc4, 0xffc400, 0.5), 7); frayed.position.set(0, 1.55, 1.0); add(frayed); anims.push((t) => { cd.scale.x = 1 + 0.15 * Math.sin(t * 8); }); break; }
      case "wisps": for (let i = 0; i < 6; i++) { const w = cone(0.3, 1.8, mat(0xe0ecff, 0x9ec5ff, 0.6, { transparent: true, opacity: 0.5 }), 6); w.position.set((i - 2.5) * 0.45, 0.45, 0.0); w.rotation.x = Math.PI; add(w); anims.push((t) => { w.scale.y = 1 + 0.4 * Math.sin(t * 2 + i); w.position.x = (i - 2.5) * 0.45 + Math.sin(t * 1.5 + i) * 0.1; }); } break;
      case "siren": { const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.5, 10), mat(0xff1744, 0xff1744, 1.4)); dome.position.set(0, 3.4, 0); add(dome); const pl = new THREE.PointLight(0xff1744, 12, 12); pl.position.set(0, 3.4, 1); add(pl); const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.9, 0.12), mat(0xffffff, 0xff1744, 1)); bar.position.set(0, 4.35, 0.4); add(bar); const dot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mat(0xffffff, 0xff1744, 1)); dot.position.set(0, 3.75, 0.4); add(dot); anims.push((t) => { pl.intensity = 6 + 10 * (0.5 + 0.5 * Math.sin(t * 7)); pl.position.x = Math.sin(t * 7) * 2; }); break; }
      case "clots": for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34 + (i % 2) * 0.1, 1), mat(0x3a0710, 0xaa1030, 0.4)); g.add(c); anims.push((t) => { const a = t * 0.9 + i * 1.26; c.position.set(Math.cos(a) * 1.9, 1.0 + Math.sin(a * 1.7) * 0.5 + 0.9, Math.sin(a) * 0.9); }); } break;
      case "shards": for (let i = 0; i < 5; i++) { const s = cone(0.18, 1.2, mat(0xf2ead8, 0xff5566, 0.3), 4); s.position.set((i - 2) * 0.7, 3.0 + (i % 2) * 0.25, 0.3); s.rotation.z = (i - 2) * 0.35; add(s); } break;
      case "twistring": { const r = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.1, 6, 22), mat(0xffd9a0, 0xffa24a, 0.8)); r.position.y = 1.0; r.rotation.x = 1.2; add(r); anims.push((t) => { r.rotation.z = t * 1.4; r.rotation.x = 1.2 + Math.sin(t * 2) * 0.3; }); break; }
    }
  }
  const white = new THREE.Color(0xffffff);
  const flash = (a: number) => { for (const { m, base, bi } of mats) { m.emissive.copy(base).lerp(white, a); m.emissiveIntensity = bi + a * 1.6; } };
  const sc = spec.scale ?? 1; g.scale.setScalar(sc);
  const update = (t: number, dt: number) => {
    const sh = body.userData.sh as number[];
    body.scale.set(sh[0] * (1 + Math.sin(t * 2) * 0.02), sh[1] * (1.08 + Math.sin(t * 2 + 1) * 0.03), sh[2] * 0.95);
    aura.scale.setScalar(1 + Math.sin(t * 1.5) * 0.08);
    eyes.forEach((e) => { e.rotation.y = Math.sin(t * 0.8) * 0.25; e.rotation.x = Math.cos(t * 0.6) * 0.1; });
    arms.forEach((a, i) => { if (!spec.props.includes("limparm") || i === 0) a.rotation.x = Math.sin(t * 2.2 + i * 2) * 0.25; });
    mouth.scale.y = 1 + Math.max(0, Math.sin(t * 1.5)) * 0.4;
    for (const f of anims) f(t, dt);
  };
  return { group: g, update, flash, bodyY: 1.6 };
}
