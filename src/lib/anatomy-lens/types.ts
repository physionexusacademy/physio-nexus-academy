/**
 * The Anatomy Lens: pick a part of the body (with or without a photo of it) and see proper labelled anatomy plates for it, layer by layer, with the structures named in plain
 * words. The plates are public-domain drawings (Gray's Anatomy, 1918; credits in credits.ts). It is a standard diagram of that region, NOT a picture of the person's own
 * insides: a photo cannot show what lies under the skin. Plain data, so it can be tested in node.
 */
export type Bi = { en: string; ur: string };
export const LAYERS = ["bones", "ligaments", "muscles", "nerves"] as const;
export type Layer = (typeof LAYERS)[number];

export type Plate = {
  /** the plate's number in Gray's Anatomy (file public/anatomy-lens/plate-<n>.webp) */
  n: number;
  title: Bi;
  /** the structures to look for in this picture, named as in the picture */
  labels: string[];
  /** what the picture shows: the width and height in pixels, set by the build script */
  w: number;
  h: number;
};

export type LayerData = { intro: Bi; plates: Plate[] };

export type Region = {
  id: string;
  name: Bi;
  /** one plain line about the region */
  blurb: Bi;
  /** where the tap spots sit on the body map (percent of the map), one per side */
  spots: { x: number; y: number; side?: "left" | "right" | "below" }[];
  layers: Record<Layer, LayerData>;
  /** slugs of the PNA condition guides that start here (public/conditions-data/<slug>.json) */
  problems: string[];
};
