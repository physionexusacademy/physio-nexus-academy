import type { Bi } from "./nerve-logic.ts";
import { MORE_CHAINS } from "./chain-more.ts";

export type Region = "foot" | "ankle" | "knee" | "hip" | "pelvis" | "thoracic" | "shoulder" | "neck";
export type TestKind = "rom" | "load";
export const REGIONS: { id: Region; name: string; ur: string; lm: string; side: boolean }[] = [
  { id: "foot", name: "Foot and big toe", ur: "Paon aur angootha", lm: "dorsalis-pedis", side: true },
  { id: "ankle", name: "Ankle", ur: "Takhna", lm: "medial-malleolus", side: true },
  { id: "knee", name: "Knee", ur: "Ghutna", lm: "patella", side: true },
  { id: "hip", name: "Hip", ur: "Kulha", lm: "greater-trochanter", side: true },
  { id: "pelvis", name: "Pelvis and low back", ur: "Pelvis aur kamar", lm: "umbilicus", side: false },
  { id: "thoracic", name: "Mid-back (thoracic spine)", ur: "Peeth ka beech", lm: "sternal-angle", side: false },
  { id: "shoulder", name: "Shoulder blade and shoulder", ur: "Kandha", lm: "ac-joint", side: true },
  { id: "neck", name: "Neck", ur: "Gardan", lm: "suprasternal-notch", side: false },
];
export const TEST_NAME: Record<TestKind, Bi> = { rom: { en: "Move it (range and flexibility)", ur: "Hilayein (range aur lachak)" }, load: { en: "Load it (strength and control)", ur: "Bojh dalein (taqat aur control)" } };
/** What a healthy joint shows, so a normal result is believable. */
export const NORMAL: Record<`${Region}.${TestKind}`, string> = {
  "foot.rom": "Big toe extends about 60° and the arch rises when the toe is lifted. Normal.",
  "foot.load": "Arch holds in standing and on tiptoe. Normal.",
  "ankle.rom": "Dorsiflexion about 20° with the knee bent. Normal.",
  "ankle.load": "Calf raises 20 times, control on a step. Normal.",
  "knee.rom": "Full extension to about 135° flexion, no block. Normal.",
  "knee.load": "Single-leg squat with the knee over the second toe. Normal.",
  "hip.rom": "Flexion 120°, internal rotation about 35°, extension to neutral. Normal.",
  "hip.load": "Hip abduction 5/5, pelvis stays level on one leg. Normal.",
  "pelvis.rom": "Pelvic tilt and lumbar movement free, no stiffness. Normal.",
  "pelvis.load": "Trunk holds a plank 60 s, pelvis neutral. Normal.",
  "thoracic.rom": "Thoracic extension and rotation about 40°. Normal.",
  "thoracic.load": "Upright posture held easily. Normal.",
  "shoulder.rom": "Full elevation, scapula rotates smoothly. Normal.",
  "shoulder.load": "Scapular control good, no winging on a wall push-up. Normal.",
  "neck.rom": "Rotation 80° each way, no pain. Normal.",
  "neck.load": "Deep neck flexor hold about 30 s. Normal.",
};
export type Finding = { text: string; kind: "cause" | "comp" };
export type Chain = {
  id: string; complaint: Bi; root: Region; mech: string;
  /** What you find: the cause is a limit or weakness, the compensations are excess movement or overload further along the chain. */
  abn: Partial<Record<`${Region}.${TestKind}`, Finding>>;
  /** The reaction, step by step, from the root to the symptom. */
  steps: { region: Region; text: string }[];
  pose: { hip?: { flex?: number; abd?: number; rot?: number }; knee?: { flex?: number; abd?: number }; ankle?: { flex?: number; rot?: number }; shoulder?: { flex?: number; abd?: number }; trunk?: { flex?: number; abd?: number; rot?: number }; neck?: { flex?: number } };
  learn: string;
};

const BASE_CHAINS: Chain[] = [
  { id: "ankle-df", root: "ankle", complaint: { en: "A 24-year-old footballer has pain at the front of the knee when squatting and landing. The knee drifts inwards.", ur: "24 saal ke footballer ko squat aur landing par ghutne ke samne dard hai. Ghutna andar ki taraf jhukta hai." }, mech: "A stiff ankle cannot dorsiflex, so the knee and foot collapse inwards to let the body squat deeper",
    abn: { "ankle.rom": { text: "Dorsiflexion only 5° with the knee bent (a tight calf and stiff joint). Heel lifts early.", kind: "cause" }, "knee.load": { text: "On a squat the knee collapses inwards (dynamic valgus) and the heel rises.", kind: "comp" }, "hip.load": { text: "Hip abduction strength is normal but the thigh turns in during the squat.", kind: "comp" } },
    steps: [{ region: "ankle", text: "The ankle runs out of dorsiflexion early." }, { region: "hip", text: "The thigh turns in to find extra depth." }, { region: "knee", text: "The knee falls inwards and overloads the front of the knee." }], pose: { hip: { flex: 55, rot: 12 }, knee: { flex: 70, abd: 10 }, ankle: { flex: 4 } }, learn: "Limited ankle dorsiflexion is commonly linked with dynamic knee valgus and patellofemoral pain. Check dorsiflexion before you only strengthen the hip." },
  { id: "glute-med", root: "hip", complaint: { en: "A 31-year-old runner has outer knee pain after 5 km. His pelvis drops on the left when he runs.", ur: "31 saal ke runner ko 5 km baad ghutne ke bahar dard hota hai. Daudte waqt ulti taraf pelvis neeche girta hai." }, mech: "A weak gluteus medius cannot hold the pelvis level, so the thigh drops inwards and the knee and iliotibial band are overloaded",
    abn: { "hip.load": { text: "Hip abduction 3+/5 on the painful side; on single-leg stance on that leg the pelvis drops on the opposite side (Trendelenburg sign).", kind: "cause" }, "knee.load": { text: "On a single-leg squat the knee falls inwards and the band is tender.", kind: "comp" }, "pelvis.load": { text: "The trunk leans over the stance leg to compensate.", kind: "comp" } },
    steps: [{ region: "hip", text: "The hip abductors fatigue and the pelvis drops." }, { region: "pelvis", text: "The trunk leans to compensate." }, { region: "knee", text: "The thigh turns in and the knee and iliotibial band are overloaded." }], pose: { hip: { abd: -4, rot: 14 }, knee: { abd: 8 }, trunk: { abd: 8 } }, learn: "Hip abductor weakness is associated with pelvic drop and knee valgus in runners; test single-leg control, not only strength." },
  { id: "flat-foot", root: "foot", complaint: { en: "A 28-year-old nurse has inner knee pain after long shifts. Her arches look flat when she stands.", ur: "28 saal ki nurse ko lambi shift ke baad ghutne ke andar dard hai. Khade hone par arch chapta nazar aata hai." }, mech: "A collapsing arch rolls the foot inwards, which turns the shin and thigh inwards and strains the knee",
    abn: { "foot.load": { text: "Arch collapses in standing and the heel tilts outwards (pronation). Navicular drop is large.", kind: "cause" }, "knee.load": { text: "The knee drifts inwards on a half squat.", kind: "comp" }, "hip.rom": { text: "The thigh turns inwards in standing.", kind: "comp" } },
    steps: [{ region: "foot", text: "The arch collapses and the foot pronates." }, { region: "knee", text: "The shin turns inwards and the knee is pulled in." }, { region: "hip", text: "The thigh follows with internal rotation." }], pose: { ankle: { rot: -14 }, knee: { abd: 7 }, hip: { rot: 10 } }, learn: "Excess pronation travels up the leg as tibial and femoral internal rotation. Compare with ankle range: here the ankle moves normally." },
  { id: "hip-flexor", root: "hip", complaint: { en: "A 35-year-old office worker has low back pain that is worse when standing. His lower back looks very arched.", ur: "35 saal ke office worker ko khade hone par kamar dard barhta hai. Kamar zyada andar ko mudi hui nazar aati hai." }, mech: "Tight hip flexors and weak trunk muscles tilt the pelvis forwards, which arches the low back",
    abn: { "hip.rom": { text: "Hip extension is limited: the thigh cannot reach neutral (Thomas test positive).", kind: "cause" }, "pelvis.rom": { text: "The pelvis is tilted forwards and the lumbar curve is increased.", kind: "comp" }, "pelvis.load": { text: "Plank: the low back sags and cannot hold a neutral pelvis.", kind: "comp" } },
    steps: [{ region: "hip", text: "The hip flexors are short from long sitting." }, { region: "pelvis", text: "They pull the pelvis into an anterior tilt." }, { region: "pelvis", text: "The lumbar extensors and facet joints are loaded." }], pose: { hip: { flex: 8 }, trunk: { flex: -8 } }, learn: "Hip flexor tightness and weak abdominals may increase anterior pelvic tilt; treat the hip as well as the back." },
  { id: "thoracic", root: "thoracic", complaint: { en: "A 40-year-old painter has pain at the top of the shoulder when she reaches overhead. She cannot lift her arms fully.", ur: "40 saal ki painter ko sar se upar hath le jate waqt kandhe ke upar dard hai. Wo bazu poora nahi utha sakti." }, mech: "A stiff, rounded mid-back blocks shoulder elevation, so the shoulder joint is pinched near the top of the range",
    abn: { "thoracic.rom": { text: "Thoracic extension and rotation are very limited and the back is rounded.", kind: "cause" }, "shoulder.rom": { text: "Arm elevation stops at about 140° with a painful arc, but reaches full range when the mid-back is passively held in extension.", kind: "comp" }, "neck.rom": { text: "Forward head posture; the neck extends to look up.", kind: "comp" } },
    steps: [{ region: "thoracic", text: "The mid-back cannot extend." }, { region: "shoulder", text: "The shoulder blade cannot tilt back; the shoulder runs out of space." }, { region: "neck", text: "The neck compensates by poking forwards." }], pose: { trunk: { flex: 15 }, shoulder: { flex: 140 }, neck: { flex: 20 } }, learn: "Thoracic stiffness is linked with shoulder elevation limits and subacromial pain. Treating the mid-back can free the shoulder." },
  { id: "scapular", root: "shoulder", complaint: { en: "A 22-year-old swimmer has shoulder pain with overhead strokes. His shoulder blade sticks out when he lowers his arm.", ur: "22 saal ke swimmer ko stroke ke waqt kandhe mein dard hai. Bazu neeche karte waqt shoulder blade bahar nikalta hai." }, mech: "Weak serratus anterior and lower trapezius let the scapula tilt and wing, so the rotator cuff is squeezed under the acromion",
    abn: { "shoulder.load": { text: "Scapula winges on a wall push-up and lowering the arm (weak serratus anterior and lower trapezius).", kind: "cause" }, "shoulder.rom": { text: "Painful arc between 70° and 120° of elevation.", kind: "comp" }, "thoracic.rom": { text: "Thoracic mobility is normal.", kind: "comp" } },
    steps: [{ region: "shoulder", text: "The scapula does not rotate and tilt properly." }, { region: "shoulder", text: "The subacromial space narrows." }, { region: "shoulder", text: "The rotator cuff is irritated in the arc." }], pose: { shoulder: { abd: 85 }, trunk: { flex: 5 } }, learn: "Scapular dyskinesis often accompanies shoulder pain in overhead athletes; assess scapular control with a wall push-up and arm lowering." },
  { id: "hip-ir", root: "hip", complaint: { en: "A 45-year-old golfer has low back pain on the follow-through. His hips look stiff when he turns.", ur: "45 saal ke golfer ko follow-through par kamar dard hota hai. Mudte waqt kulhe sakht lagte hain." }, mech: "Limited hip rotation makes the lumbar spine and sacroiliac region take more rotation than it should",
    abn: { "hip.rom": { text: "Hip internal rotation only 10° on each side (stiff capsule and short rotators).", kind: "cause" }, "pelvis.rom": { text: "Excess lumbar rotation on the swing; end-range pain at the sacroiliac area.", kind: "comp" }, "thoracic.rom": { text: "Thoracic rotation is normal.", kind: "comp" } },
    steps: [{ region: "hip", text: "The hips cannot turn enough." }, { region: "pelvis", text: "The low back rotates more instead." }, { region: "pelvis", text: "Repeated rotation overloads the lumbar and sacroiliac tissues." }], pose: { trunk: { rot: 30 }, hip: { rot: 4 } }, learn: "Reduced hip rotation is associated with low back pain in rotational sports. Restoring hip range protects the lumbar spine." },
  { id: "lld", root: "pelvis", complaint: { en: "A 50-year-old man has right hip and low back aching. One shoulder looks lower and he leans to one side.", ur: "50 saal ke mard ko seedhe kulhe aur kamar mein dard hai. Aik kandha neecha hai aur wo aik taraf jhukta hai." }, mech: "A shorter leg tilts the pelvis, so the spine curves sideways and the hip on the long side is overloaded",
    abn: { "pelvis.rom": { text: "Pelvis is tilted: the left iliac crest is lower and measured leg length is 1.5 cm shorter on the left.", kind: "cause" }, "thoracic.rom": { text: "A mild sideways curve of the spine that corrects when a heel raise is placed under the short side.", kind: "comp" }, "hip.load": { text: "The hip on the long side is sore and fatigues sooner.", kind: "comp" } },
    steps: [{ region: "pelvis", text: "The pelvis tilts down on the short side." }, { region: "thoracic", text: "The spine curves sideways to level the eyes." }, { region: "hip", text: "The longer leg takes more load." }], pose: { trunk: { abd: 6 }, hip: { abd: 4 } }, learn: "A leg-length difference can tilt the pelvis and curve the spine. Measure first; a small heel raise sometimes helps, but many people tolerate small differences." },
  { id: "hamstring", root: "pelvis", complaint: { en: "A 19-year-old sprinter keeps tearing the same hamstring. He runs with his chest tipped forwards.", ur: "19 saal ka sprinter bar bar wohi hamstring phaarta hai. Wo seena aage jhuka kar daudta hai." }, mech: "Poor lumbopelvic control lets the pelvis tip forwards at speed, which lengthens and overloads the hamstring",
    abn: { "pelvis.load": { text: "Cannot keep the pelvis neutral during a leg lowering test; it tips forwards.", kind: "cause" }, "hip.rom": { text: "Hamstring length is similar on both sides (not the problem).", kind: "comp" }, "knee.load": { text: "Hamstring is tender and weak at 30° of knee flexion.", kind: "comp" } },
    steps: [{ region: "pelvis", text: "The pelvis tips forwards as he accelerates." }, { region: "hip", text: "The hamstring is held long and works harder." }, { region: "knee", text: "It fails near the end of the swing phase." }], pose: { trunk: { flex: 22 }, hip: { flex: 25 }, knee: { flex: 25 } }, learn: "Pelvic control and trunk posture influence hamstring load in sprinting. Rehabilitation can include trunk and pelvic control as well as eccentric hamstring work." },
  { id: "hallux", root: "foot", complaint: { en: "A 55-year-old teacher has outer knee and hip aching after walking. She walks on the outer side of her foot.", ur: "55 saal ki teacher ko chalne ke baad ghutne aur kulhe ke bahar dard hota hai. Wo paon ke bahar wale hisse par chalti hai." }, mech: "A stiff big toe cannot bend for push-off, so the foot rolls outwards and the whole leg is loaded differently",
    abn: { "foot.rom": { text: "Big toe extension only 15° and painful (hallux rigidus).", kind: "cause" }, "knee.load": { text: "Walking pattern shows the foot turning out and loading the outer side.", kind: "comp" }, "hip.load": { text: "Shorter step and reduced hip extension on that side.", kind: "comp" } },
    steps: [{ region: "foot", text: "The big toe cannot extend at push-off." }, { region: "knee", text: "The foot rolls outwards to avoid the toe." }, { region: "hip", text: "The stride shortens and the hip and knee take the load." }], pose: { ankle: { rot: 10 }, hip: { rot: -6 } }, learn: "A painful stiff first MTP joint changes gait and may shift load to the knee and hip. Examine the foot in a patient with unexplained knee or hip overload." },
];
export const CHAINS: Chain[] = [...BASE_CHAINS, ...MORE_CHAINS];
export type ChainQ = { chain: Chain; mechOptions: string[]; mechAnswer: number };
