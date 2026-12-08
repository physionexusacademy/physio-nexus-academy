/** PNA Certified Courses: the public course list (safe for the browser). The answer keys live in exams/ and are only read on the server. */
export type CourseModule = { title: string; blurb: string; lesson: string };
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
];

export const courseBySlug = (slug: string) => COURSES.find((c) => c.slug === slug);
