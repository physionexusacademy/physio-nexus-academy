/** One finished result from a Body Lab tool, kept small (text and numbers only, no pictures) so a person can pick which results go into one PDF. */
export type Bi = { en: string; ur: string };
export type LabToolId = "posture" | "gait" | "movement" | "rom" | "tests" | "manual";

export type LabMetric = { label: Bi; value: string; margin?: string; note?: Bi };
export type LabCause = { fault: Bi; possible: Bi[]; confirm: Bi; lesson?: string };

export type LabSection = {
  id: string;
  tool: LabToolId;
  at: string; // ISO date
  title: Bi;
  summary: Bi[];
  metrics: LabMetric[];
  causes?: LabCause[];
};

export const TOOL_NAMES: Record<LabToolId, Bi> = {
  posture: { en: "Posture scan", ur: "Posture scan" },
  gait: { en: "Gait check", ur: "Chaal ka jaiza" },
  movement: { en: "Movement screen", ur: "Harkat ka jaiza" },
  rom: { en: "Range of motion", ur: "Joint ki range" },
  tests: { en: "Special-test coach", ur: "Special test coach" },
  manual: { en: "Manual therapy practice", ur: "Manual therapy practice" },
};

export const isBi = (v: unknown): v is Bi => !!v && typeof (v as Bi).en === "string" && typeof (v as Bi).ur === "string";
export const isSection = (v: unknown): v is LabSection => {
  const s = v as LabSection;
  return !!s && typeof s.id === "string" && typeof s.at === "string" && s.tool in TOOL_NAMES && isBi(s.title) && Array.isArray(s.summary) && s.summary.every(isBi) && Array.isArray(s.metrics) && s.metrics.every((m) => isBi(m.label) && typeof m.value === "string");
};
