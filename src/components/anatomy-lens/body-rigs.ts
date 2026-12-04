import type { ViewName } from "./auto-part.ts";
import { partsOf, type Part, type PartKey } from "./body-parts.ts";
import { LensEngine, type Layer, type ModelIndex, type PartMeta, type Pixel, type Side, type StageCore } from "./engine.ts";
import type { Near } from "./clinical.ts";
import { placeOnRig } from "./place-rig.ts";
import { schematicFor } from "./schematic.ts";

/**
 * The whole body at once: one anatomy per part of the body (the head, the trunk, each arm, each leg), all on one drawing surface, each lined up with its own part of the person from
 * what the camera finds, each bent and widened to their own limb. Parts that are seen are drawn and follow the person picture by picture; a part that is not seen for a moment is
 * hidden (and shown again when it is found). Pure logic in `partsOf`, which is tested in node; the rest drives the engines.
 */
export type { PartKey, Part } from "./body-parts.ts";
const MODEL: Record<PartKey, string> = { trunk: "spine-trunk", head: "head-neck", "arm-left": "arm-full", "arm-right": "arm-full", "leg-left": "leg-full", "leg-right": "leg-full" };
const SCHEMATIC: Record<PartKey, string> = { trunk: "", head: "head-neck", "arm-left": "shoulder", "arm-right": "shoulder", "leg-left": "knee", "leg-right": "knee" };
const TURN: Record<ViewName, [number, number]> = { front: [0, 0], back: [180, 0], left: [-90, 0], right: [90, 0] };

type Rig = { eng: LensEngine; status: "loading" | "ready" | "error"; seen: number; prev?: Part; shown: boolean };

export class BodyRigs {
  readonly rigs = new Map<PartKey, Rig>();
  private layers: Set<Layer>;
  private readonly core: StageCore;
  private readonly index: ModelIndex;
  private readonly base: string;
  constructor(core: StageCore, index: ModelIndex, base: string, layers: Set<Layer>) { this.core = core; this.index = index; this.base = base; this.layers = new Set(layers); }

  private ensure(part: Part): Rig {
    let rig = this.rigs.get(part.key);
    if (rig) return rig;
    const eng = new LensEngine(this.core);
    rig = { eng, status: "loading", seen: 0, shown: false };
    this.rigs.set(part.key, rig);
    const r = rig;
    eng.load(this.index, MODEL[part.key], part.side, this.base).then(() => {
      const m = SCHEMATIC[part.key];
      if (m) eng.addSchematic(schematicFor(m, part.side, this.index.points.left, this.index.points.right, this.index.points.mid));
      eng.setLayers(this.layers);
      r.status = "ready";
    }).catch(() => { r.status = "error"; });
    return rig;
  }

  /** places every part that was found (a little smoothed) and hides those that were not found for a while; returns the keys of the parts drawn now */
  update(parts: Part[], now: number): PartKey[] {
    const drawn: PartKey[] = [];
    for (const part of parts) {
      const rig = this.ensure(part);
      rig.seen = now;
      if (rig.status !== "ready") continue;
      const { eng } = rig;
      if (eng.W !== this.core.W || eng.H !== this.core.H) eng.setSize(this.core.W, this.core.H);
      const [yaw, pitch] = TURN[part.view];
      if (eng.yaw !== (yaw * Math.PI) / 180 || eng.pitch !== (pitch * Math.PI) / 180) eng.setView(yaw, pitch);
      const smooth = this.smooth(rig.prev, part);
      rig.prev = smooth;
      placeOnRig(eng, this.index, smooth.side, smooth.pairs, smooth.across, smooth.chain);
      if (!rig.shown) { eng.setVisible(true); rig.shown = true; }
      drawn.push(part.key);
    }
    for (const rig of this.rigs.values()) if (rig.shown && now - rig.seen > 1200) { rig.eng.setVisible(false); rig.shown = false; rig.prev = undefined; }
    this.core.renderNow();
    return drawn;
  }

  /** the new picture averaged with the last (the joints and the widths), so a part follows the person without trembling */
  private smooth(prev: Part | undefined, next: Part): Part {
    if (!prev || prev.view !== next.view || prev.side !== next.side || prev.pairs.length !== next.pairs.length || prev.pairs.some((p, i) => p.point !== next.pairs[i].point)) return next;
    const mix = (a: Pixel, b: Pixel, k: number): Pixel => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
    const pairs = next.pairs.map((p, i) => ({ ...p, px: mix(prev.pairs[i].px, p.px, 0.5) }));
    let chain = next.chain;
    const pc = prev.chain;
    if (chain && pc && pc.nodes.length === chain.nodes.length && pc.nodes.every((n, i) => n.point === chain!.nodes[i].point)) {
      chain = {
        ...chain,
        nodes: chain.nodes.map((n, i) => ({ point: n.point, px: mix(pc.nodes[i].px, n.px, 0.5) })),
        widths: chain.widths?.map((w, i) => (w === undefined ? pc.widths?.[i] : pc.widths?.[i] === undefined ? w : pc.widths[i]! + (w - pc.widths[i]!) * 0.3)),
        centers: chain.centers?.map((c, i) => (c === undefined ? pc.centers?.[i] : pc.centers?.[i] === undefined ? c : mix(pc.centers[i]!, c, 0.4))),
      };
    }
    let across = next.across;
    if (across && prev.across && across.joints && prev.across.joints && across.joints.length === prev.across.joints.length) {
      across = { ...across, joints: across.joints.map((j, i) => ({ ...j, img: prev.across!.joints![i].img + (j.img - prev.across!.joints![i].img) * 0.3 })) };
    }
    return { ...next, pairs, chain, across };
  }

  setLayers(layers: Set<Layer>) { this.layers = new Set(layers); for (const r of this.rigs.values()) if (r.status === "ready") r.eng.setLayers(layers); }
  has(layer: Layer): boolean { for (const r of this.rigs.values()) if (r.status === "ready" && r.eng.has(layer)) return true; return false; }
  setHighlight(k: string | null) { for (const r of this.rigs.values()) if (r.status === "ready") r.eng.setHighlight(k); }

  /** the structure under a tap: the limbs first (they are usually in front of the trunk) */
  pick(px: Pixel): PartMeta | null {
    for (const key of ["arm-left", "arm-right", "leg-left", "leg-right", "head", "trunk"] as PartKey[]) {
      const r = this.rigs.get(key);
      if (!r || r.status !== "ready" || !r.shown) continue;
      const hit = r.eng.pick(px);
      if (hit) return hit;
    }
    return null;
  }

  /** the labels of every part that is drawn, for the biggest structures of the shown layer */
  labelSpots(layer: Layer, max: number) {
    const all = [];
    for (const r of this.rigs.values()) if (r.status === "ready" && r.shown) all.push(...r.eng.labelSpots(layer, max));
    return all.sort((a, b) => b.area - a.area).slice(0, max);
  }

  /** the structures near a spot, over every part that is drawn (the same structure on two parts: the nearer one) */
  structuresNear(px: Pixel, radius: number): Near[] {
    const all = new Map<string, Near>();
    for (const r of this.rigs.values()) {
      if (r.status !== "ready" || !r.shown) continue;
      for (const it of r.eng.structuresNear(px, radius)) { const c = all.get(it.k); if (!c || it.d < c.d || (it.d === 0 && c.d === 0 && it.z > c.z)) all.set(it.k, it); }
    }
    return [...all.values()];
  }

  /** the pixels in one metre of the standard model on the part that is drawn first (for sizing a zone in cm); null when nothing is drawn */
  get pixelsPerMetre(): number | null { for (const r of this.rigs.values()) if (r.status === "ready" && r.shown) return r.eng.pixelsPerMetre; return null; }

  /** how many parts are loading (for a message) */
  get loading(): number { let n = 0; for (const r of this.rigs.values()) if (r.status === "loading") n++; return n; }

  dispose() { for (const r of this.rigs.values()) r.eng.dispose(); this.rigs.clear(); }
}

export { partsOf };
