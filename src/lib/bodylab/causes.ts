/**
 * From a movement finding to "what could be contributing": a plain table written from PNA's own lessons, never a diagnosis. Each fault lists up to four possible
 * contributors (most common first), the simple test that would check the idea, and the PNA lesson to read. A camera sees movement only, so the confidence is
 * always "low" or "moderate" and the report says that a clinician must confirm.
 */
import type { Bi, LabCause } from "./types.ts";

export type Confidence = "low" | "moderate";
export type CauseEntry = { fault: Bi; possible: Bi[]; confirm: Bi; lesson: string; confidence: Confidence };

const b = (en: string, ur: string): Bi => ({ en, ur });

export const CAUSES: Record<string, CauseEntry> = {
  pelvicTilt: {
    fault: b("The pelvis tilts or drops a lot from side to side while walking", "Chalte hue pelvis dono taraf bohat jhukta ya girta hai"),
    possible: [
      b("Weak or slow-to-switch-on hip abductors (gluteus medius) on the stance leg", "Stance wali taang ke hip abductors (gluteus medius) kamzor ya dair se active hona"),
      b("Hip or lower-back pain making the person avoid loading one side", "Hip ya kamar ka dard jis ki wajah se aik taraf bojh se bachna"),
      b("A leg-length difference or a stiff hip", "Taangon ki lambai ka farq ya akra hua hip"),
      b("Poor trunk and pelvic control (core)", "Trunk aur pelvis ka kamzor control (core)"),
    ],
    confirm: b("Single-leg stance for 30 seconds on each side, and manual muscle testing of gluteus medius.", "Har taraf 30 second ek taang par khade hona, aur gluteus medius ka manual muscle test."),
    lesson: "/learn/gluteal-muscles-and-their-roles", confidence: "moderate",
  },
  shoulderTilt: {
    fault: b("The shoulders tip a lot from side to side while walking", "Chalte hue kandhe dono taraf bohat jhukte hain"),
    possible: [
      b("Trunk sway to protect a painful or weak hip", "Dard ya kamzor hip ko bachane ke liye trunk ka hilna"),
      b("Stiffness or weakness around the trunk or shoulder girdle", "Trunk ya kandhe ke girdle ki akrahat ya kamzori"),
      b("Carrying a bag on one side", "Aik taraf bag uthana"),
    ],
    confirm: b("Walk again without a bag, then check hip abductor strength and trunk rotation.", "Bag ke baghair dobara chalein, phir hip abductor ki taqat aur trunk rotation check karein."),
    lesson: "/learn/observational-gait-analysis-step-by-step-and-common-findings", confidence: "low",
  },
  trunkSway: {
    fault: b("The upper body sways sideways more than usual while walking", "Chalte hue upper body normal se zyada side mein hilti hai"),
    possible: [
      b("Compensation for weak hip abductors (a Trendelenburg-type pattern)", "Kamzor hip abductors ki compensation (Trendelenburg jaisa pattern)"),
      b("Pain on one side, so weight is shifted over the painful hip", "Aik taraf dard, is liye wazan dard wale hip par shift karna"),
      b("Poor balance or a wide-based, cautious gait", "Kamzor balance ya chaudi, ehtiyat wali chaal"),
    ],
    confirm: b("Trendelenburg test and a timed single-leg stance.", "Trendelenburg test aur waqt ke sath ek taang par khade hona."),
    lesson: "/learn/common-gait-deviations", confidence: "moderate",
  },
  trunkLeanFront: {
    fault: b("The trunk leans to one side while walking", "Chalte hue trunk aik taraf jhukta hai"),
    possible: [
      b("Pain or weakness on one side, or a leg-length difference", "Aik taraf dard ya kamzori, ya taangon ki lambai ka farq"),
      b("A spinal curve (scoliosis) or a tight side of the trunk", "Reedh ka kham (scoliosis) ya trunk ki aik taraf ki akrahat"),
      b("A phone camera that is not level or not straight on", "Phone camera ka seedha ya barabar na hona"),
    ],
    confirm: b("Check the camera is level and repeat, then look at leg length and the Adam's forward-bend test.", "Camera seedha rakh kar dobara karein, phir taang ki lambai aur Adam's forward-bend test dekhein."),
    lesson: "/learn/examining-a-child-with-scoliosis-adams-test-scoliometer-and-the-xray", confidence: "low",
  },
  trunkForward: {
    fault: b("The trunk leans forward while walking", "Chalte hue trunk aage ki taraf jhukta hai"),
    possible: [
      b("Stiff or weak hip extensors, or tight hip flexors", "Akre ya kamzor hip extensors, ya tight hip flexors"),
      b("Low back or leg pain, or a fear of falling", "Kamar ya taang ka dard, ya girne ka dar"),
      b("Weak calf or ankle that reduces push-off, or poor balance", "Kamzor pindli ya ankle jo push-off kam karti hai, ya kamzor balance"),
      b("A walking aid or a neurological cause such as Parkinson's", "Chalne ka sahara, ya Parkinson jaisi neurological wajah"),
    ],
    confirm: b("Hip extension range (Thomas test), calf strength (heel raises) and a timed walk.", "Hip extension range (Thomas test), pindli ki taqat (heel raise) aur timed walk."),
    lesson: "/learn/common-gait-deviations", confidence: "low",
  },
  stepAsymmetry: {
    fault: b("One foot lifts or swings noticeably more than the other", "Aik paon dusre se wazeh zyada uthta ya jhoolta hai"),
    possible: [
      b("Pain, weakness or stiffness on the side that moves less", "Kam harkat karne wali taraf dard, kamzori ya akrahat"),
      b("Reduced hip or knee bend on one side", "Aik taraf hip ya knee ka kam mudna"),
      b("Old injury, a swollen joint or a stiff ankle", "Purani chot, soojan wala joint ya akra hua ankle"),
    ],
    confirm: b("Compare range of motion and strength of both legs, and ask where it hurts.", "Dono taangon ki range aur taqat ka muqabla karein, aur dard ki jagah poochein."),
    lesson: "/learn/observational-gait-analysis-step-by-step-and-common-findings", confidence: "low",
  },
  kneePeakDiff: {
    fault: b("One knee bends more than the other during walking", "Chalte hue aik knee dusre se zyada mudta hai"),
    possible: [
      b("A stiff or painful knee, or quadriceps weakness, on the side that bends less", "Kam mudne wali taraf akra ya dard wala knee, ya quadriceps ki kamzori"),
      b("Foot-drop or ankle weakness making the other side lift higher", "Foot-drop ya ankle ki kamzori jis se doosri taraf zyada uthta hai"),
      b("Slow walking speed, which changes knee bend", "Chalne ki sust raftaar jo knee ke mudne ko badalti hai"),
    ],
    confirm: b("Measure knee flexion and extension range and test quadriceps and dorsiflexor strength.", "Knee flexion aur extension ki range napein aur quadriceps aur dorsiflexor ki taqat test karein."),
    lesson: "/learn/knee-and-patellofemoral-kinesiology", confidence: "low",
  },
};

export function causesFor(faults: string[]): LabCause[] {
  return faults.flatMap((id) => {
    const c = CAUSES[id];
    return c ? [{ fault: c.fault, possible: c.possible, confirm: c.confirm, lesson: c.lesson }] : [];
  });
}
