import type { Region } from "@/lib/rehabverse/types";
import { libraryHref } from "@/lib/rehabverse/area-map";

/**
 * The homepage "body is the menu" hero: each glowing point on the 3D skeleton opens one body area and its links (condition guides, 3D exercises,
 * manual therapy, the 3D anatomy explorer). Points are in metres on PNA's own skeleton (y up, the figure faces +z, the person's left is +x), taken from
 * public/posture-skeleton/skeleton-meta.json joints; `x`/`y` are only used to place the points on the flat picture shown before the 3D loads.
 */
export type BodyHotspot = {
  id: string;
  at: [number, number, number];
  en: string;
  ur: string;
  hintEn: string;
  hintUr: string;
  /** Conditions guide area (see src/lib/conditions/taxonomy.ts). */
  area: string;
  region: Region | null;
  /** Manual-therapy regional guide slug. */
  manual: string | null;
  /** Area of the 3D body explorer. */
  explorer: string;
};

export const HOTSPOTS: BodyHotspot[] = [
  { id: "head", at: [0, 1.64, 0.085], en: "Head, brain & balance", ur: "Sir, dimagh aur balance", hintEn: "Stroke, dizziness, headaches, Parkinson's, children", hintUr: "Stroke, chakkar, sir dard, Parkinson, bachay", area: "neuro", region: null, manual: "tmj-craniofacial", explorer: "jaw-head" },
  { id: "neck", at: [0, 1.49, 0.03], en: "Neck", ur: "Gardan", hintEn: "Stiff neck, whiplash, arm pain from the neck", hintUr: "Akri gardan, whiplash, gardan se bazu ka dard", area: "neck", region: "cervical", manual: "cervical", explorer: "neck" },
  { id: "shoulder", at: [0.18, 1.4, 0.03], en: "Shoulder", ur: "Kandha", hintEn: "Rotator cuff, frozen shoulder, instability", hintUr: "Rotator cuff, frozen shoulder, kandha ka khisakna", area: "shoulder", region: "shoulder", manual: "shoulder", explorer: "shoulder" },
  { id: "chest", at: [0.03, 1.28, 0.1], en: "Heart & lungs", ur: "Dil aur phephray", hintEn: "COPD, asthma, after heart surgery, breathing", hintUr: "COPD, dama, dil ki surgery ke baad, saans", area: "chest", region: null, manual: "ribs-chest-wall", explorer: "chest" },
  { id: "back", at: [0, 1.08, 0.06], en: "Back & spine", ur: "Kamar aur reedh", hintEn: "Low back pain, sciatica, disc, posture", hintUr: "Kamar dard, sciatica, disc, posture", area: "back", region: "lumbar", manual: "lumbar", explorer: "back" },
  { id: "hand", at: [0.255, 0.75, 0.04], en: "Elbow, wrist & hand", ur: "Kohni, kalai aur haath", hintEn: "Tennis elbow, carpal tunnel, thumb pain", hintUr: "Tennis elbow, carpal tunnel, angoothay ka dard", area: "arm", region: "elbow_hand", manual: "wrist-hand", explorer: "wrist-hand" },
  { id: "hip", at: [0.092, 0.87, 0.04], en: "Hip & thigh", ur: "Kulha aur ran", hintEn: "Hip arthritis, groin, side-hip pain, hamstring", hintUr: "Kulhe ka arthritis, groin, kulhe ke side ka dard, hamstring", area: "hip", region: "hip", manual: "hip-pelvis", explorer: "hip" },
  { id: "knee", at: [0.087, 0.47, 0.04], en: "Knee", ur: "Ghutna", hintEn: "ACL, meniscus, kneecap pain, arthritis", hintUr: "ACL, meniscus, ghutne ki katori ka dard, arthritis", area: "knee", region: "knee", manual: "knee", explorer: "knee" },
  { id: "ankle", at: [0.088, 0.07, 0.06], en: "Leg, ankle & foot", ur: "Taang, takhna aur paaon", hintEn: "Sprains, Achilles, heel pain, flat foot", hintUr: "Moch, Achilles, ayri ka dard, flat foot", area: "foot", region: "ankle_foot", manual: "ankle-foot", explorer: "ankle-foot" },
];

export type BodyLink = { href: string; en: string; ur: string; kind: "guides" | "exercise" | "manual" | "explorer" };

export function linksFor(h: BodyHotspot): BodyLink[] {
  const out: BodyLink[] = [{ href: `/conditions?area=${h.area}`, en: "Condition guides", ur: "Condition guides", kind: "guides" }];
  if (h.region) out.push({ href: libraryHref(h.region, "bodymap"), en: "3D exercises", ur: "3D exercises", kind: "exercise" });
  if (h.manual) out.push({ href: `/manual-therapy/regions/by-region/${h.manual}`, en: "Manual therapy", ur: "Manual therapy", kind: "manual" });
  out.push({ href: `/anatomy-explorer?area=${h.explorer}`, en: "See it in 3D", ur: "3D mein dekhein", kind: "explorer" });
  return out;
}

/** Position on the flat picture (viewBox 200 × 440, a 1.75 m figure): percent from the left and the top. */
export const flatPos = (at: [number, number, number]) => ({ left: ((100 + at[0] * 234) / 200) * 100, top: ((430 - at[1] * 234) / 440) * 100 });
