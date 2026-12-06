import { LENS_REGIONS } from "../anatomy-lens/lens-regions.ts";
import type { AreaId } from "./areas.ts";

/**
 * Links into the 3D Body Explorer from the rest of the site (a condition guide, a lecture, an exercise). They are plain links: the explorer is its own page, so nothing of the 3D
 * code or the models is loaded on the page that carries the link. The page reads `?area=` (one of the ten areas) and `?focus=` (structure slugs to highlight) once it has loaded.
 * Pure data and functions, tested in node (scripts/validate-anatomy-explorer.ts).
 */
export type ExplorerTarget = { area?: AreaId; focus?: string[] };

export const explorerHref = (t: ExplorerTarget): string => {
  const q: string[] = [];
  if (t.area) q.push(`area=${t.area}`);
  if (t.focus?.length) q.push(`focus=${t.focus.join(",")}`);
  return `/anatomy-explorer${q.length ? `?${q.join("&")}` : ""}`;
};

const AREA_NAME: Record<AreaId, string> = { "jaw-head": "jaw and head", neck: "neck", shoulder: "shoulder", chest: "chest and ribs", back: "back and spine", elbow: "elbow and arm", "wrist-hand": "wrist and hand", hip: "hip and thigh", knee: "knee and leg", "ankle-foot": "ankle and foot" };
export const areaName = (a: AreaId) => AREA_NAME[a];

/* ───── a condition guide ───── */
/** the condition guide's own body area (taxonomy.ts) when the Anatomy Lens does not list the guide under one of its ten areas */
const CONDITION_AREA: Record<string, AreaId | undefined> = { neck: "neck", shoulder: "shoulder", arm: "elbow", back: "back", hip: "hip", knee: "knee", foot: "ankle-foot" };
export function forCondition(slug: string, bodyArea: string): ExplorerTarget | null {
  const listed = LENS_REGIONS.find((r) => r.problems.includes(slug));
  if (listed) return { area: listed.id as AreaId };
  const a = CONDITION_AREA[bodyArea];
  return a ? { area: a } : null;
}

/* ───── a lecture ───── */
const LECTURE_AREAS: [RegExp, AreaId][] = [
  [/rotator cuff|shoulder|scapul|clavic|axilla|brachial plexus/i, "shoulder"],
  [/elbow|radioulnar|forearm/i, "elbow"],
  [/wrist|\bhand\b|carpal/i, "wrist-hand"],
  [/\bhip\b|pelvic girdle|gluteal|thigh|femor|lumbosacral/i, "hip"],
  [/\bknee\b|patell|menisc|cruciate/i, "knee"],
  [/ankle|\bfoot\b|\bleg\b|calf|achilles|subtalar/i, "ankle-foot"],
  [/cervical|\bneck\b/i, "neck"],
  [/temporomandibular|\bjaw\b|skull/i, "jaw-head"],
  [/thoracic wall|\bribs?\b|intercostal|pectoral/i, "chest"],
  [/lumbar|\bspine\b|vertebra|erector spinae|\bback\b/i, "back"],
];
/** Only the anatomy lessons and the kinesiology ones, and only when the title names one body area (a title about "hip, knee and ankle" gets no link rather than a wrong one). */
export function forLecture(title: string, area: string): ExplorerTarget | null {
  if (area !== "Anatomy" && !(area === "Movement Science" && /kinesiology|kinematics/i.test(title))) return null;
  if (/pelvic floor|diaphragm|respirat|nerve injur|action potential|goniometry|palpation/i.test(title)) return null;
  const found = new Set<AreaId>();
  for (const [re, a] of LECTURE_AREAS) if (re.test(title)) found.add(a);
  return found.size === 1 ? { area: [...found][0] } : null;
}

/* ───── an exercise ───── */
const MUSCLES: [RegExp, string[]][] = [
  [/gastrocnemius|\bcalf\b|soleus/i, ["gastrocnemius", "soleus"]],
  [/tibialis anterior|dorsiflexor/i, ["tibialis-anterior"]],
  [/tibialis posterior/i, ["tibialis-posterior"]],
  [/peroneus|fibularis|evertor/i, ["fibularis-longus", "fibularis-brevis"]],
  [/glute|gluteus/i, ["gluteus-maximus", "gluteus-medius", "gluteus-minimus"]],
  [/hamstring|biceps femoris|semitendinosus|semimembranosus/i, ["biceps-femoris", "semitendinosus", "semimembranosus"]],
  [/quadriceps|\bquads?\b/i, ["quadriceps"]],
  [/adductor/i, ["adductor-longus", "adductor-brevis", "adductor-magnus"]],
  [/hip flexor|iliopsoas|psoas|iliacus/i, ["psoas-major", "iliacus"]],
  [/piriformis/i, ["piriformis"]],
  [/erector|spinal extensor|back extensor/i, ["erector-spinae"]],
  [/rotator cuff/i, ["supraspinatus", "infraspinatus", "subscapularis", "teres-minor"]],
  [/supraspinatus/i, ["supraspinatus"]],
  [/infraspinatus/i, ["infraspinatus"]],
  [/subscapularis/i, ["subscapularis"]],
  [/deltoid/i, ["deltoid"]],
  [/trapezius/i, ["trapezius"]],
  [/rhomboid/i, ["rhomboid-major"]],
  [/serratus/i, ["serratus-anterior"]],
  [/levator scapulae/i, ["levator-scapulae"]],
  [/pectoralis|\bchest\b/i, ["pectoralis-major", "pectoralis-minor"]],
  [/biceps brachii|\bbiceps\b(?! femoris)/i, ["biceps-brachii"]],
  [/triceps/i, ["triceps-brachii"]],
  [/brachioradialis/i, ["brachioradialis"]],
  [/wrist extensor/i, ["extensor-carpi-radialis-longus", "extensor-carpi-radialis-brevis", "extensor-carpi-ulnaris"]],
  [/wrist flexor|finger flexor/i, ["flexor-carpi-radialis", "finger-flexors"]],
  [/sternocleidomastoid|\bscm\b/i, ["sternocleidomastoid"]],
  [/achilles/i, ["calcaneal-tendon"]],
];
/** The muscles an exercise's "targets" line names, as structure slugs the explorer has (an empty list when it names none, and then there is no link). */
export function forExercise(targets: string): ExplorerTarget | null {
  const focus: string[] = [];
  for (const [re, slugs] of MUSCLES) if (re.test(targets)) for (const s of slugs) if (!focus.includes(s)) focus.push(s);
  return focus.length ? { focus } : null;
}
/** every structure slug the links can name (checked against the model by the validator) */
export const LINK_SLUGS = [...new Set(MUSCLES.flatMap(([, s]) => s))];
