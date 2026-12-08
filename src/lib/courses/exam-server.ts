import type { ExamQuestion } from "./exam-types";

/** Rotates each question's options by a fixed, question-specific amount so the right answers are spread over A-D (not guessable by position). */
function spread(qs: ExamQuestion[]): ExamQuestion[] {
  return qs.map((e, i) => {
    const shift = (i * 3 + 1) % 4;
    const options = e.options.map((_, k) => e.options[(k - shift + 4) % 4]) as ExamQuestion["options"];
    return { ...e, options, answer: ((e.answer + shift) % 4) as ExamQuestion["answer"] };
  });
}

/** Loads a course's answer key on the server only. */
export async function loadExam(slug: string): Promise<ExamQuestion[] | null> {
  if (slug === "clinical-reasoning-soap-notes") return spread((await import("./exams/clinical-reasoning-soap-notes")).questions);
  return null;
}
