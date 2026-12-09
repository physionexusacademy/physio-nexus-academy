/** PNA Certified Courses: the public course list (safe for the browser). The answer keys live in exams/ and are only read on the server. */
/** A module is a PNA Teacher lesson (lesson = its slug) or another PNA page (href, for example a Manual Therapy guide). */
export type CourseModule = { title: string; blurb: string; lesson?: string; href?: string };
export type Course = {
  slug: string;
  title: string;
  tagline: string;
  level: string;
  hours: string;
  modules: CourseModule[];
  /** Seconds allowed per question, and the pass mark in percent. The server enforces both. */
  secondsPerQuestion: number;
  passPercent: number;
};

export const SECONDS_PER_QUESTION = 30;
export const PASS_PERCENT = 75;

export const COURSES: Course[] = [
  {
    slug: "clinical-reasoning-soap-notes",
    title: "Clinical Reasoning & SOAP Notes",
    tagline: "Think like an expert, spot red flags early and write notes that show why, not only what.",
    level: "Foundation to intermediate · DPT 3rd year onwards",
    hours: "About 2 hours of lessons + a 20-question timed exam",
    secondsPerQuestion: SECONDS_PER_QUESTION,
    passPercent: PASS_PERCENT,
    modules: [
      { title: "Think like an expert", blurb: "Hypotheses, red flags and the thinking errors that mislead clinicians.", lesson: "clinical-reasoning-thinking-errors" },
      { title: "Which kind of pain is this?", blurb: "Choose treatment by pain mechanism: nociceptive, neuropathic or nociplastic.", lesson: "pain-mechanism-reasoning" },
      { title: "Measure well", blurb: "Reliability, validity, MDC and MCID: know when a change is real.", lesson: "measurement-properties-reliability-validity-mdc" },
      { title: "Read outcome scores properly", blurb: "Floor and ceiling effects and what a change in score really means.", lesson: "interpreting-patient-reported-outcomes" },
      { title: "Write clear SOAP notes", blurb: "Subjective, Objective, Assessment, Plan, plus consent and safe records.", lesson: "clinical-notes-soap-documentation" },
      { title: "Write down your reasoning", blurb: "Notes that show why you chose what you chose.", lesson: "documenting-your-reasoning" },
    ],
  },
  {
    slug: "electrotherapy-physical-agents",
    title: "Electrotherapy & Physical Agents",
    tagline: "Safe, evidence-aware use of ultrasound, interferential, NMES, laser, shockwave, heat and cold.",
    level: "Practical · DPT 3rd year onwards and practising clinicians",
    hours: "11 lessons + a 20-question timed exam",
    secondsPerQuestion: SECONDS_PER_QUESTION,
    passPercent: PASS_PERCENT,
    modules: [
      { title: "Electrical principles", blurb: "Current, frequency, pulse and impedance: the physics every device depends on.", lesson: "electrical-principles" },
      { title: "Contraindications and precautions", blurb: "Screen before any physical agent: when not to treat and when to take extra care.", lesson: "electrotherapy-contraindications-precautions" },
      { title: "Interferential therapy", blurb: "How two medium-frequency currents make a beat frequency, and what the evidence says.", lesson: "interferential-therapy" },
      { title: "Interferential current for pain and swelling", blurb: "Carrier, beat frequency and electrode placement.", lesson: "interferential-current-and-pain-relief" },
      { title: "Muscle stimulation protocols", blurb: "NMES and FES parameters: frequency, pulse, duty cycle and ramps.", lesson: "muscle-stimulation-protocols" },
      { title: "NMES after surgery", blurb: "Beating arthrogenic muscle inhibition around a recovering joint.", lesson: "nmes-muscle-weakness-after-surgery" },
      { title: "Therapeutic ultrasound", blurb: "Physics, parameters and dosage.", lesson: "therapeutic-ultrasound-physics-and-dosage" },
      { title: "Low-level laser", blurb: "Photobiomodulation: wavelength, dose and the biphasic response.", lesson: "low-level-laser-and-photobiomodulation" },
      { title: "Shockwave therapy", blurb: "Focused versus radial ESWT for stubborn tendon problems.", lesson: "extracorporeal-shockwave-therapy" },
      { title: "Heat and cold", blurb: "Hot packs, paraffin, infrared, cryotherapy and contrast baths.", lesson: "hot-packs-paraffin-infrared" },
      { title: "Electrical safety and documentation", blurb: "Safe practice and what to record every time.", lesson: "electrical-safety-and-documentation" },
    ],
  },
  {
    slug: "maitland-joint-mobilisation",
    title: "Maitland Joint Mobilisation",
    tagline: "Grades I to V, irritability and reassessment: the Maitland concept used safely and clearly.",
    level: "Clinical · final year onwards and practising clinicians",
    hours: "10 modules + a 20-question timed exam",
    secondsPerQuestion: SECONDS_PER_QUESTION,
    passPercent: PASS_PERCENT,
    modules: [
      { title: "Maitland concept guide", blurb: "Technique steps and the Maitland way of thinking.", href: "/manual-therapy/maitland-joint-mobilization" },
      { title: "Convex-concave rule", blurb: "Choose the glide direction from joint shape.", lesson: "convex-concave-rule" },
      { title: "Grades I to V", blurb: "Amplitude and position in the range.", lesson: "maitland-grades-and-dosing" },
      { title: "Irritability", blurb: "How gently to start, from three questions.", lesson: "irritability-and-choosing-your-manual-technique" },
      { title: "Spinal assessment (PAIVM and PPIVM)", blurb: "Test segmental movement before you treat.", href: "/manual-therapy/paivm-ppivm-spinal-assessment" },
      { title: "Joint play", blurb: "Mennell's accessory movements.", href: "/manual-therapy/mennell-joint-play" },
      { title: "Kaltenborn and Evjenth", blurb: "Traction grades and the treatment plane.", href: "/manual-therapy/kaltenborn-evjenth-mobilization" },
      { title: "Manual traction", blurb: "Distraction techniques and safety.", href: "/manual-therapy/manual-traction" },
      { title: "Safe mobilisation", blurb: "Screening, consent and the reassessment habit.", lesson: "safe-joint-mobilisation-consent-and-reassessment" },
      { title: "Cervical manipulation safety", blurb: "Screening before any neck technique.", lesson: "cervical-manipulation-safety-screening" },
    ],
  },
  {
    slug: "mulligan-concept",
    title: "Mulligan Concept: MWM, SNAGs and NAGs",
    tagline: "Mobilisation with movement, the PILL rule and spinal and limb techniques with honest evidence.",
    level: "Clinical · final year onwards and practising clinicians",
    hours: "7 modules + a 20-question timed exam",
    secondsPerQuestion: SECONDS_PER_QUESTION,
    passPercent: PASS_PERCENT,
    modules: [
      { title: "Mulligan MWM guide", blurb: "Technique steps for mobilisation with movement.", href: "/manual-therapy/mulligan-mobilization-with-movement" },
      { title: "The Mulligan concept and PILL", blurb: "Glide, move and the pain-free rule.", lesson: "mulligan-concept-pill-response-and-pain-free-rule" },
      { title: "Mulligan SNAGs and NAGs guide", blurb: "Spinal techniques step by step.", href: "/manual-therapy/mulligan-snags-nags" },
      { title: "SNAGs and NAGs for the spine", blurb: "Follow the facet plane safely.", lesson: "mulligan-snags-and-nags-for-the-spine" },
      { title: "Limb techniques and self-treatment", blurb: "Elbow, shoulder, ankle, belts and tape.", lesson: "mulligan-limb-techniques-self-treatment-and-evidence" },
      { title: "Convex-concave rule", blurb: "Joint shape and glide direction.", lesson: "convex-concave-rule" },
      { title: "Safe mobilisation", blurb: "Screening, consent and reassessment.", lesson: "safe-joint-mobilisation-consent-and-reassessment" },
    ],
  },
  {
    slug: "strain-counterstrain-positional-release",
    title: "Strain-Counterstrain & Positional Release",
    tagline: "Tender points, positions of ease and the gentle techniques that sit beside counterstrain.",
    level: "Clinical · final year onwards and practising clinicians",
    hours: "6 modules + a 20-question timed exam",
    secondsPerQuestion: SECONDS_PER_QUESTION,
    passPercent: PASS_PERCENT,
    modules: [
      { title: "Counterstrain basics", blurb: "Find the tender point and the position of comfort.", lesson: "strain-counterstrain-tender-points-and-positions" },
      { title: "Strain-counterstrain guide", blurb: "Technique steps and variations.", href: "/manual-therapy/strain-counterstrain" },
      { title: "Counterstrain in practice", blurb: "Regions, self-treatment and honest evidence.", lesson: "counterstrain-in-practice-neck-back-hip-and-evidence" },
      { title: "Facilitated positional release", blurb: "Add a facilitating load to the position of ease.", href: "/manual-therapy/facilitated-positional-release" },
      { title: "Muscle energy technique", blurb: "Use the patient's own contraction.", lesson: "muscle-energy-technique-mechanics" },
      { title: "Muscle energy technique guide", blurb: "Technique steps and variations.", href: "/manual-therapy/muscle-energy-technique" },
    ],
  },
  {
    slug: "mckenzie-mdt",
    title: "McKenzie Method (MDT)",
    tagline: "Classify by repeated movements, read centralisation, choose exercises and prevent recurrence.",
    level: "Clinical · final year onwards and practising clinicians",
    hours: "7 modules + a 20-question timed exam",
    secondsPerQuestion: SECONDS_PER_QUESTION,
    passPercent: PASS_PERCENT,
    modules: [
      { title: "McKenzie MDT guide", blurb: "Technique steps and the MDT approach.", href: "/manual-therapy/mckenzie-mdt" },
      { title: "Classification and repeated movements", blurb: "Derangement, dysfunction, postural and other.", lesson: "mckenzie-mdt-classification-and-repeated-movements" },
      { title: "Centralisation and progression", blurb: "Read where the pain goes and progress forces.", lesson: "mckenzie-centralisation-peripheralisation-and-progression" },
      { title: "MDT exercises", blurb: "Extension, flexion and correcting a lateral shift.", lesson: "mckenzie-extension-flexion-and-lateral-shift-exercises" },
      { title: "Prevention and the evidence", blurb: "The neck, recurrence and honest evidence.", lesson: "mckenzie-recurrence-prevention-neck-and-honest-evidence" },
      { title: "Cauda equina: urgent referral", blurb: "The red flag you must never miss.", lesson: "cauda-equina-syndrome-recognition-and-urgent-referral" },
      { title: "RehabVerse exercise library", blurb: "See McKenzie-style exercises on the 3D model.", href: "/rehabverse/library" },
    ],
  },
  {
    slug: "dry-needling",
    title: "Dry Needling: Trigger Points, Safety & Practice",
    tagline: "Trigger point assessment, danger zones, hygiene, consent and aftercare, with the evidence stated honestly.",
    level: "Clinical · final year onwards and practising clinicians",
    hours: "7 modules + a 20-question timed exam",
    secondsPerQuestion: SECONDS_PER_QUESTION,
    passPercent: PASS_PERCENT,
    modules: [
      { title: "Mechanisms, evidence and safety", blurb: "What the research says about dry needling.", lesson: "dry-needling-mechanisms-evidence-safety" },
      { title: "Trigger points and assessment", blurb: "What they are and whether to needle.", lesson: "trigger-points-and-assessing-for-dry-needling" },
      { title: "Safe anatomy and pneumothorax", blurb: "Danger zones, depth and direction.", lesson: "dry-needling-safe-anatomy-and-avoiding-pneumothorax" },
      { title: "Hygiene, consent and regulation", blurb: "Clean technique and staying within your licence.", lesson: "dry-needling-technique-hygiene-consent-and-regulation" },
      { title: "After needling", blurb: "Soreness, adverse events and follow-up.", lesson: "after-dry-needling-soreness-adverse-events-and-follow-up" },
      { title: "Trigger point compression guide", blurb: "A non-invasive option to consider first.", href: "/manual-therapy/trigger-point-compression" },
      { title: "Cupping, IASTM and MFR claims audit", blurb: "A critical look at popular hands-on claims.", lesson: "cupping-iastm-myofascial-release-claims-audit" },
    ],
  },
  {
    slug: "cupping-therapy",
    title: "Cupping Therapy for Physiotherapists",
    tagline: "Methods, pressure and dose, skin marks and safety, and what the evidence honestly supports.",
    level: "Practical · clinicians and DPT students",
    hours: "6 modules + a 20-question timed exam",
    secondsPerQuestion: SECONDS_PER_QUESTION,
    passPercent: PASS_PERCENT,
    modules: [
      { title: "Dry cupping guide", blurb: "Technique steps for myofascial decompression.", href: "/manual-therapy/myofascial-decompression-dry-cupping" },
      { title: "Methods, pressure and dosing", blurb: "Static, moving, flash and wet cupping.", lesson: "cupping-therapy-methods-pressure-and-dosing" },
      { title: "Safety, skin marks and contraindications", blurb: "Bruises, burns and infection control.", lesson: "cupping-safety-skin-marks-and-contraindications" },
      { title: "Evidence and honest claims", blurb: "What to tell patients.", lesson: "cupping-evidence-honest-claims-and-clinical-fit" },
      { title: "Claims audit", blurb: "Cupping, IASTM and MFR under scrutiny.", lesson: "cupping-iastm-myofascial-release-claims-audit" },
      { title: "Screening before any physical agent", blurb: "Contraindications and precautions.", lesson: "electrotherapy-contraindications-precautions" },
    ],
  },
  {
    slug: "iastm",
    title: "IASTM: Instrument-Assisted Soft Tissue Mobilisation",
    tagline: "Tools, strokes, angle and pressure, safety, and an honest look at the evidence.",
    level: "Practical · clinicians and DPT students",
    hours: "7 modules + a 20-question timed exam",
    secondsPerQuestion: SECONDS_PER_QUESTION,
    passPercent: PASS_PERCENT,
    modules: [
      { title: "IASTM guide", blurb: "Technique steps with instruments.", href: "/manual-therapy/iastm" },
      { title: "Tools, strokes and technique", blurb: "Angle, pressure and time.", lesson: "iastm-tools-strokes-and-technique" },
      { title: "Safety and bruising", blurb: "Skin care, hygiene and contraindications.", lesson: "iastm-safety-bruising-and-contraindications" },
      { title: "Evidence and clinical reasoning", blurb: "When it makes sense and what to avoid claiming.", lesson: "iastm-evidence-mechanisms-and-clinical-reasoning" },
      { title: "Cyriax deep transverse friction", blurb: "A classic hands-on technique to compare.", href: "/manual-therapy/cyriax-deep-transverse-friction" },
      { title: "Soft tissue mobilisation", blurb: "Core hands-on soft tissue skills.", href: "/manual-therapy/soft-tissue-mobilization" },
      { title: "Claims audit", blurb: "Cupping, IASTM and MFR under scrutiny.", lesson: "cupping-iastm-myofascial-release-claims-audit" },
    ],
  },
  {
    slug: "myofascial-release",
    title: "Myofascial Release & Fascial Techniques",
    tagline: "Fascia, direct and indirect release, scar work and the evidence, without myths.",
    level: "Practical · clinicians and DPT students",
    hours: "7 modules + a 20-question timed exam",
    secondsPerQuestion: SECONDS_PER_QUESTION,
    passPercent: PASS_PERCENT,
    modules: [
      { title: "Myofascial release guide", blurb: "Technique steps and variations.", href: "/manual-therapy/myofascial-release" },
      { title: "Fascia and MFR: what it is and is not", blurb: "Mechanisms and myths.", lesson: "fascia-and-myofascial-release-what-it-is-and-is-not" },
      { title: "Techniques", blurb: "Direct, indirect, cross-hand, skin rolling and scar work.", lesson: "mfr-techniques-direct-indirect-skin-rolling-and-scar-work" },
      { title: "Evidence and using it wisely", blurb: "Claims, evidence and active plans.", lesson: "mfr-evidence-claims-and-using-it-wisely" },
      { title: "Skin and fascia anatomy", blurb: "The tissue you are treating.", lesson: "skin-and-fascia" },
      { title: "Scar mobilisation guide", blurb: "Gentle scar work after healing.", href: "/manual-therapy/scar-mobilization" },
      { title: "Fascial manipulation guide", blurb: "A related fascial approach.", href: "/manual-therapy/fascial-manipulation" },
    ],
  },
  {
    slug: "exercise-therapy-prescription",
    title: "Exercise Therapy & Prescription",
    tagline: "Write the dose, progress it, build strength and control, and make home programmes people actually do.",
    level: "Foundation to clinical · DPT 3rd year onwards",
    hours: "11 modules + a 20-question timed exam",
    secondsPerQuestion: SECONDS_PER_QUESTION,
    passPercent: PASS_PERCENT,
    modules: [
      { title: "FITT-VP and progressive overload", blurb: "Write a dose and progress it.", lesson: "exercise-prescription-fitt-vp-and-progressive-overload" },
      { title: "Strengthening dosage and pain monitoring", blurb: "Reps, sets, load, rest and the pain rule.", lesson: "strength-training-dosage-reps-sets-load-and-pain-monitoring" },
      { title: "Motor control and stability", blurb: "From awareness to function.", lesson: "motor-control-stability-and-functional-progression-exercises" },
      { title: "Mobility, stretching and home programmes", blurb: "Dose a stretch and design for adherence.", lesson: "mobility-stretching-and-home-programme-adherence" },
      { title: "Strength training adaptations", blurb: "What changes in muscle and nerve.", lesson: "strength-training-adaptations" },
      { title: "Aerobic exercise prescription", blurb: "Dose cardio safely.", lesson: "aerobic-exercise-prescription" },
      { title: "Exercise intensity: Borg and talk test", blurb: "Measure effort simply.", lesson: "exercise-intensity-borg-talk-test" },
      { title: "Stretching methods", blurb: "Static, dynamic and PNF stretching.", lesson: "stretching-methods" },
      { title: "Range of motion exercise", blurb: "Active, assisted and passive ROM.", lesson: "range-of-motion-exercise" },
      { title: "Pacing and graded activity", blurb: "Exercise for persistent pain.", lesson: "chronic-pain-pacing-graded-activity" },
      { title: "RehabVerse exercise library", blurb: "See exercises on the 3D model.", href: "/rehabverse/library" },
    ],
  },
];

export const moduleHref = (m: CourseModule) => m.href ?? `/learn/${m.lesson}`;

export const courseBySlug = (slug: string) => COURSES.find((c) => c.slug === slug);

/** Which courses a PNA Teacher lesson belongs to, and its place in each, so the lesson page can say so. */
export function coursesForLesson(lessonSlug: string) {
  const out: { course: Course; index: number }[] = [];
  for (const course of COURSES) {
    const index = course.modules.findIndex((m) => m.lesson === lessonSlug);
    if (index >= 0) out.push({ course, index });
  }
  return out;
}
