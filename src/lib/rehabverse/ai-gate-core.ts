/**
 * The one gate every AI call goes through (pure logic, so it is tested in node; `ai-gate.ts` binds it to the real server).
 *
 * The gate never takes the group from the browser. It asks the database, which reads the participant's LOCKED allocation, and it fails CLOSED: any doubt (the global kill
 * switch, a missing or changed AI configuration, a database that does not answer) refuses the call. A refusal by the database is logged there with the participant code, the
 * endpoint and the time; the other refusals are logged here through `rehab_ai_log_event`. No message text is ever logged.
 */
export type AiFeature = "intake" | "coach" | "checkin" | "camera" | "public_assistant" | "staff_polish" | "selftest";

export type GateOutcome =
  | { allowed: true; patientId: string | null; participantCode: string | null; inStudy: boolean }
  | { allowed: false; why: "kill_switch" | "config" | "refused" | "error" };

export type GateDeps = {
  rpc: <T>(name: string, args?: Record<string, unknown>) => Promise<T>;
  /** true when the global kill switch (REHAB_AI_ENABLED=0) is on */
  killSwitchOn: () => boolean;
  /** null when the frozen AI configuration is valid and matches the registered version, else a short reason */
  configProblem: () => Promise<{ reason: string; version: number | null } | null>;
};

type DbAnswer = { allowed?: boolean; patient_id?: string; participant_code?: string; in_study?: boolean };

/** The study AI features need a valid frozen configuration; the public assistant and the staff self-test are not part of the frozen study layer. */
const NEEDS_CONFIG: AiFeature[] = ["intake", "coach", "checkin", "camera", "staff_polish"];

export async function runGate(feature: AiFeature, endpoint: string, deps: GateDeps, options: { patientId?: string } = {}): Promise<GateOutcome> {
  const note = async (kind: "kill_switch" | "config", reason: string, version: number | null) => {
    try { await deps.rpc("rehab_ai_log_event", { p_kind: kind, p_feature: feature, p_endpoint: endpoint, p_reason: reason, p_config_version: version }); } catch { /* the refusal stands even if the note cannot be written */ }
  };
  if (feature !== "public_assistant" && feature !== "selftest" && deps.killSwitchOn()) {
    await note("kill_switch", "global_kill_switch", null);
    return { allowed: false, why: "kill_switch" };
  }
  if (NEEDS_CONFIG.includes(feature)) {
    const problem = await deps.configProblem();
    if (problem) {
      await note("config", problem.reason, problem.version);
      return { allowed: false, why: "config" };
    }
  }
  try {
    const answer = await deps.rpc<DbAnswer>("rehab_ai_gate", { p_feature: feature, p_endpoint: endpoint, ...(options.patientId ? { p_patient_id: options.patientId } : {}) });
    if (answer?.allowed === true) {
      return { allowed: true, patientId: answer.patient_id ?? null, participantCode: answer.participant_code ?? null, inStudy: answer.in_study === true };
    }
  } catch {
    return { allowed: false, why: "error" };   // the database did not answer: closed
  }
  return { allowed: false, why: "refused" };
}
