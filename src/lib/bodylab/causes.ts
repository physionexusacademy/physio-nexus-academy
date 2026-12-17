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
  squatShallow: {
    fault: b("The squat stays shallow (the hips do not go down far)", "Squat gehra nahi hota (hips zyada neeche nahi jate)"),
    possible: [
      b("Limited ankle dorsiflexion (stiff calf or ankle joint)", "Ankle dorsiflexion ki kami (akri hui pindli ya ankle joint)"),
      b("Stiff hips, or a hip joint that pinches at the front", "Akre hips, ya hip joint jo aage se chubhta hai"),
      b("Pain or fear of bending the knees, or weak quadriceps", "Knees mudne se dard ya dar, ya kamzor quadriceps"),
      b("Limited thoracic or shoulder mobility when arms are overhead", "Arms oopar hone par thoracic ya kandhe ki mobility ki kami"),
    ],
    confirm: b("Weight-bearing lunge test for ankle range, hip flexion range, and a pain check at the bottom.", "Ankle range ke liye weight-bearing lunge test, hip flexion range, aur neeche dard ka check."),
    lesson: "/learn/ankle-and-foot-kinesiology", confidence: "low",
  },
  kneeValgus: {
    fault: b("The knees drift inward during the squat", "Squat mein knees andar ki taraf jate hain"),
    possible: [
      b("Weak or late hip abductors and external rotators (gluteus medius and maximus)", "Kamzor ya dair se active hone wale hip abductors aur external rotators (gluteus medius aur maximus)"),
      b("Limited ankle dorsiflexion, so the knee falls inward to go lower", "Ankle dorsiflexion ki kami jis ki wajah se knee andar girta hai"),
      b("Foot pronation (flat foot) or tight adductors", "Foot pronation (flat foot) ya tight adductors"),
      b("Learned movement habit with poor control", "Seekhi hui aadat jis mein control kamzor hai"),
    ],
    confirm: b("Single-leg squat and step-down, gluteal strength testing, and an ankle lunge test.", "Single-leg squat aur step-down, gluteal strength test, aur ankle lunge test."),
    lesson: "/learn/patellofemoral-pain-assessment-and-management", confidence: "moderate",
  },
  hipShift: {
    fault: b("The hips shift to one side at the bottom of the squat", "Squat ke neeche hips aik taraf shift ho jate hain"),
    possible: [
      b("Pain or stiffness in the hip, knee or ankle on the side the body moves away from", "Jis taraf se jism hat raha hai us taraf hip, knee ya ankle ka dard ya akrahat"),
      b("Weakness on one side, so the stronger side takes more load", "Aik taraf ki kamzori, is liye mazboot taraf zyada bojh uthati hai"),
      b("Different ankle or hip range between the two sides", "Dono taraf ankle ya hip ki range ka farq"),
      b("Poor trunk and pelvic control", "Trunk aur pelvis ka kamzor control"),
    ],
    confirm: b("Compare hip, knee and ankle range and strength of both legs, and ask about pain.", "Dono taangon ke hip, knee aur ankle ki range aur taqat ka muqabla karein, aur dard poochein."),
    lesson: "/learn/lumbopelvic-control-load-transfer-and-feedforward-activation", confidence: "low",
  },
  squatShoulderTilt: {
    fault: b("One shoulder sits lower than the other during the squat", "Squat mein aik kandha dusre se neecha rehta hai"),
    possible: [
      b("A side-bend or hip shift of the trunk", "Trunk ka side-bend ya hip shift"),
      b("Tight shoulder or chest muscles on one side", "Aik taraf kandhe ya seene ke muscles ki akrahat"),
      b("Camera not level", "Camera ka seedha na hona"),
    ],
    confirm: b("Repeat with the camera level, then compare shoulder range of motion.", "Camera seedha rakh kar dobara karein, phir kandhe ki range ka muqabla karein."),
    lesson: "/learn/shoulder-complex-kinesiology", confidence: "low",
  },
  squatLean: {
    fault: b("The trunk leans far forward in the squat", "Squat mein trunk bohat aage jhukta hai"),
    possible: [
      b("Limited ankle dorsiflexion, so the body tips forward to keep balance", "Ankle dorsiflexion ki kami, balance ke liye jism aage jhukta hai"),
      b("Weak quadriceps or a tight hip, so the hips load more than the knees", "Kamzor quadriceps ya tight hip, is liye bojh knees ke bajaye hips par"),
      b("Weak back extensors or a long torso compared with the legs", "Kamzor back extensors ya taangon ke muqable lamba trunk"),
    ],
    confirm: b("Weight-bearing lunge test, quadriceps strength, and try a heel lift under the heels.", "Weight-bearing lunge test, quadriceps ki taqat, aur edi ke neeche heel lift laga kar dekhein."),
    lesson: "/learn/hip-kinesiology", confidence: "low",
  },
  holdShort: {
    fault: b("The single-leg stance could not be held for long", "Ek taang par khade hona der tak nahi ho saka"),
    possible: [
      b("Reduced balance control or ankle and hip stability", "Balance ya ankle aur hip stability ki kami"),
      b("Weak gluteal or calf muscles on the stance leg", "Stance wali taang ke gluteal ya pindli ke muscles ki kamzori"),
      b("Pain, fear of falling, or age-related balance change", "Dard, girne ka dar, ya umar ke sath balance ki tabdeeli"),
    ],
    confirm: b("Repeat each side with eyes open, then timed up-and-go and strength tests of the stance leg.", "Har taraf aankhein khuli rakh kar dobara karein, phir timed up-and-go aur stance wali taang ki taqat ke tests."),
    lesson: "/learn/ageing-balance-and-gait", confidence: "low",
  },
  pelvicDrop: {
    fault: b("The pelvis drops on the lifted-foot side during single-leg stance", "Ek taang par khade hone mein utha hua paon wali taraf pelvis gir jata hai"),
    possible: [
      b("Weak or tired gluteus medius on the stance leg (a Trendelenburg-type sign)", "Stance wali taang ka kamzor ya thaka hua gluteus medius (Trendelenburg jaisa ishara)"),
      b("Hip pain or an unstable hip on the stance side", "Stance wali taraf hip ka dard ya ghair-mustahkam hip"),
      b("Weak trunk side muscles or poor control", "Trunk ki side ke kamzor muscles ya kamzor control"),
    ],
    confirm: b("Trendelenburg test and manual muscle testing of gluteus medius.", "Trendelenburg test aur gluteus medius ka manual muscle test."),
    lesson: "/learn/mmt-lower-limb-gluteals", confidence: "moderate",
  },
  stanceSway: {
    fault: b("The trunk sways a lot over the standing leg", "Khade hue taang ke oopar trunk bohat hilta hai"),
    possible: [
      b("Compensation for weak hip abductors, leaning over the stance leg", "Kamzor hip abductors ki compensation, stance wali taang ki taraf jhukna"),
      b("Poor balance reactions", "Balance ke reactions ki kami"),
      b("Pain on the stance side", "Stance wali taraf dard"),
    ],
    confirm: b("Timed single-leg stance with the arms folded, and gluteus medius strength.", "Arms fold karke waqt ke sath ek taang par khade hona, aur gluteus medius ki taqat."),
    lesson: "/learn/gluteal-muscles-and-their-roles", confidence: "low",
  },
  rom_knee: {
    fault: b("Knee bending is less than the usual range", "Knee ka mudna aam range se kam hai"),
    possible: [
      b("Joint swelling or pain limiting the bend", "Soojan ya dard jo mudne ko rokta hai"),
      b("Tight quadriceps or a stiff joint capsule", "Tight quadriceps ya akra hua joint capsule"),
      b("Recent surgery or injury, or osteoarthritis", "Haal ka operation ya chot, ya osteoarthritis"),
      b("Camera angle: the side view must be exactly side-on", "Camera angle: side view bilkul side se hona chahiye"),
    ],
    confirm: b("Measure with a goniometer, note the end-feel, and compare with the other knee.", "Goniometer se napein, end-feel note karein, aur doosre knee se muqabla karein."),
    lesson: "/learn/goniometry-lower-limb", confidence: "low",
  },
  rom_elbow: {
    fault: b("Elbow bending is less than the usual range", "Kohni ka mudna aam range se kam hai"),
    possible: [
      b("Pain, swelling or a stiff joint after injury", "Chot ke baad dard, soojan ya akra hua joint"),
      b("Tight triceps or scar tissue around the elbow", "Tight triceps ya kohni ke gird scar tissue"),
      b("Camera angle: the arm must move in the picture's plane", "Camera angle: bazoo picture ke plane mein hilna chahiye"),
    ],
    confirm: b("Goniometry of elbow flexion and a check of the end-feel on both arms.", "Elbow flexion ki goniometry aur dono bazuon ka end-feel check."),
    lesson: "/learn/goniometry-upper-limb", confidence: "low",
  },
  rom_shoulderAbd: {
    fault: b("Raising the arm out to the side is less than the usual range", "Bazoo side se oopar uthana aam range se kam hai"),
    possible: [
      b("Shoulder pain or rotator cuff irritation limiting the lift", "Kandhe ka dard ya rotator cuff ki jalan jo uthne ko rokti hai"),
      b("A stiff shoulder capsule (for example a frozen shoulder pattern)", "Akra hua shoulder capsule (maslan frozen shoulder ka pattern)"),
      b("Weak scapular or cuff muscles, or poor shoulder blade movement", "Kamzor scapular ya cuff muscles, ya shoulder blade ki kam harkat"),
      b("Leaning the trunk to the side to cheat the lift", "Lift ke liye trunk ko side mein jhukana"),
    ],
    confirm: b("Active and passive range, capsular pattern, painful arc, and scapular movement.", "Active aur passive range, capsular pattern, painful arc, aur scapula ki harkat."),
    lesson: "/learn/shoulder-complex-kinesiology", confidence: "low",
  },
  rom_shoulderFlex: {
    fault: b("Raising the arm forward is less than the usual range", "Bazoo aage se oopar uthana aam range se kam hai"),
    possible: [
      b("Shoulder pain, stiffness or a tight capsule", "Kandhe ka dard, akrahat ya tight capsule"),
      b("Tight latissimus dorsi or pectoral muscles", "Tight latissimus dorsi ya seene ke muscles"),
      b("Poor shoulder blade rhythm", "Shoulder blade ki kamzor rhythm"),
      b("Arching the lower back to look higher", "Zyada oopar dikhane ke liye kamar ko arch karna"),
    ],
    confirm: b("Compare active and passive flexion and watch the scapulohumeral rhythm.", "Active aur passive flexion ka muqabla karein aur scapulohumeral rhythm dekhein."),
    lesson: "/learn/scapulohumeral-rhythm", confidence: "low",
  },
  rom_hip: {
    fault: b("Hip bending is less than the usual range", "Hip ka mudna aam range se kam hai"),
    possible: [
      b("Hip joint stiffness or pain at the front of the hip", "Hip joint ki akrahat ya hip ke aage dard"),
      b("Tight gluteal or hamstring muscles resisting the movement", "Tight gluteal ya hamstring muscles jo harkat ko rokte hain"),
      b("Pelvis or lower back moving instead of the hip", "Hip ke bajaye pelvis ya kamar ka hilna"),
    ],
    confirm: b("Goniometry of hip flexion with the pelvis held still, and the end-feel.", "Pelvis ko saakin rakh kar hip flexion ki goniometry, aur end-feel."),
    lesson: "/learn/hip-kinesiology", confidence: "low",
  },
  rom_trunk: {
    fault: b("Side-bending of the trunk is less than the usual range", "Trunk ka side mein jhukna aam range se kam hai"),
    possible: [
      b("Stiffness of the spine or ribcage, or one-sided muscle tightness", "Reedh ya pasliyon ki akrahat, ya aik taraf ke muscles ki tightness"),
      b("Pain on bending to that side", "Us taraf jhukne par dard"),
      b("Camera not level or the person leaning forward", "Camera ka seedha na hona ya shakhs ka aage jhukna"),
    ],
    confirm: b("Compare left and right side-bend, and check the lumbar spine movement.", "Dayen aur bayen side-bend ka muqabla karein aur lumbar spine ki harkat check karein."),
    lesson: "/learn/spine-kinesiology", confidence: "low",
  },
};

export function causesFor(faults: string[]): LabCause[] {
  return faults.flatMap((id) => {
    const c = CAUSES[id];
    return c ? [{ fault: c.fault, possible: c.possible, confirm: c.confirm, lesson: c.lesson }] : [];
  });
}
