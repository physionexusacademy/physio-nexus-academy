import type { Across, Chain, Pair } from "./auto-part.ts";
import type { LensEngine, ModelIndex, Side, V3 } from "./engine.ts";

/**
 * Lines one body part's anatomy up with what the camera found, on one engine: the matched points first (the best fit of the whole part), then, for a limb, the bend and the width of
 * their own limb along its line of joints, or, for a trunk or a head, the width across it. Returns what was done (for the checks and the page's data attributes).
 */
export function placeOnRig(eng: LensEngine, idx: ModelIndex, sd: Side, pairs: Pair[], across?: Across, chain?: Chain): { placed: boolean; warp: number[] | null; across: number | null } {
  const pt = (spec: string): V3 | null => {
    const [group, key] = spec.includes(".") ? spec.split(".") : [sd, spec];
    return (idx.points as Record<string, Record<string, V3>>)[group]?.[key] ?? null;
  };
  const used = pairs.flatMap((p) => { const m = pt(p.point); return m ? [{ m, q: p.px, w: p.w }] : []; });
  if (used.length < 2) return { placed: false, warp: null, across: null };
  eng.fitPoints(used);
  let warp: number[] | null = null;
  if (chain && chain.nodes.length >= 2) {
    const rest = chain.nodes.map((n) => pt(n.point));
    if (rest.every((r): r is V3 => !!r)) {
      const first = chain.nodes[0].point, last = chain.nodes[chain.nodes.length - 1].point;
      // a line that starts at the elbow or knee leaves out what lies above it (the upper arm, the thigh); one that ends at a fingertip or toe leaves out what lies beyond it
      warp = eng.setLimbWarp({ rest, target: chain.nodes.map((n) => n.px), widths: chain.widths, centers: chain.centers, clipStart: first === "elbow" || first === "knee", clipEnd: last === "fingertip" || last === "bigtoe" });
    }
  }
  let wide: number | null = null;
  if (!warp && across) {   // no limb line to follow (a trunk, a head): as wide as the person's own shoulders and hips, or the silhouette
    const a = pt(across.axis[0]), b = pt(across.axis[1]);
    const joints = (across.joints ?? []).flatMap((j) => { const ja = pt(j.a), jb = pt(j.b); return ja && jb ? [{ a: ja, b: jb, img: j.img }] : []; });
    wide = a && b && (joints.length || across.envelope) ? eng.fitAcross([a, b], { joints, envelope: across.envelope }) : 1;
  }
  return { placed: true, warp, across: wide };
}
