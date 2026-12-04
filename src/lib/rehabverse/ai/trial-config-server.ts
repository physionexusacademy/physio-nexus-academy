import "server-only";
import { rpc } from "../api";
import { TRIAL_AI_CONFIG, configHash, registeredProblem, validateAiConfig, type Registered } from "./trial-config";

/**
 * Whether the study AI may run, as far as its configuration is concerned: the code's frozen configuration must be valid (an exact model id, no placeholder, no alias) and must be
 * exactly the version registered in the database. Anything else, including a registry that cannot be read, is a problem, and the gate then refuses every AI call (closed).
 * The registry answer is kept for 30 seconds so a busy chat does not read it on every message.
 */
let cache: { at: number; problem: { reason: string; version: number | null } | null } | null = null;

export async function aiConfigProblem(): Promise<{ reason: string; version: number | null } | null> {
  const version = TRIAL_AI_CONFIG.version;
  const local = validateAiConfig(TRIAL_AI_CONFIG);
  if (local.length) return { reason: local[0], version };
  if (cache && Date.now() - cache.at < 30_000) return cache.problem;
  let problem: { reason: string; version: number | null } | null;
  try {
    const registered = await rpc<Registered>("rehab_ai_config_current");
    const why = await registeredProblem(TRIAL_AI_CONFIG, registered);
    problem = why ? { reason: why, version } : null;
  } catch {
    problem = { reason: "registry_unreadable", version };
  }
  cache = { at: Date.now(), problem };
  return problem;
}

/** The configuration version and hash that every AI turn is stored with. */
export async function aiConfigTrace(): Promise<{ version: number; hash: string }> {
  return { version: TRIAL_AI_CONFIG.version, hash: await configHash(TRIAL_AI_CONFIG) };
}
