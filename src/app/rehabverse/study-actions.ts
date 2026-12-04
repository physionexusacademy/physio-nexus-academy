"use server";

/**
 * The participant's study screen: what applies to them, the study questions that are due, and withdrawal. Nothing here goes through the AI chat, and nothing here tells the
 * participant which group they are in. Every rule (when a question opens, that it is answered once, that a withdrawn participant is asked nothing) is in the database.
 */
import { RehabError, rpc } from "@/lib/rehabverse/api";

export type MyStudy =
  | { in_study: false }
  | { in_study: true; study_code: string; consent_version: string | null; withdrawn_ai: boolean; withdrawn_study: boolean; due: ({ kind: "sus" } | { kind: "outside_ai"; timepoint: "w2" | "w6" | "w12" })[] };
type Result<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };
const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof RehabError ? e.message.replace(/^rehab:\s*/, "") : "failed" });

export async function submitSusAction(answers: number[], language: "en" | "ru"): Promise<Result<{ saved: boolean }>> {
  try {
    const r = await rpc<{ saved: boolean }>("rehab_patient_sus_submit", { p_answers: answers, p_language: language === "ru" ? "ru" : "en" });
    return { ok: true, saved: r.saved };
  } catch (e) { return fail(e); }
}

export async function submitOutsideAiAction(timepoint: "w2" | "w6" | "w12", used: boolean, language: "en" | "ru"): Promise<Result<{ saved: boolean }>> {
  try {
    const r = await rpc<{ saved: boolean }>("rehab_patient_outside_ai_submit", { p_timepoint: timepoint, p_used: used, p_language: language === "ru" ? "ru" : "en" });
    return { ok: true, saved: r.saved };
  } catch (e) { return fail(e); }
}

export async function withdrawAction(scope: "ai_only" | "study", reason: string): Promise<Result> {
  try {
    await rpc("rehab_patient_withdraw", { p_scope: scope, p_reason: String(reason ?? "").trim().slice(0, 500) || null });
    return { ok: true };
  } catch (e) { return fail(e); }
}
