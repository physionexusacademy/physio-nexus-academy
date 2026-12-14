import {
  manualTherapyTechniques as legacyManualTherapyTechniques,
  type ManualTherapyTechnique,
} from "./manual-therapy.ts";
import { manualTherapyAdditions } from "./manual-therapy-additions.ts";

export const manualTherapyTechniques: ManualTherapyTechnique[] = [
  ...legacyManualTherapyTechniques,
  ...manualTherapyAdditions.filter(
    (addition) => !legacyManualTherapyTechniques.some((legacy) => legacy.slug === addition.slug)
  ),
];

export const manualTherapyFamilies = Array.from(
  new Set(manualTherapyTechniques.map((item) => item.family))
);
