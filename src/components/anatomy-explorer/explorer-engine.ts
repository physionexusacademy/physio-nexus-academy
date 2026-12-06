import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { ModelIndex, PartMeta, Side, V3 } from "../anatomy-lens/engine";
import { groupOf } from "../../lib/anatomy-lens/groups";
import { areaOf, anchorsOf, AREA_FOCUS, type AreaId, type BodyPoints } from "../../lib/anatomy-explorer/areas";

/**
 * The 3D Body Explorer's scene: every structure of the Anatomy Lens model in ONE body (the models share one coordinate frame, in metres, y up, the face towards +z), drawn
 * once, turnable with the finger or the mouse. A structure can be tapped, shown alone (the rest fade), hidden to look beneath it, or hidden by layer. Browser only.
 */
export type Layer = "bone" | "muscle" | "tendon" | "ligament" | "disc" | "nerve" | "vessel";
export const LAYERS: Layer[] = ["bone", "muscle", "tendon", "ligament", "disc", "nerve", "vessel"];
export type FocusMode = "isolate" | "highlight";

export type Item = {
  id: string; slug: string; label: string; type: string; layer: Layer; side: "left" | "right" | "mid";
  /** the name used to find all pieces of a group together (small bones of the hand and foot) */
  gk: string; gl: string;
  area: AreaId; approx: boolean;
  meshes: THREE.Mesh[]; base: THREE.Color; box: THREE.Box3; hidden: boolean;
};

/** phones with little memory or few cores get a lighter canvas (no edge smoothing, lower resolution) */
const LOW_END = typeof navigator !== "undefined" && ((navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8) <= 4 || (typeof navigator !== "undefined" && (navigator.hardwareConcurrency ?? 8) <= 4);
const BASE_REGIONS = ["spine-trunk", "head-neck", "shoulder", "hip-pelvis", "knee", "ankle-foot", "elbow-forearm", "wrist-hand"];
const COLOR: Record<string, number> = { bone: 0xe8dcc2, ligament: 0xf4eed2, tendon: 0xf6f0d6, joint: 0x7fc4d8, nerve: 0xf2d33c, vessel: 0xd8342c };
const hash = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
export const layerOfType = (t: string): Layer => (t === "joint" ? "disc" : (t as Layer));
function colorFor(slug: string, type: string): THREE.Color {
  if (type === "muscle") { const c = new THREE.Color(0xb23f3a); c.offsetHSL(((hash(slug) % 100) - 50) / 2200, 0, ((hash(slug + "x") % 100) - 50) / 900); return c; }
  return new THREE.Color(COLOR[type] ?? 0xdddddd);
}
/** the small bones of the hands and feet are named together, so one tap does not have to find a fingertip bone among fifty */
const GROUPED = new Set(["g-metacarpals", "g-finger-bones", "g-metatarsals", "g-toe-bones", "g-cuneiforms"]);
const groupFor = (slug: string, label: string) => { const g = groupOf(slug, label); return GROUPED.has(g.k) ? g : { k: slug, l: label }; };

export class ExplorerEngine {
  readonly items: Item[] = [];
  readonly body: BodyPoints;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.05, 20);
  private controls: OrbitControls;
  private root = new THREE.Group();
  private dirty = true;
  private raf = 0;
  private disposed = false;
  private ro: ResizeObserver;
  private visibleLayers = new Set<Layer>(LAYERS);
  private selected: Item[] = [];
  private hover: Item | null = null;
  private mode: FocusMode = "isolate";
  private anim: { t0: number; ms: number; fromT: THREE.Vector3; toT: THREE.Vector3; fromP: THREE.Vector3; toP: THREE.Vector3 } | null = null;
  private ray = new THREE.Raycaster();
  private geometries = new Set<THREE.BufferGeometry>();
  private anchors;
  readonly center: V3;

  constructor(private canvas: HTMLCanvasElement, private index: ModelIndex) {
    this.body = index.points as BodyPoints;
    this.anchors = anchorsOf(this.body);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOW_END, alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LOW_END ? 1.25 : 2));
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    canvas.addEventListener("webglcontextrestored", () => this.requestRender());
    this.renderer.setClearColor(0x000000, 0);
    this.scene.add(this.root);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a97a3, 1.05));
    const key = new THREE.DirectionalLight(0xffffff, 1.35); key.position.set(1.2, 2.4, 3); this.camera.add(key); this.scene.add(this.camera);
    const rim = new THREE.DirectionalLight(0xbfd9ff, 0.55); rim.position.set(-2, 1, -2); this.scene.add(rim);
    this.center = [0, 0.8, 0.07];
    this.camera.position.set(0, 0.95, 3.25);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(...this.center);
    this.controls.enableDamping = true; this.controls.dampingFactor = 0.12;
    this.controls.minDistance = 0.18; this.controls.maxDistance = 6;
    this.controls.screenSpacePanning = true;
    this.controls.addEventListener("change", () => { this.dirty = true; });
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas.parentElement ?? canvas);
    this.resize();
    const tick = () => {
      if (this.disposed) return;
      this.raf = requestAnimationFrame(tick);
      if (this.anim) this.stepAnim();
      const moved = this.controls.update();
      if (this.dirty || moved) { this.dirty = false; this.renderer.render(this.scene, this.camera); }
    };
    tick();
  }

  private resize() {
    const el = this.canvas.parentElement ?? this.canvas;
    const w = Math.max(el.clientWidth, 160), h = Math.max(el.clientHeight, 160);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.dirty = true;
  }
  requestRender() { this.dirty = true; }

  /* ───── loading ───── */

  /** the unique structures of the eight base regions, and the file each one is in */
  private plan() {
    const seen = new Set<string>();
    const byFile = new Map<string, { meta: PartMeta }[]>();
    for (const rid of BASE_REGIONS) {
      const region = this.index.regions[rid];
      for (const meta of region.parts) {
        const fj = meta.n.split(":").pop()!;
        if (seen.has(fj)) continue;
        seen.add(fj);
        const file = region.files[meta.f];
        const list = byFile.get(file) ?? [];
        list.push({ meta });
        byFile.set(file, list);
      }
    }
    return byFile;
  }

  /** loads every file, base files first (bones and the main muscles), and adds each structure as soon as its file has arrived */
  failed: string[] = [];
  /** why each file failed (shown on the screen so a problem on one phone can be diagnosed) */
  errors: Record<string, string> = {};

  async load(base: string, opts: { onProgress?: (done: number, total: number) => void; onAdded?: () => void; skipSupplements?: boolean; only?: string[] } = {}) {
    const byFile = this.plan();
    const files = [...byFile.keys()].filter((f) => !(opts.skipSupplements && f.startsWith("supplement-")) && (!opts.only || opts.only.includes(f)));
    this.failed = []; this.errors = {};
    files.sort((a, b) => Number(a.startsWith("supplement-")) - Number(b.startsWith("supplement-")) || (byFile.get(b)!.length - byFile.get(a)!.length));
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    let done = 0;
    const queue = [...files];
    const worker = async () => {
      for (let file = queue.shift(); file && !this.disposed; file = queue.shift()) {
        try {
          // a phone on a weak connection can drop a big file: try each one up to three times before giving up on it
          let gltf: Awaited<ReturnType<typeof loader.loadAsync>> | null = null;
          for (let attempt = 0; attempt < 3 && !gltf && !this.disposed; attempt++) {
            try { gltf = await loader.loadAsync(base + file); }
            catch (e) { this.errors[file] = String((e as Error)?.message ?? e).slice(0, 80); await new Promise((r) => setTimeout(r, 800 * (attempt + 1))); }
          }
          if (this.disposed) return;
          if (!gltf) { this.failed.push(file); opts.onProgress?.(++done, files.length); continue; }
          gltf.scene.updateMatrixWorld(true);
          const byName = new Map<string, THREE.Object3D>();
          gltf.scene.traverse((o) => { const n = (o.userData?.name as string | undefined) ?? o.name; if (n) byName.set(n, o); });
          for (const { meta } of byFile.get(file)!) this.addStructure(meta, byName.get(meta.n));
          this.applyState();
          opts.onAdded?.();
        } catch { this.failed.push(file); }
        opts.onProgress?.(++done, files.length);
      }
    };
    await Promise.all([worker()]);
  }

  private addStructure(meta: PartMeta, node: THREE.Object3D | undefined) {
    if (!node) return;
    const slug = meta.k;
    const meshes: THREE.Mesh[] = [];
    const box = new THREE.Box3();
    const base = colorFor(slug, meta.t);
    const grp = groupFor(slug, meta.l);
    const sources: THREE.Mesh[] = [];
    node.traverse((o) => { if ((o as THREE.Mesh).isMesh) sources.push(o as THREE.Mesh); });
    for (const src of sources) {
      const mat = new THREE.MeshStandardMaterial({ color: base.clone(), roughness: meta.t === "muscle" ? 0.62 : 0.55, metalness: 0, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(src.geometry, mat);
      src.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
      if (!src.geometry.attributes.normal) src.geometry.computeVertexNormals();
      src.geometry.computeBoundingBox();
      mesh.updateMatrix();
      box.union(src.geometry.boundingBox!.clone().applyMatrix4(mesh.matrix));
      this.geometries.add(src.geometry);
      this.root.add(mesh);
      meshes.push(mesh);
    }
    if (!meshes.length) return;
    const c = box.getCenter(new THREE.Vector3());
    const item: Item = { id: meta.n.split(":").pop()! + meta.s, slug, label: meta.l, type: meta.t, layer: layerOfType(meta.t), side: meta.s, gk: grp.k, gl: grp.l, area: areaOf([c.x, c.y, c.z], this.body, this.anchors), approx: false, meshes, base, box, hidden: false };
    for (const m of meshes) m.userData.item = item;
    this.items.push(item);
  }

  /** nerves and arteries as thin tubes along their usual course (approximate; named so on the screen) */
  async addSchematic() {
    const { schematicFor } = await import("../anatomy-lens/schematic");
    const { left, right, mid } = this.body;
    const done = new Set<string>();
    for (const side of ["left", "right"] as Side[]) {
      for (const model of ["shoulder", "hip-pelvis"]) {
        for (const p of schematicFor(model, side, left, right, mid)) {
          const key = p.k + (p.k === "brachial-plexus" ? side : side);
          if (done.has(key)) continue; done.add(key);
          const curve = new THREE.CatmullRomCurve3(p.pts.map((q) => new THREE.Vector3(q[0], q[1], q[2])), false, "centripetal");
          const geo = new THREE.TubeGeometry(curve, 72, p.r * 1.25, 7, false);
          const base = colorFor(p.k, p.t);
          const mat = new THREE.MeshStandardMaterial({ color: base.clone(), roughness: 0.45, metalness: 0, emissive: p.t === "nerve" ? 0x3a3000 : 0x300a06 });
          const mesh = new THREE.Mesh(geo, mat);
          mesh.frustumCulled = false;
          geo.computeBoundingBox();
          const box = geo.boundingBox!.clone();
          const c = box.getCenter(new THREE.Vector3());
          this.geometries.add(geo); this.root.add(mesh);
          const item: Item = { id: key + side, slug: p.k, label: p.l, type: p.t, layer: p.t, side, gk: p.k + side, gl: p.l, area: areaOf([c.x, c.y, c.z], this.body, this.anchors), approx: true, meshes: [mesh], base, box, hidden: false };
          mesh.userData.item = item;
          this.items.push(item);
        }
      }
    }
    this.applyState();
  }

  /* ───── what is shown ───── */

  setLayer(layer: Layer, on: boolean) { if (on) this.visibleLayers.add(layer); else this.visibleLayers.delete(layer); this.applyState(); }
  layerOn(layer: Layer) { return this.visibleLayers.has(layer); }
  setMode(mode: FocusMode) { this.mode = mode; this.applyState(); }
  /** a structure and, for the small bones of the hand and foot, the others of its group */
  groupOf(item: Item): Item[] { return this.items.filter((x) => x.gk === item.gk); }
  select(items: Item[]) { this.selected = items; this.applyState(); }
  selection() { return this.selected; }
  hide(items: Item[]) { for (const i of items) i.hidden = true; this.selected = this.selected.filter((s) => !s.hidden); this.applyState(); }
  restoreHidden() { for (const i of this.items) i.hidden = false; this.applyState(); }
  hiddenCount() { return this.items.filter((i) => i.hidden).length; }
  setHover(item: Item | null) { if (item === this.hover) return; this.hover = item; this.applyState(); }

  private applyState() {
    const sel = new Set(this.selected);
    const any = sel.size > 0;
    for (const it of this.items) {
      const shown = this.visibleLayers.has(it.layer) && !it.hidden;
      const isSel = sel.has(it);
      const isHover = it === this.hover && !isSel;
      for (const m of it.meshes) {
        m.visible = shown;
        const mat = m.material as THREE.MeshStandardMaterial;
        const ghost = any && !isSel && this.mode === "isolate";
        mat.transparent = ghost;
        mat.opacity = ghost ? 0.09 : 1;
        mat.depthWrite = !ghost;
        mat.color.copy(it.base);
        if (any && !isSel && this.mode === "highlight") mat.color.multiplyScalar(0.5);
        mat.emissive.setHex(isSel ? 0x6b5a00 : isHover ? 0x1c3a44 : it.layer === "nerve" ? 0x3a3000 : it.layer === "vessel" ? 0x300a06 : 0x000000);
        if (isSel) mat.color.lerp(new THREE.Color(0xffe27a), 0.4);
        m.renderOrder = ghost ? 0 : 1;
      }
    }
    this.dirty = true;
  }

  /* ───── picking ───── */

  pick(clientX: number, clientY: number): Item | null {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const sel = new Set(this.selected);
    const any = sel.size > 0 && this.mode === "isolate";
    const targets: THREE.Mesh[] = [];
    for (const it of this.items) { if (it.hidden || !this.visibleLayers.has(it.layer)) continue; if (any && !sel.has(it)) continue; targets.push(...it.meshes); }
    const hit = this.ray.intersectObjects(targets, false)[0];
    return hit ? (hit.object.userData.item as Item) : null;
  }

  /* ───── camera ───── */

  private stepAnim() {
    const a = this.anim!;
    const k = Math.min(1, (performance.now() - a.t0) / a.ms);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    this.controls.target.lerpVectors(a.fromT, a.toT, e);
    this.camera.position.lerpVectors(a.fromP, a.toP, e);
    this.dirty = true;
    if (k >= 1) this.anim = null;
  }
  private flyTo(target: THREE.Vector3, position: THREE.Vector3, ms = 650) {
    this.anim = { t0: performance.now(), ms, fromT: this.controls.target.clone(), toT: target, fromP: this.camera.position.clone(), toP: position };
  }
  /** brings a box of the body to fill the view, keeping the way the camera looks */
  focusBox(box: THREE.Box3) {
    const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const extent = Math.max(size.x, size.y, size.z, 0.04);
    this.focusPoint(c, extent);
  }
  focusPoint(c: THREE.Vector3, extent: number) {
    const dist = Math.min(5, Math.max(0.22, (extent * 1.25) / (2 * Math.tan((this.camera.fov * Math.PI) / 360))));
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    this.flyTo(c.clone(), c.clone().addScaledVector(dir, dist));
  }
  focusItems(items: Item[]) { const b = new THREE.Box3(); for (const i of items) b.union(i.box); if (!b.isEmpty()) this.focusBox(b); }
  focusArea(area: AreaId) { const f = AREA_FOCUS[area]; const t = f.target(this.body); this.focusPoint(new THREE.Vector3(...t), f.size); }
  /** the way the body faces: front, back, left or right of the person */
  setView(view: "front" | "back" | "left" | "right") {
    const t = this.controls.target.clone();
    const d = Math.max(0.3, this.camera.position.distanceTo(t));
    const dir = view === "front" ? [0, 0, 1] : view === "back" ? [0, 0, -1] : view === "left" ? [1, 0, 0] : [-1, 0, 0];
    this.flyTo(t, new THREE.Vector3(t.x + dir[0] * d, t.y, t.z + dir[2] * d));
  }
  resetView() { this.flyTo(new THREE.Vector3(...this.center), new THREE.Vector3(0, 0.95, 3.25), 700); }

  dispose() {
    this.disposed = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.controls.dispose();
    for (const g of this.geometries) g.dispose();
    for (const it of this.items) for (const m of it.meshes) (m.material as THREE.Material).dispose();
    this.renderer.dispose();
  }
}
