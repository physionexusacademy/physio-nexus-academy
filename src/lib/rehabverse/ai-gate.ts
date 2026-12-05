import "server-only";
import { cookies } from "next/headers";
import { rpc } from "./api";
import { runGate, type AiFeature, type GateOutcome } from "./ai-gate-core";
import { aiGloballyEnabled } from "./ai-access";
import { aiConfigProblem } from "./ai/trial-config-server";

export type { AiFeature, GateOutcome };

/**
 * The one server-side gate for every AI call in the platform: the study AI features, the clinician's "polish" button, the public site assistant and the admin self-test.
 * Call it FIRST, before anything that can reach a model, and stop if it says no. See `ai-gate-core.ts` for the rules and `AI_PATHS` in TRIAL_CONFIG.md for every caller.
 */
export async function gateAi(feature: AiFeature, endpoint: string, options: { patientId?: string } = {}): Promise<GateOutcome> {
  // An anonymous visitor of the public assistant has no account to look up: skip the database round trip (a signed-in visitor still goes through it).
  if (feature === "public_assistant") {
    const jar = await cookies();
    const signedIn = jar.getAll().some((c) => /^sb-.*auth-token/.test(c.name));
    if (!signedIn) return { allowed: true, patientId: null, participantCode: null, inStudy: false };
  }
  const outcome = await runGate(feature, endpoint, { rpc, killSwitchOn: () => !aiGloballyEnabled(), configProblem: aiConfigProblem }, options);
  // A left-over sign-in cookie that no longer works makes the call fail as an anonymous one: with no signed-in person there is no participant to protect, so the visitor passes.
  if (feature === "public_assistant" && !outcome.allowed && outcome.why === "error") {
    const { createClient } = await import("@/lib/supabase/server");
    const { data } = await (await createClient()).auth.getUser();
    if (!data?.user) return { allowed: true, patientId: null, participantCode: null, inStudy: false };
  }
  return outcome;
}

/** The model did not answer (or answered nothing usable) and the scripted conversation carried on: recorded for the audit, with no message text. */
export async function logAiProviderFailure(feature: AiFeature, endpoint: string, configVersion: number | null): Promise<void> {
  try { await rpc("rehab_ai_log_event", { p_kind: "provider_fail", p_feature: feature, p_endpoint: endpoint, p_reason: "no_model_answer", p_config_version: configVersion }); } catch { /* the conversation is not held up by the note */ }
}
