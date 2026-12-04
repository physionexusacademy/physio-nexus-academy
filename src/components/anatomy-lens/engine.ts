/**
 * The Anatomy Lens engine: draws real 3D anatomy (BodyParts3D, CC BY 4.0) on top of a photo.
 *
 * The anatomy is a standard adult male model: it is moved, scaled and turned until it lines up with the photo (two points the person taps, or a body found by the pose model),
 * so it shows where the structures of that part of the body usually lie. It is not a scan and not the person's own insides.
 *
 * Everything is in the PHOTO's pixel space (x right, y down); the 3D scene uses x right, y up, so the conversions live here and nowhere else. The model is in metres, y up,
 * the person's left on +x, facing +z. Nothing is drawn by itself: the page asks for a render after every change (a still picture, never an animation loop).
 */
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { SchematicPath } from "./schematic";
import { groupOf } from "@/lib/anatomy-lens/groups";
import { triDepth, triDist, type Near } from "./clinical.ts";
import { WARP_GLSL_BODY, WARP_GLSL_DECL, WARP_MAX_NODES, warpPoint, type V2, type WarpSpec } from "./limb-warp.ts";

export type V3 = [number, number, number];
export type Layer = "bones" | "ligaments" | "muscles" | "nerves";
export type Side = "left" | "right";
export type PartMeta = { f: number; n: string; k: string; l: string; t: string; s: "left" | "right" | "mid" };
export type RegionData = { files: string[]; parts: PartMeta[] };
export type ModelIndex = { credit: string; points: { left: Record<string, V3>; right: Record<string, V3>; mid: Record<string, V3> }; regions: Record<string, RegionData> };
export type Pixel = { x: number; y: number };
export type LabelSpot = { k: string; l: string; t: string; cx: number; cy: number; w: number; h: number; area: number };

export const layerOf = (type: string): Layer => (type === "bone" ? "bones" : type === "muscle" ? "muscles" : type === "nerve" || type === "vessel" ? "nerves" : "ligaments");

const COLOR: Record<string, number> = { bone: 0xe8dcc2, ligament: 0xf1ead4, tendon: 0xf1ead4, joint: 0x86b9cc, nerve: 0xf2d33c, vessel: 0xd8342c };
const hash = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
function colorFor(meta: PartMeta): THREE.Color {
  if (meta.t === "muscle") { const c = new THREE.Color(0xb23f3a); c.offsetHSL(((hash(meta.k) % 100) - 50) / 2200, 0, ((hash(meta.k + "x") % 100) - 50) / 900); return c; }
  return new THREE.Color(COLOR[meta.t] ?? 0xdddddd);
}

type Entry = { mesh: THREE.Mesh; meta: PartMeta; layer: Layer; base: THREE.Color; gk: string; gl: string; clip?: boolean };

/**
 * The drawing surface: one canvas, one renderer, one scene with its lights. Several `LensEngine`s (one per part of the body: the trunk, the head, each arm, each leg) can share it,
 * each placed and warped on its own, so a whole body is drawn at once on one canvas.
 */
export class StageCore {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.OrthographicCamera;
  W: number; H: number;
  private raf = 0;
  /** the loaded model files, shared by every body part on this surface (the arm, the leg and the trunk sets reuse the same files), and their geometries, let go with the surface */
  readonly gltf = new Map<string, Promise<GLTF>>();
  readonly geometries = new Set<THREE.BufferGeometry>();
  constructor(canvas: HTMLCanvasElement, W: number, H: number) {
    this.W = W; this.H = H;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power", preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setClearColor(0x000000, 0);
    this.camera = new THREE.OrthographicCamera(0, W, H, 0, -5000, 5000);
    this.setSize(W, H);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x6a7280, 1.25));
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-300, 500, 900); this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xbfd8ff, 0.45); fill.position.set(400, -200, 500); this.scene.add(fill);
  }
  setSize(W: number, H: number) {
    this.W = W; this.H = H;
    this.renderer.setSize(W, H, false);
    this.camera.left = 0; this.camera.right = W; this.camera.top = H; this.camera.bottom = 0; this.camera.updateProjectionMatrix();
  }
  setQuality(low: boolean) {
    this.renderer.setPixelRatio(low ? 1 : Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setSize(this.W, this.H, false);
    if (!low) this.requestRender();
  }
  requestRender() {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => { this.raf = 0; this.renderer.render(this.scene, this.camera); });
  }
  renderNow() { cancelAnimationFrame(this.raf); this.raf = 0; this.renderer.render(this.scene, this.camera); }
  dispose() { cancelAnimationFrame(this.raf); for (const g of this.geometries) g.dispose(); this.geometries.clear(); this.gltf.clear(); this.renderer.dispose(); }
}

export class LensEngine {
  readonly core: StageCore;
  private readonly ownsCore: boolean;
  get renderer(): THREE.WebGLRenderer { return this.core.renderer; }
  private get scene(): THREE.Scene { return this.core.scene; }
  private get camera(): THREE.OrthographicCamera { return this.core.camera; }
  private place = new THREE.Group();   // position (px), scale (px per metre), roll
  private axisA = new THREE.Group();   // the width of the body part: these three groups stretch the anatomy across one line of the picture (the limb's own line) ...
  private axisS = new THREE.Group();
  private axisB = new THREE.Group();   // ... by turning that line onto an axis, scaling across it, and turning it back
  private pivot = new THREE.Group();   // the turn of the body (yaw, pitch)
  private model = new THREE.Group();   // the parts, centred on the pivot
  private entries: Entry[] = [];
  private geometries = new Set<THREE.BufferGeometry>();
  private center = new THREE.Vector3();
  private extent = 1;
  private raf = 0;
  W: number; H: number;
  tx = 0; ty = 0; scale = 300; roll = 0; yaw = 0; pitch = 0;
  acrossWanted = 1;               // what the measurement asked for, before it is limited to a sensible range
  across = { phi: 0, k: 1 };      // the line (angle in the picture, y up) and how much the anatomy is stretched across it (1 = not at all)
  private widthCache = new Map<string, { width: number; center: number } | null>();
  private lastFit: { pts: V3[]; ws: number[]; W: number; qc: Pixel } | null = null;
  /** the limb warp: the anatomy follows the bending line of the person's limb (see limb-warp.ts); null when it is off */
  private warp: WarpSpec | null = null;
  private warpU = {
    uWarpOn: { value: 0 }, uWarpN: { value: 0 },
    uWarpR: { value: Array.from({ length: WARP_MAX_NODES }, () => new THREE.Vector2()) },
    uWarpT: { value: Array.from({ length: WARP_MAX_NODES }, () => new THREE.Vector2()) },
    uWarpK: { value: new Array<number>(WARP_MAX_NODES).fill(1) },
    uWarpO: { value: new Array<number>(WARP_MAX_NODES).fill(0) },
  };
  private samples: Float32Array | null = null;
  private highlight: string | null = null;
  private visibleLayers = new Set<Layer>(["bones", "muscles", "ligaments"]);

  /** `target`: a canvas (the engine makes its own drawing surface) or a `StageCore` shared with other engines (this one is one more body part on it). */
  constructor(target: HTMLCanvasElement | StageCore, W?: number, H?: number) {
    this.ownsCore = !(target instanceof StageCore);
    this.core = target instanceof StageCore ? target : new StageCore(target, W ?? 360, H ?? 450);
    this.W = this.core.W; this.H = this.core.H;
    this.scene.add(this.place); this.place.add(this.axisA); this.axisA.add(this.axisS); this.axisS.add(this.axisB); this.axisB.add(this.pivot); this.pivot.add(this.model);
  }

  /** A lighter picture while a finger is moving the anatomy (less to draw on a slow phone), the full one when it stops. */
  setQuality(low: boolean) { this.core.setQuality(low); }

  setSize(W: number, H: number) {
    this.W = W; this.H = H;
    if (this.ownsCore) this.core.setSize(W, H);
    this.apply();
  }

  /** shows or hides this body part */
  setVisible(v: boolean) { this.place.visible = v; this.requestRender(); }

  /** Loads the parts of one region. `side`: which limb to show (the trunk and the head show both sides). */
  async load(index: ModelIndex, regionId: string, side: Side, base: string, onProgress?: (done: number, total: number) => void) {
    this.clear();
    const region = index.regions[regionId];
    const midline = regionId === "spine-trunk" || regionId === "head-neck";
    const wanted = region.parts.filter((p) => midline || p.s === side || p.s === "mid");
    const loader = new GLTFLoader();
    let done = 0;
    await Promise.all(region.files.map(async (file, fi) => {
      const url = base + file;
      let pending = this.core.gltf.get(url);
      if (!pending) { pending = loader.loadAsync(url); this.core.gltf.set(url, pending); pending.catch(() => this.core.gltf.delete(url)); }
      const gltf = await pending;
      gltf.scene.updateMatrixWorld(true);
      // the loader drops ":" from node names, so the original name is read from userData
      const byName = new Map<string, THREE.Object3D>();
      gltf.scene.traverse((o) => { const n = (o.userData?.name as string | undefined) ?? o.name; if (n) byName.set(n, o); });
      for (const meta of wanted.filter((p) => p.f === fi)) {
        const node = byName.get(meta.n);
        if (!node) continue;
        const sources: THREE.Mesh[] = [];
        node.traverse((o) => { if ((o as THREE.Mesh).isMesh) sources.push(o as THREE.Mesh); });
        for (const src of sources) {
          const mat = new THREE.MeshStandardMaterial({ color: colorFor(meta), roughness: meta.t === "muscle" ? 0.62 : 0.55, metalness: 0, side: THREE.DoubleSide, emissive: 0x000000 });
          this.attachWarp(mat);
          const mesh = new THREE.Mesh(src.geometry, mat);
          mesh.frustumCulled = false;   // the warp moves the vertices off the box the geometry came with
          src.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
          if (!src.geometry.attributes.normal) src.geometry.computeVertexNormals();
          this.core.geometries.add(src.geometry);   // the surface owns it (other body parts may draw the same one)
          this.model.add(mesh);
          const grp = groupOf(meta.k, meta.l);
          this.entries.push({ mesh, meta, layer: layerOf(meta.t), base: mat.color.clone(), gk: grp.k, gl: grp.l });
        }
      }
      onProgress?.(++done, region.files.length);
    }));
    const box = new THREE.Box3();   // the model's own size, before it is placed (the parents' scale must not count)
    for (const e of this.entries) {
      e.mesh.geometry.computeBoundingBox();
      e.mesh.updateMatrix();
      box.union(e.mesh.geometry.boundingBox!.clone().applyMatrix4(e.mesh.matrix));
    }
    box.getCenter(this.center);
    this.extent = Math.max(box.max.y - box.min.y, box.max.x - box.min.x, 0.05);
    this.model.position.copy(this.center).multiplyScalar(-1);
    this.setLayers(this.visibleLayers);
    this.fitToView();
  }

  /** Adds nerves and arteries drawn as thin tubes (see schematic.ts). Call after load(). */
  addSchematic(paths: SchematicPath[]) {
    for (const p of paths) {
      const curve = new THREE.CatmullRomCurve3(p.pts.map((q) => new THREE.Vector3(q[0], q[1], q[2])), false, "centripetal");
      const geo = new THREE.TubeGeometry(curve, 72, p.r, 7, false);
      const meta: PartMeta = { f: -1, n: "", k: p.k, l: p.l, t: p.t, s: "mid" };
      const mat = new THREE.MeshStandardMaterial({ color: colorFor(meta), roughness: 0.45, metalness: 0, emissive: p.t === "nerve" ? 0x3a3000 : 0x300a06 });
      this.attachWarp(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      this.geometries.add(geo);
      this.model.add(mesh);
      this.entries.push({ mesh, meta, layer: "nerves", base: mat.color.clone(), gk: meta.k, gl: meta.l });
    }
    this.setLayers(this.visibleLayers);
  }

  /** the box of a structure as it is drawn, in the engine's own frame (x right, y up) like `Box3.setFromObject` */
  private posedBox(e: Entry): THREE.Box3 {
    const b = new THREE.Box3();
    for (const p of this.posed(e)) b.expandByPoint(new THREE.Vector3(p.x, this.H - p.y, 0));
    return b;
  }

  /** the structure under a tap when the anatomy is warped: the nearest drawn vertex within reach, the nearest to the viewer among those close by */
  private pickPosed(px: Pixel): PartMeta | null {
    let best: { e: Entry; d: number; z: number } | null = null;
    for (const e of this.entries) {
      if (!e.mesh.visible) continue;
      let d = Infinity, z = -Infinity;
      for (const p of this.posed(e)) { const dd = Math.hypot(p.x - px.x, p.y - px.y); if (dd < d) { d = dd; z = p.z; } }
      if (d > 20) continue;
      if (!best || (d < 9 && best.d < 9 ? z > best.z : d < best.d)) best = { e, d, z };
    }
    return best ? { ...best.e.meta, k: best.e.gk, l: best.e.gl } : null;
  }

  private clear() {
    for (const e of this.entries) { this.model.remove(e.mesh); (e.mesh.material as THREE.Material).dispose(); }
    for (const g of this.geometries) g.dispose();
    this.entries = []; this.geometries.clear(); this.highlight = null; this.samples = null; this.widthCache.clear(); this.across = { phi: 0, k: 1 }; this.setWarpOff();
  }

  /** Puts the whole region in the middle of the picture at a sensible size. */
  fitToView() {
    this.scale = (Math.min(this.W, this.H) * 0.82) / this.extent;
    this.tx = this.W / 2; this.ty = this.H / 2; this.roll = 0; this.across = { phi: 0, k: 1 }; this.setWarpOff();
    this.apply();
  }

  setView(yawDeg: number, pitchDeg = 0) {
    this.yaw = (yawDeg * Math.PI) / 180; this.pitch = (pitchDeg * Math.PI) / 180;
    this.apply();
  }

  setPlacement(p: Partial<{ tx: number; ty: number; scale: number; roll: number }>) {
    if (p.tx !== undefined) this.tx = p.tx;
    if (p.ty !== undefined) this.ty = p.ty;
    if (p.scale !== undefined) this.scale = Math.max(8, Math.min(20000, p.scale));
    if (p.roll !== undefined) this.roll = p.roll;
    this.apply();
  }

  private apply() {
    this.place.position.set(this.tx, this.H - this.ty, 0);   // y up inside, y down outside
    this.place.scale.setScalar(this.scale);
    this.place.rotation.set(0, 0, -this.roll);               // a clockwise roll on the screen
    const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    const qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), this.pitch);
    this.pivot.quaternion.copy(qx.multiply(qy));
    if (this.warp) this.refreshWarpMatrices();
    this.axisA.rotation.set(0, 0, this.across.phi); this.axisS.scale.set(1, this.across.k, 1); this.axisB.rotation.set(0, 0, -this.across.phi);
    this.requestRender();
  }

  setLayers(layers: Set<Layer>) {
    this.visibleLayers = new Set(layers);
    for (const e of this.entries) e.mesh.visible = layers.has(e.layer) && !e.clip;
    this.requestRender();
  }

  setHighlight(key: string | null) {
    this.highlight = key;
    for (const e of this.entries) {
      const m = e.mesh.material as THREE.MeshStandardMaterial;
      if (!key) { m.emissive.setHex(0); m.color.copy(e.base); continue; }
      if (e.gk === key) { m.emissive.setHex(0x6b5a00); m.color.copy(e.base).lerp(new THREE.Color(0xffe27a), 0.45); }
      else { m.emissive.setHex(0); m.color.copy(e.base).multiplyScalar(0.55); }
    }
    this.requestRender();
  }

  requestRender() { this.core.requestRender(); }
  renderNow() { this.core.renderNow(); }

  /** Where a point of the model is in the photo (pixels). */
  modelToPixel(p: V3): Pixel {
    const v = new THREE.Vector3(p[0], p[1], p[2]).sub(this.center).applyQuaternion(this.pivot.quaternion);
    if (this.across.k !== 1) {   // stretched across the limb's line
      const ca = Math.cos(this.across.phi), sa = Math.sin(this.across.phi);
      const ax = v.x * ca + v.y * sa, ay = (-v.x * sa + v.y * ca) * this.across.k;
      v.x = ax * ca - ay * sa; v.y = ax * sa + ay * ca;
    }
    const c = Math.cos(-this.roll), s = Math.sin(-this.roll);
    const x = (v.x * c - v.y * s) * this.scale + this.tx;
    const y = (v.x * s + v.y * c) * this.scale + (this.H - this.ty);
    return { x, y: this.H - y };
  }

  /** Lines two points of the model up with two points the person marked on the photo: moves, scales and rolls the anatomy (it keeps the turn already chosen). */
  fitTwoPoints(a: V3, b: V3, qa: Pixel, qb: Pixel) {
    this.setWarpOff(); this.across = { phi: 0, k: 1 }; this.roll = 0; this.scale = 1; this.tx = 0; this.ty = this.H; this.apply();   // a neutral place, so modelToPixel gives plain rotated coordinates
    const ma = this.modelToPixel(a), mb = this.modelToPixel(b);
    const dm = { x: mb.x - ma.x, y: mb.y - ma.y }, dq = { x: qb.x - qa.x, y: qb.y - qa.y };
    const lm = Math.hypot(dm.x, dm.y), lq = Math.hypot(dq.x, dq.y);
    if (lm < 1e-6 || lq < 1) { this.fitToView(); return false; }
    this.scale = lq / (lm / 1);          // modelToPixel at scale 1 already is in "pixels per metre = 1"
    // angle on the screen (y down): the roll that turns dm onto dq
    const ang = (v: Pixel) => Math.atan2(v.y, v.x);
    this.roll = ang(dq) - ang(dm);
    this.apply();
    const cur = this.modelToPixel(a);
    this.tx += qa.x - cur.x; this.ty += qa.y - cur.y;
    this.apply();
    return true;
  }

  /**
   * Lines several points of the model up with the same points found in the photo (moves, scales and rolls the anatomy; it keeps the turn already chosen): the best fit in the
   * least-squares sense, each pair weighted. With more than two pairs a rigid part (the palm, the trunk, the foot) is matched as a whole and one badly placed point is
   * averaged out, instead of everything hanging on one line.
   */
  fitPoints(pairs: { m: V3; q: Pixel; w?: number }[]) {
    if (pairs.length < 2) return false;
    this.setWarpOff(); this.across = { phi: 0, k: 1 }; this.roll = 0; this.scale = 1; this.tx = 0; this.ty = this.H; this.apply();
    const ms = pairs.map((p) => this.modelToPixel(p.m)), ws = pairs.map((p) => p.w ?? 1);
    const W = ws.reduce((a, b) => a + b, 0);
    const mc = { x: ms.reduce((a, p, i) => a + p.x * ws[i], 0) / W, y: ms.reduce((a, p, i) => a + p.y * ws[i], 0) / W };
    const qc = { x: pairs.reduce((a, p, i) => a + p.q.x * ws[i], 0) / W, y: pairs.reduce((a, p, i) => a + p.q.y * ws[i], 0) / W };
    let a = 0, b = 0, d = 0;
    pairs.forEach((p, i) => {
      const mx = ms[i].x - mc.x, my = ms[i].y - mc.y, qx = p.q.x - qc.x, qy = p.q.y - qc.y;
      a += ws[i] * (mx * qx + my * qy); b += ws[i] * (mx * qy - my * qx); d += ws[i] * (mx * mx + my * my);
    });
    if (d < 1e-9 || Math.hypot(a, b) < 1e-6) { this.fitToView(); return false; }
    this.scale = Math.hypot(a, b) / d;
    this.roll = Math.atan2(b, a);
    this.apply();
    const cur = this.pointOfCentre(pairs, ws, W);
    this.tx += qc.x - cur.x; this.ty += qc.y - cur.y;
    this.apply();
    this.lastFit = { pts: pairs.map((p) => p.m), ws, W, qc };
    return true;
  }
  private pointOfCentre(pairs: { m: V3 }[], ws: number[], W: number): Pixel {
    const ps = pairs.map((p) => this.modelToPixel(p.m));
    return { x: ps.reduce((a, p, i) => a + p.x * ws[i], 0) / W, y: ps.reduce((a, p, i) => a + p.y * ws[i], 0) / W };
  }

  /** A model point in the picture's own frame before any placement: turned by the body's turn only (y up, metres). */
  private proj(p: V3): [number, number] {
    const v = new THREE.Vector3(p[0], p[1], p[2]).sub(this.center).applyQuaternion(this.pivot.quaternion);
    return [v.x, v.y];
  }

  /** Model vertices of the bones and muscles (a thinned-out sample, in model space): the envelope of the anatomy, whatever layers are shown. */
  private envelope(): Float32Array {
    if (this.samples) return this.samples;
    const wanted = this.entries.filter((e) => e.layer === "bones" || e.layer === "muscles");
    let total = 0;
    for (const e of wanted) total += e.mesh.geometry.attributes.position.count;
    const step = Math.max(1, Math.ceil(total / 30000));
    const out: number[] = [];
    const v = new THREE.Vector3();
    for (const e of wanted) {
      e.mesh.updateMatrix();
      const pos = e.mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i).applyMatrix4(e.mesh.matrix); out.push(v.x, v.y, v.z); }
    }
    return (this.samples = new Float32Array(out));
  }

  /** How wide the anatomy is across the line a-b, between the fractions f0 and f1 of the way from a to b, in the picture's frame (metres at scale 1); null when the model is not there. */
  private envelopeWidth(a: V3, b: V3, f0: number, f1: number): number | null {
    return this.envelopeOf(a, b, f0, f1)?.width ?? null;
  }

  /** the width of the anatomy across the line a-b there, and where the middle of it lies to the side of the line (along the line's normal, as the warp measures it) */
  private envelopeOf(a: V3, b: V3, f0: number, f1: number): { width: number; center: number } | null {
    const key = `${this.yaw.toFixed(3)}|${this.pitch.toFixed(3)}|${a.join()}|${b.join()}|${f0}|${f1}|${this.entries.length}`;
    if (this.widthCache.has(key)) return this.widthCache.get(key)!;
    const [ax, ay] = this.proj(a), [bx, by] = this.proj(b);
    const L = Math.hypot(bx - ax, by - ay);
    let out: { width: number; center: number } | null = null;
    if (L > 1e-4) {
      const ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy, ny = ux;
      const R = new THREE.Matrix4().makeRotationFromQuaternion(this.pivot.quaternion);
      const e = R.elements;
      const s = this.envelope();
      const cs: number[] = [];
      for (let i = 0; i < s.length; i += 3) {
        const px = s[i] - this.center.x, py = s[i + 1] - this.center.y, pz = s[i + 2] - this.center.z;
        const x = e[0] * px + e[4] * py + e[8] * pz - ax, y = e[1] * px + e[5] * py + e[9] * pz - ay;
        const t = (x * ux + y * uy) / L;
        if (t >= f0 && t <= f1) cs.push(x * nx + y * ny);
      }
      if (cs.length >= 60) { cs.sort((p, q) => p - q); const lo = cs[Math.floor(cs.length * 0.015)], hi = cs[Math.floor(cs.length * 0.985)]; out = { width: hi - lo, center: (hi + lo) / 2 }; }
    }
    this.widthCache.set(key, out);
    return out;
  }

  /**
   * Fits the anatomy to the width of the person's body part (after the points have been lined up). The along-the-limb size comes from the points; this sets the size ACROSS the
   * limb's line, so a thin forearm gets thin muscles and a heavy one gets full ones:
   *  - `joints`: pairs of model points whose distance across the line is known in the picture (the knuckles of a hand, the two shoulders, the two hips): the ratio of the two is the width;
   *  - `envelope`: the person's silhouette width at the middle of the part, in pixels, against the width of the anatomy's own outline there (a little less than the silhouette, which includes skin and fat).
   * Returns the stretch used (1 when the width could not be measured in this view, e.g. a trunk seen side-on).
   */
  fitAcross(axis: [V3, V3], spec: { joints?: { a: V3; b: V3; img: number }[]; envelope?: number }): number {
    const [ax, ay] = this.proj(axis[0]), [bx, by] = this.proj(axis[1]);
    const L = Math.hypot(bx - ax, by - ay);
    if (L < 1e-4) return 1;
    const phi = Math.atan2(by - ay, bx - ax);
    const nx = -(by - ay) / L, ny = (bx - ax) / L;
    const ks: number[] = [];
    for (const j of spec.joints ?? []) {
      const [pax, pay] = this.proj(j.a), [pbx, pby] = this.proj(j.b);
      const w = Math.abs((pbx - pax) * nx + (pby - pay) * ny);
      if (w > 0.02 && j.img > 4) ks.push(1 + 0.6 * (j.img / w / this.scale - 1));   // landmarks are noisy: a measurement moves the width only part of the way       // the joints must be clearly apart across the line in this view
    }
    if (spec.envelope && spec.envelope > 4) {
      const w = this.envelopeWidth(axis[0], axis[1], 0.3, 0.7);
      if (w && w > 0.02) ks.push((spec.envelope * 0.92) / (w * this.scale));
    }
    if (!ks.length) return 1;
    this.acrossWanted = ks.reduce((p, q) => p + q, 0) / ks.length;
    const k = Math.max(0.7, Math.min(1.35, this.acrossWanted));
    this.across = { phi, k };
    this.apply();
    if (this.lastFit) {   // the stretch is about the middle of the matched points, so they stay where they were put
      const cur = this.pointOfCentre(this.lastFit.pts.map((m) => ({ m })), this.lastFit.ws, this.lastFit.W);
      this.tx += this.lastFit.qc.x - cur.x; this.ty += this.lastFit.qc.y - cur.y;
      this.apply();
    }
    return k;
  }

  /* ---- the limb warp: the anatomy follows the bending line of the person's limb ---- */

  private attachWarp(mat: THREE.MeshStandardMaterial) {
    const own = { uToPivot: { value: new THREE.Matrix4() }, uFromPivot: { value: new THREE.Matrix4() } };
    mat.userData.warp = own;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.warpU, own);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\n" + WARP_GLSL_DECL)
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + WARP_GLSL_BODY);
    };
    mat.customProgramCacheKey = () => "pna-limb-warp";
  }

  private setWarpOff() {
    const had = !!this.warp;
    this.warp = null;
    this.warpU.uWarpOn.value = 0;
    if (had) this.clipBeyond(null);
  }

  /** the matrices that take a vertex of a mesh to the body-turned frame the warp works in (and back) */
  private refreshWarpMatrices() {
    this.pivot.updateMatrix(); this.model.updateMatrix();
    const base = new THREE.Matrix4().multiplyMatrices(this.pivot.matrix, this.model.matrix);
    const to = new THREE.Matrix4();
    for (const e of this.entries) {
      e.mesh.updateMatrix();
      to.multiplyMatrices(base, e.mesh.matrix);
      const w = (e.mesh.material as THREE.Material).userData.warp as { uToPivot: { value: THREE.Matrix4 }; uFromPivot: { value: THREE.Matrix4 } };
      w.uToPivot.value.copy(to); w.uFromPivot.value.copy(to).invert();
    }
  }

  /** a picture point in the same frame as `proj` (the placement undone): metres, y up */
  private pixelToLocal(p: Pixel): V2 {
    const X = (p.x - this.tx) / this.scale, Y = (this.ty - p.y) / this.scale;
    const c = Math.cos(-this.roll), s = Math.sin(-this.roll);
    return [X * c + Y * s, -X * s + Y * c];
  }
  private localToPixel(x: number, y: number): Pixel {
    const c = Math.cos(-this.roll), s = Math.sin(-this.roll);
    return { x: (x * c - y * s) * this.scale + this.tx, y: this.ty - (x * s + y * c) * this.scale };
  }

  /**
   * Makes the anatomy follow the person's limb: `rest` are model points (their joints, in order along the limb), `target` where those joints are in the picture, `widths` the
   * person's silhouette width (px) at each joint. Call after the points have been lined up (`fitPoints`). Returns how wide the anatomy was made against the standard model
   * at each joint (1 = the standard width), or null when the line is too short to follow.
   */
  setLimbWarp(spec: { rest: V3[]; target: Pixel[]; widths?: (number | undefined)[]; centers?: (Pixel | undefined)[]; clipStart?: boolean; clipEnd?: boolean } | null): number[] | null {
    this.setWarpOff();
    if (!spec || spec.rest.length < 2 || spec.rest.length !== spec.target.length) { this.apply(); return null; }
    const keep: number[] = [];
    let lastR: V2 | null = null, lastT: V2 | null = null;
    const R: V2[] = [], T: V2[] = [];
    spec.rest.forEach((m, i) => {
      const r = this.proj(m), t = this.pixelToLocal(spec.target[i]);
      // a joint that lies on top of the one before it (a foot seen from the front, two joints in one place) cannot give a direction: left out
      if (lastR && lastT && (Math.hypot(r[0] - lastR[0], r[1] - lastR[1]) < 0.03 || Math.hypot(t[0] - lastT[0], t[1] - lastT[1]) < 0.02)) return;
      R.push(r); T.push(t); keep.push(i); lastR = r; lastT = t;
    });
    if (R.length < 2 || R.length > WARP_MAX_NODES) { this.apply(); return null; }
    // the width at each joint: the person's silhouette (a little less, for the skin and fat) against the width of the anatomy's own outline around that segment; and the
    // sideways shift that puts the middle of the anatomy on the middle of the person's silhouette there
    const segK: (number | undefined)[] = [], segO: (number | undefined)[] = [];
    for (let i = 0; i + 1 < keep.length; i++) {
      const w = spec.widths?.[keep[i]], w2 = spec.widths?.[keep[i + 1]];
      const px = w !== undefined && w2 !== undefined ? (w + w2) / 2 : w ?? w2;
      const env = this.envelopeOf(spec.rest[keep[i]], spec.rest[keep[i + 1]], 0.25, 0.75);
      const k = px !== undefined && env && env.width > 0.02 ? Math.max(0.65, Math.min(1.45, (px * 0.92) / (env.width * this.scale))) : undefined;
      segK.push(k);
      const c1 = spec.centers?.[keep[i]], c2 = spec.centers?.[keep[i + 1]];
      const cp = c1 && c2 ? { x: (c1.x + c2.x) / 2, y: (c1.y + c2.y) / 2 } : c1 ?? c2;
      if (env && cp) {
        const C = this.pixelToLocal(cp), A = T[i], B = T[i + 1];
        const Dx = B[0] - A[0], Dy = B[1] - A[1], L = Math.hypot(Dx, Dy) || 1e-9;
        const mid: V2 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
        const want = (C[0] - mid[0]) * (-Dy / L) + (C[1] - mid[1]) * (Dx / L);   // how far to the side of the person's line the middle of their limb lies
        segO.push(Math.max(-0.08, Math.min(0.08, want - env.center * (k ?? 1))));
      } else segO.push(undefined);
    }
    const node = (arr: (number | undefined)[], i: number, dflt: number) => { const a = i > 0 ? arr[i - 1] : undefined, b = i < arr.length ? arr[i] : undefined; return a !== undefined && b !== undefined ? (a + b) / 2 : a ?? b ?? dflt; };
    const K = R.map((_, i) => node(segK, i, 1));
    const O = R.map((_, i) => node(segO, i, 0));
    this.warp = { rest: R, target: T, k: K, o: O };
    this.across = { phi: 0, k: 1 };
    const u = this.warpU;
    u.uWarpOn.value = 1; u.uWarpN.value = R.length;
    for (let i = 0; i < WARP_MAX_NODES; i++) {
      const j = Math.min(i, R.length - 1);
      u.uWarpR.value[i].set(R[j][0], R[j][1]); u.uWarpT.value[i].set(T[j][0], T[j][1]); u.uWarpK.value[i] = K[j]; u.uWarpO.value[i] = O[j];
    }
    // structures that lie beyond the ends of the line (the upper arm when only the forearm is in the picture) are left out: they would be drawn on the wrong part of the limb
    this.clipBeyond(spec.clipStart || spec.clipEnd ? R : null, !!spec.clipStart, !!spec.clipEnd);
    this.apply();
    return K;
  }

  /** hides the structures whose middle lies beyond the first (`start`) or last (`end`) joint of the model's line (null: shows everything) */
  private clipBeyond(R: V2[] | null, start = true, end = true) {
    let total = 0;
    const cum: number[] = [0];
    if (R) for (let i = 0; i + 1 < R.length; i++) { total += Math.hypot(R[i + 1][0] - R[i][0], R[i + 1][1] - R[i][1]); cum.push(total); }
    const v = new THREE.Vector3(), m = new THREE.Matrix4();
    this.pivot.updateMatrix(); this.model.updateMatrix();
    for (const e of this.entries) {
      e.clip = false;
      if (!R || total < 1e-6) continue;
      e.mesh.updateMatrix(); e.mesh.geometry.computeBoundingBox();
      m.multiplyMatrices(new THREE.Matrix4().multiplyMatrices(this.pivot.matrix, this.model.matrix), e.mesh.matrix);
      e.mesh.geometry.boundingBox!.getCenter(v).applyMatrix4(m);
      // its place along the line: the nearest segment, and how far along it
      let best = Infinity, at = 0;
      for (let i = 0; i + 1 < R.length; i++) {
        const dx = R[i + 1][0] - R[i][0], dy = R[i + 1][1] - R[i][1], l2 = dx * dx + dy * dy;
        const t = ((v.x - R[i][0]) * dx + (v.y - R[i][1]) * dy) / l2;
        const tc = Math.max(0, Math.min(1, t));
        const d = Math.hypot(v.x - (R[i][0] + dx * tc), v.y - (R[i][1] + dy * tc));
        if (d < best) { best = d; at = (cum[i] + t * Math.sqrt(l2)) / total; }
      }
      e.clip = (start && at < -0.05) || (end && at > 1.05);
    }
    this.setLayers(this.visibleLayers);
  }

  get limbWarp(): boolean { return !!this.warp; }

  /** a point of the standard model's flat frame, where the warp or the stretch across a part puts it (still in the flat frame) */
  private deformLocal(x: number, y: number): V2 {
    if (this.warp) return warpPoint([x, y], this.warp);
    if (this.across.k !== 1) {
      const ca = Math.cos(this.across.phi), sa = Math.sin(this.across.phi);
      const ax = x * ca + y * sa, ay = (-x * sa + y * ca) * this.across.k;
      return [ax * ca - ay * sa, ax * sa + ay * ca];
    }
    return [x, y];
  }

  /** where a point of the standard model (one of its named points) is drawn in the picture now: with the bend and width of the limb, unlike `modelToPixel` */
  pointToPixel(p: V3): Pixel {
    const [x, y] = this.proj(p);
    const q = this.deformLocal(x, y);
    return this.localToPixel(q[0], q[1]);
  }

  /**
   * The structures near a spot of the picture, as drawn now: for each named structure whether its drawing covers the spot (distance 0, with its depth so the one nearest the viewer
   * comes first) or how far its nearest edge is from it, up to `radius` px. Every triangle of every structure is tested, so a big muscle is found wherever it lies under the spot.
   */
  structuresNear(px: Pixel, radius: number): Near[] {
    const best = new Map<string, Near>();
    this.pivot.updateMatrix(); this.model.updateMatrix();
    const base = new THREE.Matrix4().multiplyMatrices(this.pivot.matrix, this.model.matrix);
    const m = new THREE.Matrix4(), v = new THREE.Vector3();
    for (const e of this.entries) {
      if (!e.mesh.visible) continue;
      e.mesh.updateMatrix(); m.multiplyMatrices(base, e.mesh.matrix);
      const pos = e.mesh.geometry.attributes.position, index = e.mesh.geometry.index;
      const n = pos.count, xs = new Float32Array(n), ys = new Float32Array(n), zs = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m);
        const q = this.deformLocal(v.x, v.y), p = this.localToPixel(q[0], q[1]);
        xs[i] = p.x; ys[i] = p.y; zs[i] = v.z;
      }
      const tris = index ? index.count / 3 : Math.floor(n / 3);
      let d = Infinity, z = -Infinity;
      for (let t = 0; t < tris; t++) {
        const ia = index ? index.getX(t * 3) : t * 3, ib = index ? index.getX(t * 3 + 1) : t * 3 + 1, ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;
        const minx = Math.min(xs[ia], xs[ib], xs[ic]), maxx = Math.max(xs[ia], xs[ib], xs[ic]);
        if (px.x < minx - radius || px.x > maxx + radius) continue;
        const miny = Math.min(ys[ia], ys[ib], ys[ic]), maxy = Math.max(ys[ia], ys[ib], ys[ic]);
        if (px.y < miny - radius || px.y > maxy + radius) continue;
        const A = { x: xs[ia], y: ys[ia] }, B = { x: xs[ib], y: ys[ib] }, C = { x: xs[ic], y: ys[ic] };
        const dist = triDist(px, A, B, C);
        if (dist > radius) continue;
        if (dist < d) d = dist;
        if (dist === 0) z = Math.max(z, triDepth(px, A, B, C, zs[ia], zs[ib], zs[ic]));
      }
      if (d === Infinity) continue;
      const cur = best.get(e.gk);
      const item: Near = { k: e.gk, l: e.gl, t: e.meta.t, d, z };
      if (!cur || d < cur.d || (d === 0 && cur.d === 0 && z > cur.z)) best.set(e.gk, item);
    }
    return [...best.values()];
  }

  /** the picture's pixels in one metre of the standard model (the placement's scale): the size a length in cm has on the picture */
  get pixelsPerMetre(): number { return this.scale; }

  /** a few vertices of each structure, as they are drawn now: pixel x, y (down) and the depth (larger is nearer the viewer) */
  private posed(e: Entry): { x: number; y: number; z: number }[] {
    const pos = e.mesh.geometry.attributes.position;
    const step = Math.max(1, Math.ceil(pos.count / 90));
    this.pivot.updateMatrix(); this.model.updateMatrix(); e.mesh.updateMatrix();
    const m = new THREE.Matrix4().multiplyMatrices(new THREE.Matrix4().multiplyMatrices(this.pivot.matrix, this.model.matrix), e.mesh.matrix);
    const v = new THREE.Vector3(), out: { x: number; y: number; z: number }[] = [];
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m);
      const q = this.deformLocal(v.x, v.y);
      const p = this.localToPixel(q[0], q[1]);
      out.push({ x: p.x, y: p.y, z: v.z });
    }
    return out;
  }

  /** The biggest structures of the layers that are shown, with where to point a label at, in photo pixels. */
  labelSpots(layer: Layer, max = 9): LabelSpot[] {
    this.scene.updateMatrixWorld(true);
    const byKey = new Map<string, { l: string; t: string; box: THREE.Box3; best: number; cx: number; cy: number }>();
    for (const e of this.entries) {
      if (e.layer !== layer || !e.mesh.visible) continue;
      const box = this.warp ? this.posedBox(e) : new THREE.Box3().setFromObject(e.mesh);
      const area = (box.max.x - box.min.x) * (box.max.y - box.min.y);
      const cur = byKey.get(e.gk);
      if (!cur) byKey.set(e.gk, { l: e.gl, t: e.meta.t, box, best: area, cx: (box.min.x + box.max.x) / 2, cy: (box.min.y + box.max.y) / 2 });
      else { cur.box.union(box); if (area > cur.best) { cur.best = area; cur.cx = (box.min.x + box.max.x) / 2; cur.cy = (box.min.y + box.max.y) / 2; } }
    }
    const out: LabelSpot[] = [];
    for (const [k, v] of byKey) {
      const w = v.box.max.x - v.box.min.x, h = v.box.max.y - v.box.min.y;
      if (w < 6 || h < 6) continue;
      out.push({ k, l: v.l, t: v.t, cx: v.cx, cy: this.H - v.cy, w, h, area: w * h });
    }
    return out.filter((o) => o.cx > 0 && o.cx < this.W && o.cy > 0 && o.cy < this.H).sort((a, b) => b.area - a.area).slice(0, max);
  }

  /** The structure under a point of the photo (the nearest one on top), or null. */
  pick(px: Pixel): PartMeta | null {
    if (this.warp) return this.pickPosed(px);
    this.scene.updateMatrixWorld(true);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((px.x / this.W) * 2 - 1, -((px.y / this.H) * 2 - 1)), this.camera);
    const hit = ray.intersectObjects(this.entries.filter((e) => e.mesh.visible).map((e) => e.mesh), false)[0];
    const e = hit ? this.entries.find((x) => x.mesh === hit.object) : undefined;
    return e ? { ...e.meta, k: e.gk, l: e.gl } : null;
  }

  has(layer: Layer) { return this.entries.some((e) => e.layer === layer); }
  count() { return this.entries.length; }

  dispose() {
    this.clear();
    this.scene.remove(this.place);
    if (this.ownsCore) this.core.dispose();
  }
}
