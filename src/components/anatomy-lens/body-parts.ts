import type { Cand, Chain, Pair, ViewName } from "./auto-part.ts";
import { MIN_CONF } from "./clinical.ts";
import type { Side } from "./engine.ts";

/**
 * Which parts of the body a camera picture makes: the head, the trunk, each arm, each leg. Pure logic (no browser, no three.js), tested in node; `body-rigs.ts` draws them.
 */
export type PartKey = "trunk" | "head" | "arm-left" | "arm-right" | "leg-left" | "leg-right";
/** `conf`: how sure the camera is of this part (0..1, from how well the pose and hand models see its points) */
export type Part = { key: PartKey; side: Side; view: ViewName; pairs: Pair[]; chain?: Chain; across?: Cand["across"]; conf: number };

const ARM = new Set(["shoulder", "elbow", "wrist-hand"]);
const LEG = new Set(["hip", "knee", "ankle-foot"]);

/** the pairs of a part: the joints of its line, and the extra points the hand model gives for the hand (a later pair with the same name replaces an earlier one) */
function mergePairs(...lists: Pair[][]): Pair[] {
  const byName = new Map<string, Pair>();
  for (const l of lists) for (const p of l) byName.set(p.point, p);
  return [...byName.values()];
}

/** Which parts of the body the candidates of one picture make: each limb is one part from its longest line of joints; the trunk and the head are the best of theirs. */
export function partsOf(cands: Cand[]): Part[] {
  const out: Part[] = [];
  const best = (f: (c: Cand) => boolean) => cands.filter(f).sort((a, b) => b.score - a.score)[0];
  const trunk = best((c) => c.regionId === "chest" || c.regionId === "back");
  if (trunk) out.push({ key: "trunk", side: "left", view: trunk.view, pairs: trunk.pairs, across: trunk.across, conf: trunk.conf });
  const head = best((c) => c.regionId === "jaw-head");
  if (head) out.push({ key: "head", side: "left", view: head.view, pairs: head.pairs, conf: head.conf });
  for (const side of ["left", "right"] as Side[]) {
    for (const [set, name] of [[ARM, "arm"], [LEG, "leg"]] as [Set<string>, string][]) {
      const mine = cands.filter((c) => set.has(c.regionId) && c.side === side && c.chain);
      if (!mine.length) continue;
      const lead = mine.sort((a, b) => b.chain!.nodes.length - a.chain!.nodes.length || b.score - a.score)[0];
      const hand = name === "arm" ? mine.find((c) => c.regionId === "wrist-hand") : undefined;
      const chain = lead.chain!;
      out.push({
        key: `${name}-${side}` as PartKey, side,
        view: hand ? hand.view : lead.view,                       // the hand's own face (palm or back) turns the forearm too
        pairs: mergePairs(chain.nodes.map((n) => ({ point: n.point, px: n.px })), hand ? hand.pairs : []),
        chain,
        conf: hand ? (lead.conf + hand.conf) / 2 : lead.conf,
      });
    }
  }
  const sure = out.filter((p) => p.conf >= MIN_CONF);   // a part the camera is hardly sure of is not drawn
  // one head or one trunk alone with middling confidence is how a pose model "finds" a person in a close-up of a hand or a wall: it needs company or a clear reading
  const alone = sure.length === 1 && (sure[0].key === "head" || sure[0].key === "trunk");
  return alone && sure[0].conf < 0.75 ? [] : sure;
}

