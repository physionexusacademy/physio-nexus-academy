import type { TeacherLessonCard, TeacherPath } from "./types.ts";

/**
 * The PNA Teacher classroom. A student first picks a SUBJECT (like a class on a timetable), then a UNIT inside it, then a TOPIC (one lesson).
 * Every lesson belongs to exactly one subject and one unit: through its `area`, or, for the large Research subject, through the slug lists below.
 * Lessons are never shown as one mixed list.
 */
export type SubjectId =
  | "anatomy-physiology"
  | "foundations"
  | "reasoning"
  | "assessment"
  | "manual"
  | "neuro"
  | "cardio"
  | "modalities"
  | "special"
  | "sports"
  | "imaging"
  | "research"
  | "mphil-msk"
  | "mphil-neuro"
  | "mphil-sdg"
  | "safety"
  | "career";

export type SubjectIcon = "atom" | "brain" | "stethoscope" | "hand" | "activity" | "wind" | "zap" | "baby" | "dumbbell" | "flask" | "microscope" | "siren" | "cap";

export type SubjectUnit = {
  id: string;
  title: string;
  titleUr: string;
  /** Lessons whose area is one of these belong to the unit. */
  areas?: string[];
  /** Or: lessons with these slugs, in this teaching order. */
  slugs?: string[];
};

export type Subject = {
  id: SubjectId;
  title: string;
  titleUr: string;
  tagline: string;
  taglineUr: string;
  icon: SubjectIcon;
  /** Two colours of the subject's glow. */
  glow: [string, string];
  units: SubjectUnit[];
  /** Shown under the subject title when the lessons are based on someone's teaching material. */
  credit?: string;
};

const RESEARCH_THINKING = [
  "why-evidence-based-practice", "why-treatments-seem-to-work", "clinical-question-to-pico", "finding-evidence-fast-pubmed-pedro-cochrane",
  "reading-a-paper-efficiently-spotting-spin", "hierarchy-of-evidence-and-where-it-misleads", "critical-appraisal-in-ten-minutes", "reading-a-randomised-trial",
  "clinical-practice-guidelines-agree-ii", "what-the-evidence-says-myth-busting", "judging-physio-claims-on-social-media",
];
const RESEARCH_DESIGNS = [
  "which-design-answers-which-question", "randomised-trials-for-therapists", "cohort-case-control-cross-sectional", "case-reports-and-case-series-care",
  "single-case-and-n-of-1-trials-in-your-clinic", "qualitative-research-for-therapists", "mixed-methods-research", "surveys-and-questionnaires-done-right",
  "delphi-and-consensus-methods", "diagnostic-accuracy-studies-stard", "prognostic-studies-and-prediction-models", "measurement-properties-reliability-validity-mdc",
  "clinical-audit-and-quality-improvement", "registries-and-routine-outcome-data", "implementation-science-evidence-into-practice",
];
const RESEARCH_NUMBERS = [
  "effect-sizes-confidence-intervals-p-values", "absolute-relative-risk-nnt-nnh", "sample-size-and-power-intuition", "choosing-a-statistical-test",
  "regression-confounders-adjustment", "missing-data-dropouts-and-bias", "subgroups-multiple-testing-p-hacking", "bayesian-thinking-for-clinicians",
  "meta-analysis-forest-plots-heterogeneity", "systematic-and-scoping-reviews-prisma-grade", "interpreting-patient-reported-outcomes",
  "outcome-measures-minimal-important-change", "honest-graphs-for-therapists", "health-economics-for-therapists",
];
const RESEARCH_DOING = [
  "choosing-a-research-question-finer", "writing-a-research-proposal", "research-ethics-for-therapists", "trial-registration-preregistration-open-science",
  "research-data-management-spreadsheets", "reporting-guidelines-map-equator", "describing-interventions-tidier", "writing-imrad-abstract-to-discussion",
  "choosing-a-journal-predatory-peer-review", "posters-and-conference-talks", "thesis-and-supervisor-management", "research-integrity-authorship-misconduct",
  "research-in-low-resource-settings-cbpr", "ai-in-research-verify-every-claim", "becoming-a-clinician-researcher-12-month-plan",
];

export const subjects: Subject[] = [
  {
    id: "anatomy-physiology", title: "Anatomy & Physiology", titleUr: "Anatomy aur Physiology",
    tagline: "The body's structure and how it works: where every physiotherapist begins.", taglineUr: "Jism ki banawat aur yeh kaise kaam karta hai: har physiotherapist yahin se shuru karta hai.",
    icon: "microscope", glow: ["#f1dc9a", "#2ee6d6"],
    units: [
      { id: "anatomy", title: "Human anatomy", titleUr: "Insani anatomy", areas: ["Anatomy"] },
      { id: "physiology", title: "Human physiology", titleUr: "Insani physiology", areas: ["Physiology"] },
      { id: "biochemistry", title: "Biochemistry", titleUr: "Biochemistry", areas: ["Biochemistry"] },
      { id: "pathology", title: "Pathology & microbiology", titleUr: "Pathology aur microbiology", areas: ["Pathology"] },
    ],
  },
  {
    id: "foundations", title: "Movement & Exercise Science", titleUr: "Harkat aur Exercise ki Science",
    tagline: "How the body moves, how tissues heal and how to dose exercise.", taglineUr: "Jism kaise harkat karta hai, tissues kaise theek hote hain aur exercise ki dosage.",
    icon: "atom", glow: ["#2ee6d6", "#3b82f6"],
    units: [
      { id: "movement", title: "Movement science", titleUr: "Harkat ki science", areas: ["Movement Science"] },
      { id: "healing", title: "Tissue healing", titleUr: "Tissue ka theek hona", areas: ["Tissue Healing"] },
      { id: "exercise", title: "Exercise prescription", titleUr: "Exercise ka nuskha", areas: ["Exercise Prescription"] },
    ],
  },
  {
    id: "reasoning", title: "Clinical Reasoning & Pain", titleUr: "Clinical Reasoning aur Dard",
    tagline: "Think like an expert clinician and understand pain.", taglineUr: "Maahir clinician ki tarah sochein aur dard ko samjhein.",
    icon: "brain", glow: ["#8f7cff", "#ec4899"],
    units: [
      { id: "reasoning", title: "Clinical reasoning", titleUr: "Clinical reasoning", areas: ["Clinical Reasoning"] },
      { id: "pain", title: "Pain science", titleUr: "Dard ki science", areas: ["Pain Science"] },
    ],
  },
  {
    id: "assessment", title: "Assessment Skills", titleUr: "Assessment ki Maharat",
    tagline: "Measure, palpate, test and monitor: the hands-on exam.", taglineUr: "Naapna, palpate karna, test karna aur monitor karna: hands-on exam.",
    icon: "stethoscope", glow: ["#38bdf8", "#2ee6d6"],
    units: [
      { id: "measurement", title: "Measurement", titleUr: "Naap tol", areas: ["Skills · Measurement"] },
      { id: "posture", title: "Posture & palpation", titleUr: "Posture aur palpation", areas: ["Skills · Posture & Palpation"] },
      { id: "neuro-exam", title: "Neuro exam", titleUr: "Neuro exam", areas: ["Skills · Neuro Exam"] },
      { id: "vitals", title: "Vitals & monitoring", titleUr: "Vitals aur monitoring", areas: ["Skills · Vitals & Monitoring"] },
      { id: "balance", title: "Balance & function", titleUr: "Balance aur function", areas: ["Skills · Balance & Function"] },
    ],
  },
  {
    id: "manual", title: "Manual Therapy", titleUr: "Manual Therapy",
    tagline: "Joint and soft-tissue techniques, with honest evidence.", taglineUr: "Joint aur soft-tissue techniques, imaandar evidence ke saath.",
    icon: "hand", glow: ["#34d399", "#2ee6d6"],
    units: [
      { id: "principles", title: "Principles", titleUr: "Usool", areas: ["Manual Therapy"] },
      { id: "joint", title: "Joint mobilisation & manipulation", titleUr: "Joint mobilisation aur manipulation", areas: ["Manual Therapy · Joint"] },
      { id: "soft-tissue", title: "Soft-tissue techniques", titleUr: "Soft-tissue techniques", areas: ["Manual Therapy · Soft Tissue"] },
      { id: "world", title: "World approaches", titleUr: "Duniya ke approaches", areas: ["Manual Therapy · World Approaches"] },
    ],
  },
  {
    id: "neuro", title: "Neurology & Neuro-rehab", titleUr: "Neurology aur Neuro-rehab",
    tagline: "Stroke, spinal cord, Parkinson's and motor learning.", taglineUr: "Stroke, spinal cord, Parkinson aur motor learning.",
    icon: "activity", glow: ["#d946ef", "#8f7cff"],
    units: [{ id: "neurology", title: "Neurology", titleUr: "Neurology", areas: ["Neurology"] }],
  },
  {
    id: "cardio", title: "Heart & Lung", titleUr: "Dil aur Phephre",
    tagline: "Breathing, airway clearance and cardiac and pulmonary rehab.", taglineUr: "Saans, airway clearance aur dil aur phephron ki rehab.",
    icon: "wind", glow: ["#22d3ee", "#3b82f6"],
    units: [{ id: "cardiorespiratory", title: "Cardiorespiratory", titleUr: "Cardiorespiratory", areas: ["Cardiorespiratory"] }],
  },
  {
    id: "modalities", title: "Electrotherapy & Treatments", titleUr: "Electrotherapy aur Ilaaj",
    tagline: "Machines and popular treatments: what helps and what does not.", taglineUr: "Machines aur mashhoor ilaaj: kya madad karta hai aur kya nahi.",
    icon: "zap", glow: ["#fbbf24", "#fb923c"],
    units: [
      { id: "electro", title: "Electrotherapy", titleUr: "Electrotherapy", areas: ["Electrotherapy"] },
      { id: "treatments", title: "Popular treatments: the evidence", titleUr: "Mashhoor ilaaj: evidence", areas: ["Treatments & Evidence"] },
    ],
  },
  {
    id: "special", title: "Women, Children & Older Adults", titleUr: "Khawateen, Bachay aur Buzurg",
    tagline: "Pregnancy and the pelvic floor, children's development, and healthy ageing.", taglineUr: "Hamal aur pelvic floor, bachon ki nashonuma, aur sehatmand budhapa.",
    icon: "baby", glow: ["#f472b6", "#a78bfa"],
    units: [
      { id: "womens", title: "Women's health", titleUr: "Khawateen ki sehat", areas: ["Women's Health"] },
      { id: "pelvic", title: "Pelvic health", titleUr: "Pelvic health", areas: ["Pelvic Health"] },
      { id: "paeds", title: "Children", titleUr: "Bachay", areas: ["Paediatrics"] },
      { id: "older", title: "Older adults", titleUr: "Buzurg", areas: ["Geriatrics"] },
    ],
  },
  {
    id: "sports", title: "Sports & Surgery Rehab", titleUr: "Sports aur Surgery ke baad Rehab",
    tagline: "Return to play, and rehab after operations.", taglineUr: "Khel mein wapsi, aur operation ke baad rehab.",
    icon: "dumbbell", glow: ["#34d399", "#22d3ee"],
    units: [
      { id: "sports", title: "Sports & return to play", titleUr: "Sports aur khel mein wapsi", areas: ["Sports & Return to Play"] },
      { id: "postop", title: "After surgery", titleUr: "Surgery ke baad", areas: ["Post-operative Rehab"] },
    ],
  },
  {
    id: "imaging", title: "Scans, ECG & Lab Reports", titleUr: "Scans, ECG aur Lab Reports",
    tagline: "Read X-rays, MRI, ECG strips and blood tests, and know what to do.", taglineUr: "X-ray, MRI, ECG aur blood tests parhein, aur jaanein kya karna hai.",
    icon: "flask", glow: ["#60a5fa", "#2ee6d6"],
    units: [{ id: "imaging", title: "Imaging & reports", titleUr: "Imaging aur reports", areas: ["Imaging & Reports"] }],
  },
  {
    id: "research", title: "Research & Evidence", titleUr: "Research aur Evidence",
    tagline: "From a clinical question to your first published paper.", taglineUr: "Clinical sawal se apne pehle published paper tak.",
    icon: "microscope", glow: ["#a78bfa", "#38bdf8"],
    units: [
      { id: "thinking", title: "Thinking with evidence", titleUr: "Evidence se sochna", slugs: RESEARCH_THINKING },
      { id: "designs", title: "Study designs", titleUr: "Study designs", slugs: RESEARCH_DESIGNS },
      { id: "numbers", title: "Numbers made clear", titleUr: "Numbers ko samajhna", slugs: RESEARCH_NUMBERS },
      { id: "doing", title: "Doing and publishing research", titleUr: "Research karna aur publish karna", slugs: RESEARCH_DOING },
    ],
  },
  {
    id: "mphil-msk", title: "MPhil Musculoskeletal PT", titleUr: "MPhil Musculoskeletal PT",
    tagline: "Postgraduate musculoskeletal physiotherapy, taught step by step: spine trauma, scoliosis and core stability so far, more units coming.", taglineUr: "Postgraduate musculoskeletal physiotherapy, qadam ba qadam: ab tak spine trauma, scoliosis aur core stability, aur units aa rahi hain.",
    icon: "activity", glow: ["#38bdf8", "#a78bfa"],
    credit: "Based on postgraduate lecture material by Asst Prof Ahad Hasan, PT, Faculty of Allied Health Sciences, Ziauddin University (used with permission), expanded and re-explained by PNA.",
    units: [
      { id: "sf-foundations", title: "Foundations: terms, anatomy and stability", titleUr: "Buniyad: terms, anatomy aur stability", slugs: ["spinal-fractures-definitions-epidemiology-and-the-thoracolumbar-junction", "three-column-model-and-spinal-stability", "how-spinal-fractures-happen-injury-mechanisms", "traumatic-vs-fragility-fractures-and-the-five-fracture-types"] },
      { id: "sf-classification", title: "Classification systems", titleUr: "Classification systems", slugs: ["ao-spine-thoracolumbar-type-a-compression-fractures", "ao-spine-type-b-type-c-and-the-n-and-m-modifiers", "tlics-scoring-step-by-step-with-worked-examples", "jefferson-and-hangmans-fractures", "odontoid-fractures-anderson-dalonzo-types-and-management", "ao-spine-subaxial-cervical-classification-and-facet-injuries", "genant-grading-and-the-consequences-of-vertebral-fracture"] },
      { id: "sf-assessment", title: "Assessment, neurology and imaging", titleUr: "Assessment, neurology aur imaging", slugs: ["signs-symptoms-red-flags-and-yellow-flags-of-spinal-fracture", "assessing-a-suspected-spinal-fracture-history-observation-palpation-and-safe-testing", "neurological-exam-cord-conus-and-cauda-equina-after-fracture", "asia-isncsci-step-by-step-sacral-sparing-and-grades-a-to-e", "imaging-after-spinal-trauma-xray-ct-and-mri", "differential-diagnosis-of-vertebral-collapse", "outcome-measures-and-prognosis-after-spinal-fracture"] },
      { id: "sf-management", title: "Medical and surgical management", titleUr: "Medical aur surgical management", slugs: ["bracing-early-mobilisation-and-vertebral-augmentation", "surgical-management-of-spinal-fractures-approaches-and-selection"] },
      { id: "sf-rehab", title: "Rehabilitation", titleUr: "Rehabilitation", slugs: ["spinal-fracture-rehab-reasoning-and-the-first-days", "spinal-fracture-rehab-rom-strength-balance-and-function", "osteoporotic-vertebral-fracture-rehabilitation-five-phases", "post-operative-spinal-fracture-rehab-and-complications", "return-to-work-and-the-home-programme-after-spinal-fracture"] },
      { id: "sf-cases", title: "Problem-based cases", titleUr: "Problem-based cases", slugs: ["pbl-case-lumbar-burst-fracture-ao-spine-and-tlics", "pbl-case-cauda-equina-in-a-fragility-fracture", "pbl-case-putting-it-all-together-in-spinal-fracture-care"] },
      { id: "ais-assessment", title: "Scoliosis (AIS): recognise, examine, image", titleUr: "Scoliosis (AIS): pehchan, examination, imaging", slugs: ["adolescent-idiopathic-scoliosis-what-it-is-types-numbers-and-causes", "examining-a-child-with-scoliosis-adams-test-scoliometer-and-the-xray", "skeletal-maturity-and-the-risser-sign-how-much-growth-is-left", "measuring-the-cobb-angle-step-by-step-and-finding-the-apex"] },
      { id: "ais-lenke", title: "Scoliosis (AIS): Lenke classification", titleUr: "Scoliosis (AIS): Lenke classification", slugs: ["lenke-classification-vocabulary-the-25-degree-rule-and-the-six-types", "lenke-modifiers-csvl-sagittal-profile-and-worked-examples"] },
      { id: "ais-treatment", title: "Scoliosis (AIS): treatment, Schroth and a case", titleUr: "Scoliosis (AIS): treatment, Schroth aur case", slugs: ["choosing-ais-treatment-observation-bracing-surgery-and-the-braist-trial", "physiotherapy-for-ais-goals-evidence-and-the-five-phase-plan", "the-schroth-method-body-blocks-curve-patterns-and-the-five-elements", "running-schroth-sessions-dosage-teaching-tips-and-a-12-week-plan", "pbl-case-a-13-year-old-with-a-28-degree-right-thoracic-curve"] },
      { id: "core-anatomy", title: "Core stability: anatomy and control", titleUr: "Core stability: anatomy aur control", slugs: ["core-stability-the-canister-model-and-the-deep-stabilisers", "global-trunk-muscles-intra-abdominal-pressure-and-spinal-stiffness", "lumbopelvic-control-load-transfer-and-feedforward-activation"] },
      { id: "core-rehab", title: "Core stability: assessment and rehabilitation", titleUr: "Core stability: assessment aur rehabilitation", slugs: ["assessing-core-control-pressure-biofeedback-and-endurance-tests", "drawing-in-versus-bracing-and-static-and-dynamic-stabilisation-exercises", "core-stability-in-function-sport-and-beyond-back-pain-with-reassessment", "pbl-case-core-stability-for-chronic-low-back-pain-in-an-office-worker"] },
      { id: "regions-spine", title: "Regional conditions: spine and pelvis", titleUr: "Regional conditions: spine aur pelvis", slugs: ["upper-cervical-spine-headache-vertebral-artery-screening-and-the-reasoning-framework", "cervico-thoracic-spine-radiculopathy-myofascial-pain-and-thoracic-outlet", "thoraco-lumbar-spine-mechanical-pain-radiculopathy-stenosis-and-spondylolysis", "pelvis-sacroiliac-joint-pubic-symphysis-and-pelvic-girdle-pain"] },
      { id: "regions-shoulder", title: "Regional conditions: shoulder", titleUr: "Regional conditions: shoulder", slugs: ["rotator-cuff-disorders-and-subacromial-pain-syndrome-tests-reasoning-and-treatment", "adhesive-capsulitis-stages-capsular-pattern-and-stage-based-treatment", "glenohumeral-instability-and-slap-labral-lesions-tests-and-rehabilitation", "ac-joint-disorders-and-biceps-tendinopathy-tests-and-graded-return", "neck-or-shoulder-cervical-referred-pain-and-thoracic-outlet-syndrome-in-the-shoulder-clinic"] },
      { id: "regions-elbow-wrist", title: "Regional conditions: elbow and wrist", titleUr: "Regional conditions: elbow aur wrist", slugs: ["elbow-conditions-epicondylalgia-ulnar-neuropathy-olecranon-bursitis-and-osteoarthritis", "wrist-conditions-carpal-tunnel-de-quervain-tfcc-osteoarthritis-and-tendinopathy"] },
      { id: "regions-lower", title: "Regional conditions: hip, knee and ankle", titleUr: "Regional conditions: hip, knee aur ankle", slugs: ["hip-pain-osteoarthritis-fai-gtps-labral-and-referred-causes-with-tests-and-rehab", "knee-pain-patellofemoral-osteoarthritis-patellar-tendinopathy-itbs-and-bursitis", "ankle-conditions-sprains-syndesmosis-achilles-tendon-instability-and-impingement"] },
      { id: "osteoporosis", title: "Osteoporosis", titleUr: "Osteoporosis", slugs: ["osteoporosis-what-it-is-bone-remodelling-type-i-type-ii-and-secondary-causes", "osteoporosis-diagnosis-t-score-dxa-frax-clinical-features-and-why-the-spine-fractures", "physiotherapy-examination-in-osteoporosis-history-posture-strength-balance-and-fall-risk", "osteoporosis-management-four-phases-bone-loading-principles-and-extension-over-flexion", "osteoporosis-falls-prevention-pain-bracing-calcium-and-a-practice-case"] },
      { id: "chronic-oa", title: "Osteoarthritis", titleUr: "Osteoarthritis", slugs: ["osteoarthritis-pathology-risk-factors-presentation-and-assessment-with-outcome-measures", "osteoarthritis-management-education-exercise-manual-therapy-gait-weight-and-joint-replacement"] },
      { id: "chronic-fm", title: "Fibromyalgia", titleUr: "Fibromyalgia", slugs: ["fibromyalgia-central-sensitisation-presentation-diagnostic-criteria-and-assessment", "fibromyalgia-management-graded-exercise-mind-body-pacing-pain-education-and-team-care"] },
      { id: "chronic-mps", title: "Myofascial pain syndrome", titleUr: "Myofascial pain syndrome", slugs: ["myofascial-pain-syndrome-trigger-points-referral-patterns-and-how-to-find-them", "myofascial-pain-treatment-release-needling-exercise-ergonomics-and-preventing-recurrence"] },
      { id: "ankylosing-spondylitis", title: "Ankylosing spondylitis", titleUr: "Ankylosing spondylitis", slugs: ["ankylosing-spondylitis-what-it-is-inflammatory-back-pain-classification-and-imaging", "ankylosing-spondylitis-physical-examination-spinal-metrology-basmi-and-outcome-measures", "ankylosing-spondylitis-physiotherapy-phases-one-to-three-educate-control-the-flare-restore-mobility", "ankylosing-spondylitis-strength-aerobic-fitness-lifelong-self-management-advanced-disease-and-a-case"] },
      { id: "mckenzie", title: "McKenzie concept", titleUr: "McKenzie concept", slugs: ["mckenzie-lumbar-derangement-the-seven-presentations-dosage-and-progression", "mckenzie-examination-techniques-why-extension-fails-sciatica-and-anterior-derangement"] },
    ],
  },
  {
    id: "mphil-neuro", title: "MPhil Neurological PT", titleUr: "MPhil Neurological PT",
    tagline: "Postgraduate neurological physiotherapy, taught step by step: movement neuroscience, motor learning, stroke, Parkinson's, MS and dementia.", taglineUr: "Postgraduate neurological physiotherapy, qadam ba qadam: movement neuroscience, motor learning, stroke, Parkinson, MS aur dementia.",
    icon: "brain", glow: ["#a78bfa", "#2ee6d6"],
    credit: "Based on postgraduate lecture material by Asst Prof Meeran Hasnain, PT (Ziauddin College of Physical Therapy), M Abid Khan, PT and Dr Maira, PT (used with permission), expanded and re-explained by PNA.",
    units: [
      { id: "mn-neuroscience", title: "Movement neuroscience", titleUr: "Movement neuroscience", areas: ["MPhil Neuro · Movement Neuroscience"] },
      { id: "mn-motor", title: "Motor control, learning and plasticity", titleUr: "Motor control, learning aur plasticity", areas: ["MPhil Neuro · Motor Control & Plasticity"] },
      { id: "mn-exam", title: "Examination and outcome tools", titleUr: "Examination aur outcome tools", areas: ["MPhil Neuro · Examination & Outcomes"] },
      { id: "mn-stroke", title: "Stroke and brain injury", titleUr: "Stroke aur brain injury", areas: ["MPhil Neuro · Stroke & TBI"] },
      { id: "mn-tech", title: "Technology in neurorehabilitation", titleUr: "Neurorehabilitation mein technology", areas: ["MPhil Neuro · Technology"] },
      { id: "mn-pd", title: "Parkinson's disease", titleUr: "Parkinson's disease", areas: ["MPhil Neuro · Parkinson's Disease"] },
      { id: "mn-ms", title: "Multiple sclerosis", titleUr: "Multiple sclerosis", areas: ["MPhil Neuro · Multiple Sclerosis"] },
      { id: "mn-dementia", title: "Dementia and epilepsy", titleUr: "Dementia aur epilepsy", areas: ["MPhil Neuro · Dementia & Epilepsy"] },
    ],
  },
  {
    id: "mphil-sdg", title: "MPhil Sustainable Development Goals", titleUr: "MPhil Sustainable Development Goals",
    tagline: "Postgraduate public health, taught step by step: the nine targets of SDG 3, levels of prevention, innovation and AI, global health governance, and pollution and resources.", taglineUr: "Postgraduate public health, qadam ba qadam: SDG 3 ke nau targets, prevention ke levels, innovation aur AI, global health governance, aur pollution aur resources.",
    icon: "activity", glow: ["#2ee6d6", "#38bdf8"],
    credit: "Based on five postgraduate course handouts (SDG 3 targets, levels of prevention, innovation and AI in health, global health governance, pollution and resource depletion), rewritten and expanded as original teaching content by PNA. Pakistan figures come from course slides and the sources named in each lesson: check the original source before citing.",
    units: [
      { id: "sdg-targets", title: "Targets of SDG 3", titleUr: "SDG 3 ke targets", areas: ["MPhil SDG · SDG 3 Targets"] },
      { id: "sdg-prevention", title: "Levels of prevention", titleUr: "Prevention ke levels", areas: ["MPhil SDG · Levels of Prevention"] },
      { id: "sdg-innovation", title: "Innovation, technology and AI", titleUr: "Innovation, technology aur AI", areas: ["MPhil SDG · Innovation and AI"] },
      { id: "sdg-governance", title: "Global health governance and policy", titleUr: "Global health governance aur policy", areas: ["MPhil SDG · Global Health Governance"] },
      { id: "sdg-pollution", title: "Pollution, resources and health", titleUr: "Pollution, resources aur sehat", areas: ["MPhil SDG · Pollution and Resources"] },
    ],
  },
  {
    id: "safety", title: "Medicines, Safety & Emergencies", titleUr: "Dawaiyan, Hifazat aur Emergencies",
    tagline: "What medicines do to rehab, and what to do when a patient is suddenly unwell.", taglineUr: "Dawaiyan rehab par kya asar daalti hain, aur mareez achanak bigre to kya karein.",
    icon: "siren", glow: ["#f87171", "#fbbf24"],
    units: [
      { id: "medicines", title: "Medicines & safety", titleUr: "Dawaiyan aur hifazat", areas: ["Medicines & Safety"] },
      { id: "emergency", title: "Emergency care", titleUr: "Emergency care", areas: ["Emergency Care"] },
    ],
  },
  {
    id: "career", title: "Exams, Career & Culture", titleUr: "Exams, Career aur Culture",
    tagline: "Exam skills, your first job, and care that fits life in Pakistan.", taglineUr: "Exam ki maharat, pehli naukri, aur Pakistan ki zindagi se milti care.",
    icon: "cap", glow: ["#60a5fa", "#8f7cff"],
    units: [
      { id: "exams", title: "Exams & career", titleUr: "Exams aur career", areas: ["Exam & Career"] },
      { id: "professional", title: "Communication, ethics & practice", titleUr: "Communication, ethics aur practice", areas: ["Professional Practice"] },
      { id: "culture", title: "Pakistan & culture", titleUr: "Pakistan aur culture", areas: ["Culture & Context"] },
    ],
  },
];

const RESEARCH_AREA = "Research & Evidence";

/** The subject and unit a lesson sits in. A Research lesson not in any slug list goes to the first Research unit, so no lesson is ever lost. */
export function placeLesson(lesson: Pick<TeacherLessonCard, "slug" | "area">): { subject: Subject; unit: SubjectUnit } | null {
  for (const subject of subjects) {
    for (const unit of subject.units) {
      if (unit.slugs?.includes(lesson.slug)) return { subject, unit };
      if (unit.areas?.includes(lesson.area)) return { subject, unit };
    }
  }
  if (lesson.area === RESEARCH_AREA) {
    const research = subjects.find((s) => s.id === "research")!;
    return { subject: research, unit: research.units[0] };
  }
  return null;
}

export type UnitWithLessons<L> = { unit: SubjectUnit; lessons: L[] };

/** The units of a subject with their lessons, in teaching order (slug lists keep their order; area units keep the lessons' own order). Empty units are left out. */
export function unitsOf<L extends Pick<TeacherLessonCard, "slug" | "area">>(subject: Subject, lessons: L[]): UnitWithLessons<L>[] {
  return subject.units
    .map((unit) => {
      const inUnit = lessons.filter((lesson) => { const place = placeLesson(lesson); return place?.subject.id === subject.id && place.unit.id === unit.id; });
      if (unit.slugs) inUnit.sort((a, b) => { const ia = unit.slugs!.indexOf(a.slug), ib = unit.slugs!.indexOf(b.slug); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib); });
      return { unit, lessons: inUnit };
    })
    .filter((group) => group.lessons.length > 0);
}

export function lessonsOf<L extends Pick<TeacherLessonCard, "slug" | "area">>(subject: Subject, lessons: L[]): L[] {
  return lessons.filter((lesson) => placeLesson(lesson)?.subject.id === subject.id);
}

/** Courses (learning paths) that belong to a subject: most of their steps are lessons of that subject. */
export function pathsOf(subject: Subject, paths: TeacherPath[], lessons: Pick<TeacherLessonCard, "slug" | "area">[]): TeacherPath[] {
  const bySlug = new Map(lessons.map((lesson) => [lesson.slug, lesson]));
  return paths.filter((path) => {
    const steps = path.steps.map((step) => (step.kind === "lesson" ? bySlug.get(step.lesson) : undefined)).filter((x): x is Pick<TeacherLessonCard, "slug" | "area"> => !!x);
    if (!steps.length) return false;
    const counts = new Map<string, number>();
    for (const step of steps) { const id = placeLesson(step)?.subject.id; if (id) counts.set(id, (counts.get(id) ?? 0) + 1); }
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    return top?.[0] === subject.id;
  });
}

export function subjectById(id: string): Subject | undefined {
  return subjects.find((subject) => subject.id === id);
}
