"use server";

/**
 * The key holder's export. The key holder is a person outside the clinic and outside the analysis: the database checks that on every call. The rows carry the group only as
 * X or Y; the file that says which letter is which arm is a separate download.
 */
import { RehabError, rpc } from "@/lib/rehabverse/api";

export type KeyholderExport = {
  study: string; generated_at: string;
  rows: Record<string, string | number | boolean | null>[];
  summary: Record<string, string | number | null>[];
  therapist_sus: { therapist: string; sus: number }[];
  key: { X: "ai" | "no_ai"; Y: "ai" | "no_ai" };
};
type Result = { ok: true; data: KeyholderExport } | { ok: false; error: string };

export async function keyholderExportAction(swap: boolean): Promise<Result> {
  try { return { ok: true, data: await rpc<KeyholderExport>("rehab_keyholder_export", { p_swap: swap === true }) }; }
  catch (e) { return { ok: false, error: e instanceof RehabError ? e.message.replace(/^rehab:\s*/, "") : "failed" }; }
}
