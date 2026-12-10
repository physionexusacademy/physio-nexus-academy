import { readStaticJson } from "@/lib/static-json";
import type { ExamQuestion } from "./exam-types";

/** Rotates each question's options by a fixed, question-specific amount so the right answers are spread over A-D (not guessable by position). */
function spread(qs: ExamQuestion[]): ExamQuestion[] {
  return qs.map((e, i) => {
    const shift = (i * 3 + 1) % 4;
    const options = e.options.map((_, k) => e.options[(k - shift + 4) % 4]) as ExamQuestion["options"];
    return { ...e, options, answer: ((e.answer + shift) % 4) as ExamQuestion["answer"] };
  });
}

/**
 * Loads a course's answer key on the server only. The keys are NOT in the Worker bundle: they are static files in public/exam-data/ (written by
 * scripts/build-exam-data.ts) that the server reads through the ASSETS binding, and the Worker refuses outside requests for that folder.
 */
export async function loadExam(slug: string): Promise<ExamQuestion[] | null> {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  const questions = await readStaticJson<ExamQuestion[]>(`/exam-data/${slug}.json`);
  return questions && questions.length ? spread(questions) : null;
}
