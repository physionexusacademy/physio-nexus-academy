/**
 * The frozen AI configuration in the code:
 *   node --experimental-strip-types scripts/validate-ai-config.ts
 */
import crypto from "node:crypto";
import fs from "node:fs";
import { AI_PROFILES, ACTIVE_AI_PROFILE, TRIAL_AI_CONFIG as C, MODEL_ID_PLACEHOLDER, modelIdProblem, validateAiConfig, configHash, canonicalJson, registeredProblem, type TrialAiConfig } from "../src/lib/rehabverse/ai/trial-config.ts";
import { execFileSync } from "node:child_process";

let checks = 0;
const failures: string[] = [];
const ok = (c: unknown, m: string) => { checks += 1; if (!c) failures.push(m); };
const read = (f: string) => fs.readFileSync(f, "utf8");
const withModel = (modelId: string, provider: TrialAiConfig["provider"] = "anthropic"): TrialAiConfig => ({ ...C, modelId, provider });

/* model ids */
ok(modelIdProblem(MODEL_ID_PLACEHOLDER, "anthropic") === "model_is_placeholder", "the placeholder is refused");
for (const bad of ["", "   ", "latest", "claude-latest", "claude-sonnet-latest", "claude-*", "sonnet", "claude-alias-x", "[MODEL ID]", "gpt-4o"]) ok(modelIdProblem(bad, "anthropic") !== null, `refused: "${bad}"`);
ok(modelIdProblem("claude-test-model-20260101", "anthropic") === null, "an exact id is accepted");
ok(modelIdProblem("claude-test-model-20260101", "groq") === "model_does_not_match_provider", "an id of another provider is refused");
ok(modelIdProblem("@cf/meta/llama-3.1-8b-instruct", "workers-ai") === null, "an exact Workers AI id is accepted");

/* the shipped configuration fails closed until the owner supplies an id */
ok(C.modelId === "claude-haiku-5-5" && C.provider === "anthropic", "the shipped configuration is Claude Haiku 5.5 (the owner confirmed this exact id)");
ok(validateAiConfig(C).length === 0, "the shipped configuration is valid as a configuration");
ok((await registeredProblem(C, null)) === "not_registered", "but it cannot run until version 1 is registered in the database (fails closed)");
ok(validateAiConfig({ ...C, modelId: MODEL_ID_PLACEHOLDER }).includes("model_is_placeholder"), "a placeholder id would still be refused");
ok(validateAiConfig(withModel("claude-test-model-20260101")).length === 0, "with an exact id the configuration is valid");
ok(validateAiConfig({ ...withModel("claude-test-model-20260101"), settings: { ...C.settings, coach: { ...C.settings.coach, maxTokens: 5 } } }).includes("settings_invalid_coach"), "bad settings are refused");
ok(validateAiConfig({ ...withModel("claude-test-model-20260101"), version: 0 }).includes("version_invalid"), "version 0 is refused");

/* hashes */
const sha = (f: string) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
for (const r of [...C.prompts, ...C.guards]) ok(sha(r.file) === r.sha256, `${r.file}: the file is unchanged since the configuration was frozen (if you changed it on purpose: new version, then scripts/ai-config-hashes.ts --write)`);
const a = await configHash(withModel("claude-test-model-20260101"));
ok(/^[0-9a-f]{64}$/.test(a) && a === (await configHash(withModel("claude-test-model-20260101"))), "the configuration hash is stable");
ok(a !== (await configHash(withModel("claude-test-model-20260102"))), "another model id gives another hash");
ok(canonicalJson({ b: 1, a: [2, { d: 1, c: 2 }] }) === '{"a":[2,{"c":2,"d":1}],"b":1}', "canonical form sorts keys");

/* registration check */
const good = withModel("claude-test-model-20260101");
const reg = { version: 1, config_hash: await configHash(good), provider: "anthropic", model_id: "claude-test-model-20260101" };
ok((await registeredProblem(good, reg)) === null, "a registered identical configuration passes");
ok((await registeredProblem(good, null)) === "not_registered", "no registration refuses");
ok((await registeredProblem(good, { ...reg, version: 2 })) === "version_mismatch", "another version refuses");
ok((await registeredProblem(good, { ...reg, model_id: "claude-other-1" })) === "model_mismatch", "another model refuses");
ok((await registeredProblem(good, { ...reg, config_hash: "0".repeat(64) })) === "hash_mismatch", "another hash refuses");
ok((await registeredProblem({ ...good, settings: { ...good.settings, intake: { ...good.settings.intake, maxTokens: 381 } } }, reg)) === "hash_mismatch", "a changed setting refuses until re-registered");

/* switching the AI later: profiles */
ok(ACTIVE_AI_PROFILE === "claude" && C.provider === AI_PROFILES[ACTIVE_AI_PROFILE].provider && C.modelId === AI_PROFILES[ACTIVE_AI_PROFILE].modelId, "the shipped configuration is the active profile (Claude Haiku; not registered yet: study AI off)");
for (const [name, prof] of Object.entries(AI_PROFILES)) {
  const asConfig = { ...C, ...prof } as TrialAiConfig;
  const id = prof.modelId;
  ok(validateAiConfig({ ...asConfig, modelId: id }).length === 0, `profile ${name}: valid once it has an exact id`);
  ok(modelIdProblem(id, prof.provider) === null, `profile ${name}: its id matches its provider`);
}
ok(validateAiConfig({ ...C, ...AI_PROFILES.groq }).length === 0, "the Groq profile is complete as shipped (an inactive option, ready to switch on)");
ok((await configHash({ ...C, ...AI_PROFILES.groq })) !== (await configHash(C)), "switching the profile gives another hash, so it needs a new registration");
ok(AI_PROFILES.claude.settings.coach.temperature === null && AI_PROFILES.groq.settings.coach.temperature === 0.4, "Anthropic sends no temperature; Groq's 0.4 is written out, not implied");
ok(/AI_CHANGE_PROCEDURE/.test(read("src/lib/rehabverse/ai/trial-config.ts")) && fs.existsSync("AI_CHANGE_PROCEDURE.md"), "the change procedure is written down");
const mdl = read("src/lib/rehabverse/ai/model.ts");
ok(/isClaudeModel\(model\)/.test(mdl) && /isGroqModel\(model\)/.test(mdl), "callChat routes by the model id: Claude, Groq and Workers AI are all reachable from the frozen path");

/* wiring */
const model = read("src/lib/rehabverse/ai/model.ts");
const purposeBlock = model.slice(model.indexOf("if (options.purpose)"));
ok(/aiConfigProblem|validateAiConfig/.test(purposeBlock.slice(0, 900)) && /return null/.test(purposeBlock.slice(0, 1200)), "callChat with a purpose returns nothing when the configuration is invalid");
const actions = read("src/app/rehabverse/ai-actions.ts");
for (const p of ["intake", "coach", "checkin"]) ok(actions.includes(`frozenCall("${p}")`), `${p}: runs on the frozen configuration`);
ok((actions.match(/p_config_version: trace\.version, p_config_hash: trace\.hash/g) ?? []).length === 3, "all three chats store the configuration version and hash with every turn");
ok(!/callChat\((?![^)]*purpose)/.test(actions.replace(/frozenCall[\s\S]*?\n}\n/, "")), "no study chat calls the model without the frozen purpose");
ok(read("src/lib/rehabverse/ai-gate.ts").includes("aiConfigProblem"), "the gate asks for the configuration check");
ok(/aiConfigProblem/.test(read("src/lib/rehabverse/ai-access.ts")), "the screen-drawing check also needs a valid configuration");

/* the generated document is current */
try { execFileSync("node", ["--experimental-strip-types", "scripts/print-trial-config.ts", "--check"], { stdio: "pipe" }); ok(true, ""); }
catch { ok(false, "TRIAL_CONFIG.md is out of date (run scripts/print-trial-config.ts)"); }

if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log(`AI configuration: ${checks} checks passed (exact model id required, placeholder and aliases refused, file hashes pinned, registration must match, every chat frozen).`);
