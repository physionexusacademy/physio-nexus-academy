/**
 * The PNA campus map — one source of truth for every place a learner or
 * patient can go. Used by the header wings, the mobile menu, the command
 * palette (Ctrl/⌘+K), the homepage search and the footer directory.
 */

export type AcademyIcon =
  | "teacher" | "library" | "hand" | "injury" | "plan" | "tests" | "atlas" | "book"
  | "trophy" | "arena" | "cases" | "cards" | "registry" | "laugh"
  | "care" | "calendar" | "home" | "symptoms" | "calculator" | "pin"
  | "workshop" | "archive" | "research" | "people" | "founder" | "info" | "certificate" | "star" | "faq" | "contact"
  | "lesson" | "skills" | "patient";

export type AcademyPlace = {
  label: string;
  href: string;
  description: string;
  icon: AcademyIcon;
  /** Extra words people type when looking for this place. */
  keywords?: string;
  /** Hidden until the section is published. */
  requiresAtlas?: boolean;
};

export type AcademyWing = {
  id: "learn" | "practise" | "clinic" | "academy";
  label: string;
  tagline: string;
  intro: string;
  places: AcademyPlace[];
};

export const academyWings: AcademyWing[] = [
  {
    id: "learn",
    label: "Learn",
    tagline: "Understand it deeply",
    intro: "Step-by-step lessons, clinical guides and reference libraries — explained simply, in English or Roman Urdu.",
    places: [
      { label: "PNA Academia", href: "/academia", description: "DPT Year 1 to 5: every core course, outlined and taught", icon: "teacher", keywords: "academia university dpt year 1 2 3 4 5 syllabus curriculum semester course outline anatomy physiology kinesiology biochemistry biomechanics pathology pharmacology medicine surgery radiology electrotherapy msk neuro cardiopulmonary paediatric sports geriatric research" },
      { label: "PNA Teacher", href: "/learn", description: "Hard concepts, step by step, with checks", icon: "teacher", keywords: "lessons course learn teach roman urdu paths beginner" },
      { label: "Manual Therapy", href: "/manual-therapy", description: "35 techniques: hands, dosage, safety", icon: "hand", keywords: "maitland mulligan mckenzie kaltenborn met mobilization manipulation" },
      { label: "Conditions & Treatment", href: "/conditions", description: "68 conditions from the book, assessment to treatment, A to N", icon: "plan", keywords: "injuries conditions treatment plans back pain knee shoulder stroke protocol management rehab exercises knowledge articles" },
      { label: "Special Tests", href: "/msk-special-tests", description: "How to perform and interpret", icon: "tests", keywords: "orthopedic tests sensitivity specificity" },
      { label: "Clinical Visual Atlas", href: "/clinical-visual-atlas", description: "Anatomy & pathology visuals", icon: "atlas", keywords: "anatomy images 3d", requiresAtlas: true },
      { label: "Books & Resources", href: "/resources", description: "Books, PDFs and study material", icon: "book", keywords: "books pdf notes" },
    ],
  },
  {
    id: "practise",
    label: "Practise",
    tagline: "Train your clinical brain",
    intro: "Daily questions, patient cases and spaced review — so knowledge turns into confident decisions.",
    places: [
      { label: "Clinical Skills Lab", href: "/skills", description: "MMT, goniometry, neuro exam & more — 3D demos and OSCE practice", icon: "skills", keywords: "skills lab practical osce mmt manual muscle testing goniometry rom dermatomes myotomes reflexes nerves tone spasticity ashworth muscle length vitals blood pressure posture balance berg tug palpation landmarks measurement" },
      { label: "Mystery Patient", href: "/mystery", description: "A new case every day: read the clues, guess the diagnosis, share your score", icon: "patient", keywords: "mystery patient daily game guess diagnosis wordle clues quiz streak whatsapp fun" },
      { label: "PNA Games", href: "/games", description: "Nerve Runner, Neuro Exam, Muscle Snap, Special Test Master, Clinic Tycoon, Chain Reaction and Disease Boss Battle: arcade learning games with leaderboards", icon: "trophy", keywords: "games arcade nerve runner neuro exam reflexes dermatomes myotomes disease boss battle cards fun play leaderboard quiz nerves supply" },
      { label: "Body Lab", href: "/body-lab", description: "Phone-camera posture, gait, squat, range-of-motion and special-test coach, with a PDF of the results you choose", icon: "symptoms", keywords: "body lab gait analysis squat screen range of motion goniometer special test coach manual therapy practice camera pdf report" },
      { label: "Virtual Patient", href: "/virtual-patient", description: "Examine a 3D patient, diagnose, get an OSCE score", icon: "patient", keywords: "virtual patient 3d patient simulator simulation osce examine examination case history goniometer mmt reflexes sensation palpation special tests" },
      { label: "Daily Challenge", href: "/daily-challenge", description: "5 timed questions + leaderboard", icon: "trophy", keywords: "quiz mcq daily weekly leaderboard exam test" },
      { label: "Weekly Leagues", href: "/leagues", description: "Earn XP, climb seven tiers from Bronze to Diamond", icon: "trophy", keywords: "leagues weekly league tier rank xp compete bronze silver gold diamond" },
      { label: "Exercise Builder", href: "/exercise-builder", description: "Build a printable home programme in English or Roman Urdu", icon: "plan", keywords: "exercise programme builder home exercise print whatsapp prescription sets reps patient handout" },
      { label: "DHA / SCFHS Exam Prep", href: "/exam-prep", description: "524-question bank, timed 150-question mocks, a lesson for every weak concept", icon: "trophy", keywords: "dha scfhs prometric gulf licensing license exam question bank mcq mock saudi dubai prep practice weak concepts" },
      { label: "Mock Exam", href: "/mock-exam", description: "Timed topic-wise exams with weak-topic revision", icon: "trophy", keywords: "mock exam test mcq timed practice revision weak topics score" },
      { label: "Study Plan", href: "/study-plan", description: "A day-by-day plan from your goal and your time", icon: "plan", keywords: "study plan schedule timetable goal weeks revision dpt exam licensing" },
      { label: "Flashcard Review", href: "/learn/review", description: "Spaced repetition for every lesson", icon: "cards", keywords: "flashcards revision srs viva" },
    ],
  },
  {
    id: "clinic",
    label: "Clinic",
    tagline: "Care for patients",
    intro: "Physiotherapy appointments, home visits and simple guidance to understand your condition.",
    places: [
      { label: "RehabVerse", href: "/rehabverse", description: "Guided 3D rehab: approved programme, daily feedback, virtual physio guide", icon: "patient", keywords: "rehabverse rehab rehabilitation home exercise programme 3d exercises virtual physio guide daily feedback roman urdu physiotherapy recovery" },
      { label: "RehabVerse for Women", href: "/healthacon", description: "Pelvic floor, postnatal and pregnancy rehab at home, therapist-led with AI help", icon: "patient", keywords: "women female pelvic floor kegel postnatal pregnancy ai telerehab healthacon" },
      { label: "Patient Services", href: "/patient-services", description: "What we treat and how", icon: "care", keywords: "physiotherapy treatment patient" },
      { label: "Patient Handouts", href: "/handouts", description: "Printable advice sheets in English and Roman Urdu", icon: "care", keywords: "handouts leaflets printable exercises patient advice pdf urdu back pain knee replacement falls pelvic floor" },
      { label: "Book Appointment", href: "/appointment", description: "Request a consultation", icon: "calendar", keywords: "booking consult session appointment" },
      { label: "Home Visit", href: "/home-visit", description: "Physiotherapy at your home", icon: "home", keywords: "home visit ghar" },
      { label: "Symptom Checker", href: "/symptom-checker", description: "Screen patterns and red flags", icon: "symptoms", keywords: "pain checker symptoms" },
      { label: "Health & Posture Tools", href: "/health-calculators", description: "Posture screen and 3D scan, BMI and clinical calculators", icon: "calculator", keywords: "calculator posture screen scan skeleton camera bmi heart rate zones one rep max waist hip ratio karvonen outcome change" },
      { label: "Home-Visit Cities", href: "/locations", description: "34 cities across Pakistan", icon: "pin", keywords: "location city cities karachi hyderabad lahore islamabad rawalpindi peshawar quetta sukkur larkana nawabshah multan faisalabad home visit near me" },
    ],
  },
  {
    id: "academy",
    label: "Academy",
    tagline: "Grow with PNA",
    intro: "Hands-on CPD workshops, research support and the people behind Physio Nexus Academy.",
    places: [
      { label: "Workshops & CPD", href: "/workshops", description: "Upcoming hands-on training", icon: "workshop", keywords: "workshop cpd training register" },
      { label: "Training Archive", href: "/training", description: "Past workshops & internships", icon: "archive", keywords: "past training internship" },
      { label: "Research Support", href: "/research", description: "Methods, writing and evidence", icon: "research", keywords: "research thesis" },
      { label: "About PNA", href: "/about", description: "Mission and approach", icon: "info", keywords: "about mission" },
      { label: "Verify Certificate", href: "/verify", description: "Check a PNA certificate", icon: "certificate", keywords: "verify certificate" },
      { label: "FAQ", href: "/faq", description: "Common questions answered", icon: "faq", keywords: "questions help" },
      { label: "Contact", href: "/contact", description: "WhatsApp, email and address", icon: "contact", keywords: "contact phone whatsapp email address" },
    ],
  },
];

/**
 * Places kept out of the menu to keep it short (they are one click away on a hub page) but still found by search and the command palette.
 * wing: the menu wing that lights up when one of these pages is open.
 */
export const searchOnlyPlaces: { wing: AcademyWing["id"]; place: AcademyPlace }[] = [
  { wing: "clinic", place: { label: "Clinical Calculators", href: "/health-calculators/clinical", description: "Heart rate zones, one-rep max, waist-hip ratio, outcome change", icon: "calculator", keywords: "calculator karvonen heart rate zones one rep max 1rm waist hip ratio bmr calories minimal important change" } },
  { wing: "practise", place: { label: "Full Posture Scan (3D)", href: "/health-calculators/posture/scan", description: "Front, side, back and forward bend with your phone, on an illustrative 3D skeleton", icon: "symptoms", keywords: "posture scan 3d skeleton four views front side back forward bend camera screen" } },
  { wing: "learn", place: { label: "3D Body Explorer", href: "/anatomy-explorer", description: "Turn a whole 3D body, peel bones, muscles, tendons, nerves and arteries, and tap a part for its problems and treatment", icon: "symptoms", keywords: "3d body explorer anatomy bones muscles tendons ligaments nerves arteries layers isolate rotate conditions treatment" } },
  { wing: "clinic", place: { label: "BMI Calculator", href: "/health-calculators/bmi", description: "Quick BMI with age-aware notes", icon: "calculator", keywords: "bmi health calculator weight" } },
  { wing: "clinic", place: { label: "Karachi", href: "/locations/karachi", description: "Home visits & workshops", icon: "pin", keywords: "karachi location" } },
  { wing: "clinic", place: { label: "Hyderabad", href: "/locations/hyderabad", description: "Home visits & workshops", icon: "pin", keywords: "hyderabad location" } },
  { wing: "academy", place: { label: "Founder", href: "/founder", description: "Dr. Sajjad Raza PT", icon: "founder", keywords: "dr sajjad raza founder" } },
];

/** Popular lessons surfaced in search before the learner types anything specific. */
export const popularLessons: AcademyPlace[] = [
  { label: "Convex–Concave Rule", href: "/learn/convex-concave-rule", description: "PNA Teacher · 10 min", icon: "lesson", keywords: "arthrokinematics glide roll" },
  { label: "Red Flags — When NOT to Treat", href: "/learn/red-flags-screening", description: "PNA Teacher · 11 min", icon: "lesson", keywords: "red flags cauda equina screening" },
  { label: "Dermatomes, Myotomes & Reflexes", href: "/learn/dermatomes-myotomes-reflexes", description: "PNA Teacher · 12 min", icon: "lesson", keywords: "neuro screen dermatome myotome reflex" },
  { label: "Maitland Grades", href: "/learn/maitland-grades", description: "PNA Teacher lesson", icon: "lesson", keywords: "maitland grades mobilization" },
  { label: "Gait Cycle Made Easy", href: "/learn/gait-cycle", description: "PNA Teacher · 11 min", icon: "lesson", keywords: "gait stance swing" },
  { label: "Exercise Dosage (FITT & RPE)", href: "/learn/exercise-dosage", description: "PNA Teacher lesson", icon: "lesson", keywords: "fitt rpe sets reps dosage" },
];

/** Each Skills Lab skill, so search and the command palette can jump straight to it. */
export const skillPlaces: AcademyPlace[] = [
  { label: "Manual Muscle Testing (MMT)", href: "/skills/manual-muscle-testing", description: "Skills Lab · grades 0–5, 46 tests", icon: "skills", keywords: "mmt muscle strength grading oxford daniels kendall" },
  { label: "Special Tests — Upper & Lower Limb", href: "/skills/special-tests", description: "Skills Lab · 55 tests, shoulder to ankle", icon: "skills", keywords: "special tests orthopaedic shoulder elbow wrist hip knee ankle lachman mcmurray neer hawkins phalen thompson ottawa fadir faber trendelenburg" },
  { label: "Goniometry", href: "/skills/goniometry", description: "Skills Lab · ROM measurement", icon: "skills", keywords: "rom range of motion goniometer measurement joint angle" },
  { label: "Dermatomes & Sensory Testing", href: "/skills/dermatomes", description: "Skills Lab · key sensory points", icon: "skills", keywords: "dermatome sensation light touch pinprick asia isncsci" },
  { label: "Myotomes", href: "/skills/myotomes", description: "Skills Lab · root motor testing", icon: "skills", keywords: "myotome root weakness key muscles asia" },
  { label: "Reflexes & UMN Signs", href: "/skills/reflexes", description: "Skills Lab · DTRs, Babinski, Hoffmann", icon: "skills", keywords: "reflex deep tendon babinski hoffmann clonus umn lmn" },
  { label: "Peripheral Nerve Examination", href: "/skills/peripheral-nerves", description: "Skills Lab · nerves & neurodynamics", icon: "skills", keywords: "peripheral nerve median ulnar radial fibular sciatic ulnt slr slump" },
  { label: "Tone & Coordination", href: "/skills/tone-coordination", description: "Skills Lab · MAS, Tardieu, cerebellar", icon: "skills", keywords: "tone spasticity rigidity ashworth tardieu coordination cerebellar ataxia" },
  { label: "Muscle Length Testing", href: "/skills/muscle-length", description: "Skills Lab · Thomas, Ober, SLR", icon: "skills", keywords: "muscle length tightness flexibility thomas ober ely slr hamstring" },
  { label: "Vital Signs & Exercise Monitoring", href: "/skills/vital-signs", description: "Skills Lab · BP, HR, SpO₂, RPE", icon: "skills", keywords: "vitals vital signs blood pressure heart rate pulse spo2 rpe borg karvonen" },
  { label: "Posture Assessment", href: "/skills/posture", description: "Skills Lab · plumb line & deviations", icon: "skills", keywords: "posture plumb line kyphosis lordosis scoliosis flat foot" },
  { label: "Balance & Functional Tests", href: "/skills/balance-function", description: "Skills Lab · Berg, TUG, gait speed", icon: "skills", keywords: "balance berg tug falls gait speed 6mwt dgi fga sit to stand" },
  { label: "Limb & Body Measurements", href: "/skills/limb-measurements", description: "Skills Lab · leg length, girth, Schober", icon: "skills", keywords: "leg length girth circumference swelling oedema schober chest expansion grip" },
  { label: "Surface Anatomy & Palpation", href: "/skills/palpation", description: "Skills Lab · landmarks & pulses", icon: "skills", keywords: "palpation surface anatomy landmarks bony pulses ottawa" },
];

export function visibleWings(atlasPublished: boolean): AcademyWing[] {
  return academyWings.map((wing) => ({
    ...wing,
    places: wing.places.filter((place) => atlasPublished || !place.requiresAtlas),
  }));
}

export function wingForPath(pathname: string): AcademyWing["id"] | null {
  if (!pathname || pathname === "/") return null;
  let best: { id: AcademyWing["id"]; length: number } | null = null;
  const entries = [...academyWings.flatMap((wing) => wing.places.map((place) => ({ id: wing.id, place }))), ...searchOnlyPlaces.map(({ wing, place }) => ({ id: wing, place }))];
  for (const { id, place } of entries) {
    const base = place.href.replace(/\/bmi$/, "");
    if ((pathname === base || pathname.startsWith(base + "/")) && (!best || base.length > best.length)) {
      best = { id, length: base.length };
    }
  }
  return best?.id ?? null;
}

export type AcademySearchHit = AcademyPlace & { wing: string };

/** Small, forgiving search over the campus map (whole words and prefixes). */
export function searchAcademy(query: string, atlasPublished = true, limit = 8, extraText?: (place: AcademyPlace) => string): AcademySearchHit[] {
  const words = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 1);
  const all: AcademySearchHit[] = [
    ...visibleWings(atlasPublished).flatMap((wing) => wing.places.map((place) => ({ ...place, wing: wing.label }))),
    ...popularLessons.map((place) => ({ ...place, wing: "Lesson" })),
    ...skillPlaces.map((place) => ({ ...place, wing: "Skills Lab" })),
    ...searchOnlyPlaces.map(({ wing, place }) => ({ ...place, wing: academyWings.find((w) => w.id === wing)?.label ?? "" })),
  ];
  if (!words.length) return [];
  return all
    .map((place) => {
      const extra = (extraText?.(place) ?? "").toLowerCase();
      const title = `${place.label.toLowerCase()} ${extra}`;
      const haystack = `${title} ${place.description.toLowerCase()} ${place.keywords ?? ""}`;
      let score = 0;
      for (const word of words) {
        if (new RegExp(`\\b${word}`).test(title)) score += 3;
        else if (new RegExp(`\\b${word}`).test(haystack)) score += 1;
        else return { place, score: -1 };
      }
      return { place, score };
    })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((hit) => hit.place);
}
