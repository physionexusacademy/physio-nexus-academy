/**
 * The frozen AI configuration of the trial: ONE place, versioned, required. (Pure data and checks, no server code, so it is tested in node and printed into TRIAL_CONFIG.md.)
 *
 * Rules:
 *  - the AI runs only with this exact configuration: the provider, the exact model id, the settings and the prompt files below;
 *  - if the model id is the placeholder, an alias (such as "latest") or missing, or the configuration is not the version registered in the database, ALL study AI features switch
 *    off (they fail closed), the therapist workflow carries on, and the event is logged;
 *  - changing anything here after the trial starts means a new version number, a reason, and a new registration (Admin > Research Room > AI configuration);
 *  - `prompts` holds the SHA-256 of every file that decides what the AI is told and what it may say. A check (npm run validate:ai-config) fails when a file changes and its hash here
 *    does not, so a prompt cannot change without a new version.
 */
export const MODEL_ID_PLACEHOLDER = "[MODEL ID: Dr. Raza to supply]";

/** The provider's name as a participant reads it. The consent and chat notices take it from the frozen configuration, so they can never name a provider the trial does not use. */
export const PROVIDER_LABEL: Record<"anthropic" | "groq" | "workers-ai", { en: string; ru: string }> = {
  anthropic: { en: "Claude by Anthropic", ru: "Anthropic ka Claude" },
  groq: { en: "Groq", ru: "Groq" },
  "workers-ai": { en: "Cloudflare AI", ru: "Cloudflare AI" },
};

export type AiPurpose = "intake" | "coach" | "checkin";
export type AiProvider = "anthropic" | "groq" | "workers-ai";
export type PurposeSettings = { maxTokens: number; temperature: number | null; effort: "low" | "medium" | "high" | null; timeoutMs: number };
export type FileRef = { file: string; sha256: string };
export type TrialAiConfig = {
  version: number;
  provider: AiProvider;
  modelId: string;
  settings: Record<AiPurpose, PurposeSettings>;
  /** the files that decide what the AI is told */
  prompts: FileRef[];
  /** the files that decide what the AI may say, and when a conversation must stop */
  guards: FileRef[];
};

/**
 * The AI that can be used in the trial, as named profiles. Changing the AI later (for example adding Claude after starting on Groq) is a one-line change of ACTIVE_AI_PROFILE below,
 * and then the steps in AI_CHANGE_PROCEDURE.md: a NEW version number, a written reason, registration in the Research Room. Until the new version is registered, every study AI
 * feature is off (fails closed). Nothing else in the app knows which provider is used: the model id says it ("claude-..." goes to Anthropic, "groq:..." to Groq, "@cf/..." to Cloudflare).
 * Each profile carries its own settings because the providers differ (Anthropic rejects `temperature`; Groq's default is 0.4, written out here so it is frozen, not implied).
 */
export type AiProfileName = "claude" | "groq";
export const AI_PROFILES: Record<AiProfileName, Pick<TrialAiConfig, "provider" | "modelId" | "settings">> = {
  claude: {
    provider: "anthropic",
    modelId: "claude-haiku-5-5",   // confirmed by the owner 2026-12-04; Anthropic documents every Claude model id as a pinned snapshot (Haiku 5.5: retirement not sooner than 2027-10-07)
    // temperature is null for Anthropic: the provider rejects it, so it is not sent (see src/lib/rehabverse/ai/claude.ts)
    settings: {
      intake: { maxTokens: 380, temperature: null, effort: "medium", timeoutMs: 16000 },
      coach: { maxTokens: 420, temperature: null, effort: "low", timeoutMs: 16000 },
      checkin: { maxTokens: 200, temperature: null, effort: "low", timeoutMs: 12000 },
    },
  },
  groq: {
    provider: "groq",
    // Groq publishes no dated version of this model (only the plain id) and may retire it with notice: see OPEN_ITEMS.md row 1 and AI_CHANGE_PROCEDURE.md
    modelId: "groq:openai/gpt-oss-120b",
    settings: {
      intake: { maxTokens: 380, temperature: 0.4, effort: null, timeoutMs: 16000 },
      coach: { maxTokens: 420, temperature: 0.4, effort: null, timeoutMs: 16000 },
      checkin: { maxTokens: 200, temperature: 0.4, effort: null, timeoutMs: 12000 },
    },
  },
};
/** Which profile the trial runs on: Claude Haiku (owner's decision). The study AI still stays OFF until version 1 is registered in the Research Room: until then the database check says "not_registered". */
export const ACTIVE_AI_PROFILE: AiProfileName = "claude";

export const TRIAL_AI_CONFIG: TrialAiConfig = {
  version: 1,
  ...AI_PROFILES[ACTIVE_AI_PROFILE],
  prompts: [
    { file: "src/lib/rehabverse/ai/prompts.ts", sha256: "0e2248d5461f2020bec05dbf41db3b4d0b855206675103d33d1f9379ff02eaf5" },
    { file: "src/lib/rehabverse/ai/coach-prompts.ts", sha256: "249ea69360f79a2a007cd91209406ebf367c3452422a404073f03bd06c20d278" },
    { file: "src/lib/rehabverse/ai/checkin-prompts.ts", sha256: "c8dee816361fb875082ac88ea7c7624eecff554f31df0c1bc08656535d272e83" },
    { file: "src/lib/rehabverse/ai/questions.ts", sha256: "6d7be20c88e5515d44a74169f2956aed93cb6fece06205d0947e57e9e7d7fa21" },
    { file: "src/lib/rehabverse/ai/notices.ts", sha256: "5bd9273368184ed301442eac2ae910e322020620dcfb035a563a57eba0adbee4" },
  ],
  guards: [
    { file: "src/lib/rehabverse/ai/guard.ts", sha256: "bdf8483092dcad2f5798a47e70aa7211e60902dc5533ca4d883a2d13ad5f3e62" },
    { file: "src/lib/rehabverse/ai/coach-guard.ts", sha256: "f5619936e6e75d77760704ff77bd9db8f571d7376fb2e0af12555381cf95109f" },
    { file: "src/lib/rehabverse/ai/checkin-guard.ts", sha256: "169305fd40a1f72016e1bf069828cf00fecada89784a9b88c7617ef7c51a44a5" },
    { file: "src/lib/rehabverse/ai/safety.ts", sha256: "aca938a059b6c4d3d794c715f611dd06316118f8136850308f125c104129f4a7" },
    { file: "src/lib/rehabverse/ai/coach-safety.ts", sha256: "e53f05c93c039e474e398af68ea60a443d4fbe288fcfd0d9c3751c5025766bc2" },
    { file: "src/lib/rehabverse/ai/women-safety.ts", sha256: "597b75f901b0d9e3396bbf638f1ff5675880f82b86e1f2fb7952e4d1a9f3ffbf" },
    { file: "src/lib/rehabverse/ai/checkin-safety.ts", sha256: "356b16384e36070b436b1fb431f03f5e414650f323e199cf8b0b4e028bd53156" },
  ],
};

const PROVIDER_PREFIX: Record<AiProvider, RegExp> = { anthropic: /^claude-/, groq: /^groq:/, "workers-ai": /^@cf\// };

/** Why a model id cannot be used (null when it is an exact id for the provider). */
export function modelIdProblem(modelId: string, provider: AiProvider): string | null {
  const id = (modelId ?? "").trim();
  if (!id) return "model_missing";
  if (id.startsWith("[") || /placeholder|supply/i.test(id)) return "model_is_placeholder";
  if (/latest|alias|\*/i.test(id)) return "model_is_alias";
  if (!/^[a-z0-9@][a-z0-9._:/@-]{2,80}$/.test(id)) return "model_id_malformed";
  if (!PROVIDER_PREFIX[provider]?.test(id)) return "model_does_not_match_provider";
  return null;
}

/** Every reason this configuration cannot run (empty when it can). */
export function validateAiConfig(cfg: TrialAiConfig): string[] {
  const out: string[] = [];
  if (!Number.isInteger(cfg.version) || cfg.version < 1) out.push("version_invalid");
  if (!(["anthropic", "groq", "workers-ai"] as string[]).includes(cfg.provider)) out.push("provider_invalid");
  else { const p = modelIdProblem(cfg.modelId, cfg.provider); if (p) out.push(p); }
  for (const purpose of ["intake", "coach", "checkin"] as AiPurpose[]) {
    const s = cfg.settings?.[purpose];
    if (!s || !Number.isInteger(s.maxTokens) || s.maxTokens < 50 || s.maxTokens > 2000 || !Number.isInteger(s.timeoutMs) || s.timeoutMs < 3000 || s.timeoutMs > 60000
        || (s.temperature !== null && !(s.temperature >= 0 && s.temperature <= 1))) out.push(`settings_invalid_${purpose}`);
  }
  for (const ref of [...(cfg.prompts ?? []), ...(cfg.guards ?? [])]) if (!/^[0-9a-f]{64}$/.test(ref.sha256)) out.push("file_hash_invalid");
  if (!cfg.prompts?.length) out.push("prompts_missing");
  return [...new Set(out)];
}

/** A stable text form (keys sorted), so the same configuration always gives the same hash. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value as object).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const configHash = (cfg: TrialAiConfig) => sha256Hex(canonicalJson(cfg));

export type Registered = { version: number; config_hash: string; provider: string; model_id: string } | null;

/** Whether the code's configuration is the version that was registered in the database (null: yes). */
export async function registeredProblem(cfg: TrialAiConfig, registered: Registered): Promise<string | null> {
  if (!registered) return "not_registered";
  if (registered.version !== cfg.version) return "version_mismatch";
  if (registered.model_id !== cfg.modelId || registered.provider !== cfg.provider) return "model_mismatch";
  if (registered.config_hash !== (await configHash(cfg))) return "hash_mismatch";
  return null;
}
