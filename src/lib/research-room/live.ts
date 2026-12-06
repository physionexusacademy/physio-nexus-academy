import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { StudyConfig } from "./types.ts";

/**
 * The pilot settings of the study that is recruiting now, for the patient-side code (AI chats and the camera).
 * Read with the service role because patients cannot read study records; only two harmless settings leave this file.
 * Cached for a minute per worker; with no recruiting study (or on any error) nothing changes: no model lock, camera as before.
 */
export type LiveStudyRules = { recruiting: boolean; aiModel: string | null; camera: boolean };
const NONE: LiveStudyRules = { recruiting: false, aiModel: null, camera: true };
type Base = LiveStudyRules & { paused: boolean };
let cache: { at: number; value: Base } | null = null;

/**
 * Research mode (admin switch): while it is OFF the study is paused, and a person who is NOT enrolled gets the normal rules (camera as usual, no study checks).
 * An enrolled participant ALWAYS keeps the study rules, so pass the signed-in patient's id wherever it is known. The locked AI model stays in force for
 * everyone while a study is recruiting (it only pins the model; it never changes who may use an AI, which the database gate decides).
 * If the switch cannot be read (for example its migration is not applied yet) research mode counts as ON.
 */
export async function liveStudyRules(patientId?: string): Promise<LiveStudyRules> {
  const base = await readBase();
  if (!base.paused) return base;
  const locked = { ...NONE, aiModel: base.aiModel };
  if (!patientId) return locked;
  try {
    const { data } = await createAdminClient().from("rehab_study_allocations").select("patient_id").eq("patient_id", patientId).limit(1).maybeSingle();
    return data ? base : locked; // enrolled: study rules; not enrolled: normal rules
  } catch {
    return base; // cannot tell: keep the stricter study rules
  }
}

async function readBase(): Promise<Base> {
  if (cache && Date.now() - cache.at < 60_000) return cache.value;
  let value: Base = { ...NONE, paused: false };
  try {
    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const admin = createAdminClient();
      const { data } = await admin.from("rehab_studies").select("config").eq("status", "recruiting").limit(1).maybeSingle();
      const config = (data?.config ?? null) as Partial<StudyConfig> | null;
      if (config) {
        const mode = await admin.from("rehab_research_mode").select("is_on").maybeSingle();
        value = { recruiting: true, aiModel: config.ai_model?.trim() || null, camera: config.camera === true, paused: mode.data?.is_on === false };
      }
    }
  } catch {
    value = { ...NONE, paused: false };
  }
  cache = { at: Date.now(), value };
  return value;
}
