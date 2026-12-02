import type { Bi } from "./types.ts";

/**
 * The ten parts of the body the Anatomy Lens knows, and how each is lined up with a photo: the person taps two points on the photo and the 3D anatomy is moved, scaled and
 * turned so the same two points of the model fall on them. `points` are names in models/regions.json (measured from the meshes). Plain data, tested in node.
 */
export type TapPoint = { group: "left" | "right" | "mid"; key: string };
export type LensRegion = {
  id: string;
  /** which model set draws it (public/anatomy-lens/models/regions.json) */
  model: "head-neck" | "shoulder" | "spine-trunk" | "elbow-forearm" | "wrist-hand" | "hip-pelvis" | "knee" | "ankle-foot";
  name: Bi;
  blurb: Bi;
  /** the part belongs to one side of the body (so the person says which side is in the photo) */
  sided: boolean;
  /** the two points to tap, in order: the model point and what to say */
  taps: [{ point: string; say: Bi }, { point: string; say: Bi }];
  /** the way the model faces first: degrees turned about the vertical axis (0 front, 180 back, -90 the person's left side, 90 the right side) */
  view: number;
  /** pose-model landmarks (BlazePose numbers) matching the two points, for a left limb; the right limb adds 1. null: the pose model is not used for this part */
  pose: [number[], number[]] | null;
  /** where the tap spots sit on the body map (percent of the map) */
  spots: { x: number; y: number; side?: "left" | "right" | "below"; label?: Bi }[];
  /** condition guides that start here (public/conditions-data/<slug>.json) */
  problems: string[];
};

const b = (en: string, ur: string): Bi => ({ en, ur });

export const LENS_REGIONS: LensRegion[] = [
  {
    id: "jaw-head", model: "head-neck", name: b("Jaw and head", "Jabra aur sar"), blurb: b("Skull, jaw bone and the muscles of the neck", "Khopri, jabre ki haddi aur gardan ke muscles"), sided: false, view: 0, pose: null,
    taps: [{ point: "mid.headtop", say: b("Tap the very top of the head", "Sar ke sab se oopar wale hisse par tap karein") }, { point: "mid.chin", say: b("Tap the point of the chin", "Thori ki nok par tap karein") }],
    spots: [{ x: 63, y: 7, side: "right", label: b("Jaw", "Jabra") }],
    problems: ["cervicogenic-headache", "whiplash-associated-disorder", "vestibular-bppv", "traumatic-brain-injury"],
  },
  {
    id: "neck", model: "head-neck", name: b("Neck", "Gardan"), blurb: b("The seven neck bones and the muscles around them", "Gardan ki saat haddiyan aur unke irdgird ke muscles"), sided: false, view: -90, pose: null,
    taps: [{ point: "mid.chin", say: b("Tap the point of the chin", "Thori ki nok par tap karein") }, { point: "mid.c7", say: b("Tap the base of the neck, where it meets the shoulders", "Gardan ke neeche, jahan wo kandhon se milti hai, wahan tap karein") }],
    spots: [{ x: 41, y: 14.5, side: "left", label: b("Neck", "Gardan") }],
    problems: ["mechanical-neck-pain", "cervical-radiculopathy", "whiplash-associated-disorder", "cervicogenic-headache", "cervical-myelopathy", "cervical-artery-dysfunction"],
  },
  {
    id: "shoulder", model: "shoulder", name: b("Shoulder", "Kandha"), blurb: b("Shoulder blade, collarbone, upper arm bone and the rotator cuff", "Shoulder blade, collarbone, bazu ki haddi aur rotator cuff"), sided: true, view: 0, pose: [[11], [13]],
    taps: [{ point: "shoulder", say: b("Tap the middle of the shoulder joint (the round of the shoulder)", "Kandhe ke joint ke beech (kandhe ki gol jagah) par tap karein") }, { point: "elbow", say: b("Tap the middle of the elbow", "Kohni ke beech mein tap karein") }],
    spots: [{ x: 37.3, y: 21.5, side: "left" }, { x: 62.7, y: 21.5, side: "right" }],
    problems: ["rotator-cuff-tendinopathy", "adhesive-capsulitis", "glenohumeral-instability", "acromioclavicular-joint-injury", "biceps-related-shoulder-pain", "thoracic-outlet-syndrome"],
  },
  {
    id: "chest", model: "spine-trunk", name: b("Chest and ribs", "Seena aur pasliyan"), blurb: b("Ribs, the spine behind them and the chest muscles", "Pasliyan, unke peeche ki reedh aur seene ke muscles"), sided: false, view: 0, pose: [[11, 12], [23, 24]],
    taps: [{ point: "mid.c7", say: b("Tap the middle of the base of the neck", "Gardan ke neeche, beech mein tap karein") }, { point: "mid.l5", say: b("Tap the middle of the waist (the belt line)", "Kamar ke beech (belt ki line) par tap karein") }],
    spots: [{ x: 50, y: 27, side: "below", label: b("Chest", "Seena") }],
    problems: ["rib-related-pain", "thoracic-spine-pain", "thoracic-outlet-syndrome", "thoracic-serious-pathology", "copd-pulmonary-rehabilitation"],
  },
  {
    id: "back", model: "spine-trunk", name: b("Back and spine", "Peeth aur reedh"), blurb: b("Thoracic and lumbar spine, discs and the back muscles", "Thoracic aur lumbar reedh, discs aur peeth ke muscles"), sided: false, view: 180, pose: [[11, 12], [23, 24]],
    taps: [{ point: "mid.c7", say: b("Tap the middle of the base of the neck", "Gardan ke neeche, beech mein tap karein") }, { point: "mid.l5", say: b("Tap the middle of the waist (the belt line)", "Kamar ke beech (belt ki line) par tap karein") }],
    spots: [{ x: 50, y: 41.5, side: "below", label: b("Back", "Peeth") }],
    problems: ["non-specific-low-back-pain", "lumbar-radiculopathy", "lumbar-spinal-stenosis", "lumbar-spondylolisthesis", "pelvic-girdle-pain", "thoracic-spine-pain", "cauda-equina-syndrome"],
  },
  {
    id: "elbow", model: "elbow-forearm", name: b("Elbow and arm", "Kohni aur bazu"), blurb: b("Upper arm, elbow joint and both forearm bones", "Upper arm, kohni ka joint aur forearm ki dono haddiyan"), sided: true, view: 0, pose: [[13], [15]],
    taps: [{ point: "elbow", say: b("Tap the middle of the elbow", "Kohni ke beech mein tap karein") }, { point: "wrist", say: b("Tap the middle of the wrist", "Kalai ke beech mein tap karein") }],
    spots: [{ x: 30.7, y: 36, side: "left" }, { x: 69.3, y: 36, side: "right" }],
    problems: ["lateral-epicondylalgia", "medial-epicondylalgia", "cubital-tunnel-syndrome"],
  },
  {
    id: "wrist-hand", model: "wrist-hand", name: b("Wrist and hand", "Kalai aur hath"), blurb: b("Eight wrist bones, the palm, the fingers and the forearm muscles", "Kalai ki aath haddiyan, hatheli, ungliyan aur forearm ke muscles"), sided: true, view: 0, pose: [[13], [15]],
    taps: [{ point: "wrist", say: b("Tap the middle of the wrist (at the crease)", "Kalai ke beech mein (lakeer par) tap karein") }, { point: "fingertip", say: b("Tap the tip of the middle finger", "Beech ki ungli ki nok par tap karein") }],
    spots: [{ x: 26, y: 47, side: "left" }, { x: 74, y: 47, side: "right" }],
    problems: ["carpal-tunnel-syndrome", "de-quervain-tenosynovitis", "trigger-finger", "scaphoid-fracture", "distal-radius-fracture"],
  },
  {
    id: "hip", model: "hip-pelvis", name: b("Hip and thigh", "Kulha aur ran"), blurb: b("Pelvis, thigh bone and the hip muscles", "Pelvis, ran ki haddi aur kulhe ke muscles"), sided: true, view: 0, pose: [[23], [25]],
    taps: [{ point: "hip", say: b("Tap the side of the hip (the bony bump where the thigh bone meets the pelvis)", "Kulhe ke side par (jahan ran ki haddi pelvis se milti hai, ubhri hui haddi par) tap karein") }, { point: "knee", say: b("Tap the middle of the knee", "Ghutne ke beech mein tap karein") }],
    spots: [{ x: 42.7, y: 57, side: "left" }, { x: 57.3, y: 57, side: "right" }],
    problems: ["hip-osteoarthritis", "femoroacetabular-impingement-syndrome", "gluteal-tendinopathy", "groin-pain-in-athletes", "hip-fracture", "pelvic-girdle-pain", "hamstring-strain"],
  },
  {
    id: "knee", model: "knee", name: b("Knee and leg", "Ghutna aur taang"), blurb: b("Thigh bone, shin bone, kneecap and the muscles around them", "Ran ki haddi, pindli ki haddi, ghutne ki katori aur irdgird ke muscles"), sided: true, view: 0, pose: [[25], [27]],
    taps: [{ point: "knee", say: b("Tap the middle of the knee", "Ghutne ke beech mein tap karein") }, { point: "ankle", say: b("Tap the middle of the ankle", "Takhne ke beech mein tap karein") }],
    spots: [{ x: 44, y: 72, side: "left" }, { x: 56, y: 72, side: "right" }],
    problems: ["knee-osteoarthritis", "patellofemoral-pain", "patellar-tendinopathy", "meniscal-injury", "acl-injury", "knee-collateral-and-pcl-injuries"],
  },
  {
    id: "ankle-foot", model: "ankle-foot", name: b("Ankle and foot", "Takhna aur pair"), blurb: b("Ankle joint, 26 foot bones, calf muscles and the Achilles tendon", "Takhne ka joint, pair ki 26 haddiyan, pindli ke muscles aur Achilles tendon"), sided: true, view: -90, pose: [[27], [31]],
    taps: [{ point: "ankle", say: b("Tap the middle of the ankle", "Takhne ke beech mein tap karein") }, { point: "bigtoe", say: b("Tap the tip of the big toe", "Angoothe (bare pair ki ungli) ki nok par tap karein") }],
    spots: [{ x: 44, y: 92, side: "left" }, { x: 56, y: 92, side: "right" }],
    problems: ["lateral-ankle-sprain", "achilles-tendinopathy", "plantar-heel-pain", "tibial-stress-injury"],
  },
];

export const LENS_BY_ID: Record<string, LensRegion> = Object.fromEntries(LENS_REGIONS.map((r) => [r.id, r]));
const ORDER = ["jaw-head", "neck", "shoulder", "chest", "back", "elbow", "wrist-hand", "hip", "knee", "ankle-foot"];
LENS_REGIONS.sort((a, c) => ORDER.indexOf(a.id) - ORDER.indexOf(c.id));

/** The views the person can pick (degrees about the vertical axis, and tilt). The model faces the camera at 0. */
export const VIEWS: { id: string; yaw: number; pitch: number; name: Bi }[] = [
  { id: "front", yaw: 0, pitch: 0, name: b("Front", "Saamne") },
  { id: "back", yaw: 180, pitch: 0, name: b("Back", "Peeche") },
  { id: "left", yaw: -90, pitch: 0, name: b("Left side", "Left side") },
  { id: "right", yaw: 90, pitch: 0, name: b("Right side", "Right side") },
  { id: "above", yaw: 0, pitch: 90, name: b("From above", "Upar se") },
];
