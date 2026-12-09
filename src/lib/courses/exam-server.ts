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
  switch (slug) {
    case "clinical-reasoning-soap-notes": return spread((await import("./exams/clinical-reasoning-soap-notes")).questions);
    case "electrotherapy-physical-agents": return spread((await import("./exams/electrotherapy-physical-agents")).questions);
    case "maitland-joint-mobilisation": return spread((await import("./exams/maitland-joint-mobilisation")).questions);
    case "mulligan-concept": return spread((await import("./exams/mulligan-concept")).questions);
    case "strain-counterstrain-positional-release": return spread((await import("./exams/strain-counterstrain")).questions);
    case "mckenzie-mdt": return spread((await import("./exams/mckenzie-mdt")).questions);
    case "dry-needling": return spread((await import("./exams/dry-needling")).questions);
    case "cupping-therapy": return spread((await import("./exams/cupping-therapy")).questions);
    case "iastm": return spread((await import("./exams/iastm")).questions);
    case "myofascial-release": return spread((await import("./exams/myofascial-release")).questions);
    case "exercise-therapy-prescription": return spread((await import("./exams/exercise-therapy-prescription")).questions);
    case "mphil-msk-exam-ais-core-shoulder-spine": return spread((await import("./exams/mphil-exam-ais-core-shoulder-spine")).questions);
    case "mphil-msk-exam-limbs-chronic-pain-osteoporosis": return spread((await import("./exams/mphil-exam-limbs-chronic-pain-osteoporosis")).questions);
    case "mphil-msk-exam-fractures-as-mckenzie": return spread((await import("./exams/mphil-exam-fractures-as-mckenzie")).questions);
    case "mphil-msk-exam-notebook-high-yield": return spread((await import("./exams/mphil-exam-notebook-high-yield")).questions);
    default: return null;
  }
}
