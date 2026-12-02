/**
 * Many small structures of the same kind (the five palm bones, fourteen finger bones, twelve ribs ...) would fill the screen with names, so they are named together:
 * "Metacarpals (palm bones)". A structure that is not in a group keeps its own name. Plain function, tested in node.
 */
export type Group = { k: string; l: string };
const RULES: [RegExp, Group][] = [
  [/metacarpal/, { k: "g-metacarpals", l: "Metacarpals (palm bones)" }],
  [/phalanx.*(finger|thumb)|phalanx-of-(index|middle|ring|little)-finger/, { k: "g-finger-bones", l: "Finger bones (phalanges)" }],
  [/metatarsal/, { k: "g-metatarsals", l: "Metatarsals (foot bones)" }],
  [/phalanx.*toe/, { k: "g-toe-bones", l: "Toe bones (phalanges)" }],
  [/cuneiform/, { k: "g-cuneiforms", l: "Cuneiform bones" }],
  [/(^|-)rib$/, { k: "g-ribs", l: "Ribs" }],
  [/thoracic-vertebra/, { k: "g-thoracic-vertebrae", l: "Thoracic vertebrae" }],
  [/lumbar-vertebra/, { k: "g-lumbar-vertebrae", l: "Lumbar vertebrae" }],
  [/(third|fourth|fifth|sixth|seventh)-cervical-vertebra/, { k: "g-cervical-vertebrae", l: "Neck vertebrae (C3 to C7)" }],
  [/intervertebral|disk$|disc$/, { k: "g-discs", l: "Intervertebral discs" }],
];

export function groupOf(slug: string, label: string): Group {
  for (const [re, g] of RULES) if (re.test(slug)) return g;
  return { k: slug, l: label };
}

export const GROUP_KEYS = RULES.map(([, g]) => g.k);
