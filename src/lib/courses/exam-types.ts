export type ExamQuestion = { q: string; options: [string, string, string, string]; answer: 0 | 1 | 2 | 3; why: string };

/** Compact builder: the right answer comes first, then three wrong ones. The server rotates the options so answers are spread over A-D. */
export const Q = (q: string, right: string, w1: string, w2: string, w3: string, why: string): ExamQuestion => ({ q, options: [right, w1, w2, w3], answer: 0, why });
