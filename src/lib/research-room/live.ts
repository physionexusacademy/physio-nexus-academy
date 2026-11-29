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
let cache: { at: number; value: LiveStudyRules } | null = null;

export async function liveStudyRules(): Promise<LiveStudyRules> {
  if (cache && Date.now() - cache.at < 60_000) return cache.value;
  let value = NONE;
  try {
    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const { data } = await createAdminClient().from("rehab_studies").select("config").eq("status", "recruiting").limit(1).maybeSingle();
      const config = (data?.config ?? null) as Partial<StudyConfig> | null;
      if (config) value = { recruiting: true, aiModel: config.ai_model?.trim() || null, camera: config.camera === true };
    }
  } catch {
    value = NONE;
  }
  cache = { at: Date.now(), value };
  return value;
}
