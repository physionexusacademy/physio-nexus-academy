import type { TeacherGoal, TeacherProfile, TeacherStage } from "./types.ts";

/** Small, data-free helpers for choosing a learning path. Safe to import from client components. */
const pathByStage: Record<TeacherStage, string> = {
  "year1-2": "movement-science-foundations",
  "year3-4": "clinical-reasoning-starter",
  "final-intern": "safe-assessment-essentials",
  graduate: "manual-therapy-starter",
};

const pathByGoal: Partial<Record<TeacherGoal, string>> = {
  clinic: "assessment-mastery",
  manual: "manual-therapy-starter",
};

/** The path PNA Teacher recommends for a learner's stage and goal. */
export function recommendPathSlug(profile: Pick<TeacherProfile, "stage" | "goal">): string {
  if (profile.goal === "exams") {
    return profile.stage === "year1-2" ? "movement-science-foundations" : "clinical-reasoning-starter";
  }
  return pathByGoal[profile.goal] ?? pathByStage[profile.stage];
}

/** How many steps to suggest per day for the learner's chosen time. */
export function stepsPerDay(minutes: TeacherProfile["minutes"]): number {
  return minutes >= 30 ? 3 : minutes >= 15 ? 2 : 1;
}
