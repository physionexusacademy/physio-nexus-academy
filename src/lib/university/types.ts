/** PNA University (DPT, five years): the curriculum's shape. The data is content/university/curriculum.json, read at build time only (load.ts). */
export type UniTopic = { t: string; lesson?: string; href?: string };
export type UniUnit = { title: string; topics: UniTopic[] };
export type UniCourse = {
  code: string;
  title: string;
  sem: number;
  cr: string;
  kind: string;
  summary: string;
  outcomes: string[];
  texts: string[];
  units: UniUnit[];
};
export type UniYear = { n: number; name: string; tagline: string; colour: string; courses: UniCourse[] };
export type Curriculum = { version: number; school: string; basis: string; years: UniYear[] };

export const courseSlug = (code: string) => code.toLowerCase();
export const roman = (n: number) => ["", "I", "II", "III", "IV", "V"][n] ?? String(n);
