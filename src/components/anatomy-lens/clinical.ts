import type { Pixel } from "./engine.ts";

/**
 * The parts of the Anatomy Lens that a clinician or a researcher uses: how sure a fit is, the structures near a marked spot, and the accuracy check (the error between where the
 * anatomy says a landmark is and where it really is, in cm, with the numbers a study needs). Pure functions, no browser: tested in node.
 */

/* ---- how sure a fit is ---- */
export type ConfLevel = "good" | "fair" | "low";
/** a part with less than this is not drawn at all (a fit nobody should rely on) */
export const MIN_CONF = 0.35;
export const confidenceLevel = (c: number): ConfLevel => (c >= 0.8 ? "good" : c >= 0.55 ? "fair" : "low");
export const CONF_TEXT: Record<ConfLevel, { en: string; ur: string }> = {
  good: { en: "good", ur: "achha" },
  fair: { en: "fair: check it against the joints", ur: "darmiyana: joints se milakar dekhein" },
  low: { en: "low: do not rely on it", ur: "kamzor: is par bharosa na karein" },
};

/* ---- the structures near a marked spot ---- */
/** distance from the point `p` to the triangle abc in the picture (0 when the point is inside it) */
export function triDist(p: Pixel, a: Pixel, b: Pixel, c: Pixel): number {
  const d1 = (p.x - b.x) * (a.y - b.y) - (a.x - b.x) * (p.y - b.y);
  const d2 = (p.x - c.x) * (b.y - c.y) - (b.x - c.x) * (p.y - c.y);
  const d3 = (p.x - a.x) * (c.y - a.y) - (c.x - a.x) * (p.y - a.y);
  const neg = d1 < 0 || d2 < 0 || d3 < 0, pos = d1 > 0 || d2 > 0 || d3 > 0;
  if (!(neg && pos)) return 0;
  const seg = (u: Pixel, v: Pixel) => {
    const dx = v.x - u.x, dy = v.y - u.y, l2 = dx * dx + dy * dy;
    const t = l2 < 1e-12 ? 0 : Math.max(0, Math.min(1, ((p.x - u.x) * dx + (p.y - u.y) * dy) / l2));
    return Math.hypot(p.x - (u.x + dx * t), p.y - (u.y + dy * t));
  };
  return Math.min(seg(a, b), seg(b, c), seg(c, a));
}
/** the depth at `p` inside the triangle (larger is nearer the viewer), from the depths of its corners */
export function triDepth(p: Pixel, a: Pixel, b: Pixel, c: Pixel, za: number, zb: number, zc: number): number {
  const den = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
  if (Math.abs(den) < 1e-12) return Math.max(za, zb, zc);
  const w1 = ((b.y - c.y) * (p.x - c.x) + (c.x - b.x) * (p.y - c.y)) / den;
  const w2 = ((c.y - a.y) * (p.x - c.x) + (a.x - c.x) * (p.y - c.y)) / den;
  return w1 * za + w2 * zb + (1 - w1 - w2) * zc;
}

export type Near = { k: string; l: string; t: string; d: number; z: number };
/** What lies under a marked spot and within its zone: the structures whose drawing covers the spot (`under`, nearest the viewer first) and those that reach into the zone (`near`, nearest first). */
export function sortNear(items: Near[], radius: number): { under: Near[]; near: Near[] } {
  const under = items.filter((i) => i.d <= 0.5).sort((a, b) => b.z - a.z);
  const near = items.filter((i) => i.d > 0.5 && i.d <= radius).sort((a, b) => a.d - b.d);
  return { under, near };
}

/* ---- the accuracy check ---- */
/** centimetres in one picture pixel, from two points of a known length (a ruler, two stickers) */
export function cmPerPx(a: Pixel, b: Pixel, cm: number): number {
  const px = Math.hypot(a.x - b.x, a.y - b.y);
  return px > 1 && cm > 0 ? cm / px : 0;
}
export type ValRow = { participant: string; region: string; side: string; view: string; landmark: string; predX: number; predY: number; trueX: number; trueY: number; cmPerPx: number; note?: string };
export const errorPx = (r: ValRow) => Math.hypot(r.predX - r.trueX, r.predY - r.trueY);
export const errorCm = (r: ValRow) => errorPx(r) * r.cmPerPx;

export function errorStats(rows: ValRow[]): { n: number; meanCm: number; medianCm: number; sdCm: number; maxCm: number; p95Cm: number } | null {
  const e = rows.filter((r) => r.cmPerPx > 0).map(errorCm).sort((a, b) => a - b);
  if (!e.length) return null;
  const mean = e.reduce((a, b) => a + b, 0) / e.length;
  const q = (p: number) => { const i = (e.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return e[lo] + (e[hi] - e[lo]) * (i - lo); };
  const sd = e.length > 1 ? Math.sqrt(e.reduce((a, b) => a + (b - mean) ** 2, 0) / (e.length - 1)) : 0;
  return { n: e.length, meanCm: mean, medianCm: q(0.5), sdCm: sd, maxCm: e[e.length - 1], p95Cm: q(0.95) };
}

const cell = (v: string | number) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
/** the rows as a CSV file for a study: one line per landmark, the error in pixels and in cm; nothing about the person except the code the researcher typed */
export function validationCsv(rows: ValRow[]): string {
  const head = ["participant", "region", "side", "view", "landmark", "pred_x_px", "pred_y_px", "true_x_px", "true_y_px", "error_px", "cm_per_px", "error_cm", "note"];
  const lines = rows.map((r) => [r.participant, r.region, r.side, r.view, r.landmark, r.predX.toFixed(1), r.predY.toFixed(1), r.trueX.toFixed(1), r.trueY.toFixed(1), errorPx(r).toFixed(2), r.cmPerPx ? r.cmPerPx.toFixed(5) : "", r.cmPerPx ? errorCm(r).toFixed(2) : "", r.note ?? ""].map(cell).join(","));
  return [head.join(","), ...lines].join("\n") + "\n";
}
