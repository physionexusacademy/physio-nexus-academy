/**
 * Licensing-exam question bank (Gulf / SCFHS / DHA style). Questions are ORIGINAL (written for PNA from standard textbook physiotherapy knowledge); nothing is copied or recalled
 * from any real exam. Authoring: src/lib/qbank/questions/<section>.ts; `npm run build:qbank` writes public/qbank/*.json (static, not in the Worker).
 * Keep imports relative (no "@/") so the build script can load these files with plain Node.
 */
export type SectionId = "kin" | "anat" | "cdm" | "agents" | "ther" | "special" | "cardio" | "sports" | "neuro" | "msk";

/** The right answer first, then three wrong ones; the build rotates them so the answer is spread over A-D. */
export type QDraft = { topic: string; q: string; right: string; wrong: [string, string, string]; why: string; lesson?: string[] };

/** Compact builder used by every questions file. */
export const Q = (topic: string, q: string, right: string, w1: string, w2: string, w3: string, why: string, lesson?: string[]): QDraft => ({ topic, q, right, wrong: [w1, w2, w3], why, lesson });

/** What the page loads (short keys keep the files small). */
export type QItem = { id: string; t: string; q: string; o: [string, string, string, string]; a: 0 | 1 | 2 | 3; w: string; l: Array<[string, string]> };
