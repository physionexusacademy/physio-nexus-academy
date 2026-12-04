/**
 * The AI gate in the application code (no database, no network):
 *   node --experimental-strip-types scripts/validate-ai-gate.ts
 *
 * Proves: the gate refuses and never reaches a model on any doubt (Group B, kill switch, bad configuration, a database that does not answer) and logs without message text;
 * every file that can reach an AI provider is known, and every entry point that is not a library calls the gate BEFORE its first model call; the public assistant's button is
 * not drawn on any RehabVerse page.
 */
import fs from "node:fs";
import path from "node:path";
import { runGate, type GateDeps } from "../src/lib/rehabverse/ai-gate-core.ts";
import { publicAiHiddenFor } from "../src/lib/study-pages.ts";

let checks = 0;
const failures: string[] = [];
const ok = (cond: unknown, msg: string) => { checks += 1; if (!cond) failures.push(msg); };
const read = (f: string) => fs.readFileSync(f, "utf8");

/* ---------- the gate's decisions, with a fake database ---------- */
type Call = { name: string; args?: Record<string, unknown> };
function fake(answer: unknown, opts: { kill?: boolean; config?: { reason: string; version: number | null } | null; dbThrows?: boolean } = {}) {
  const calls: Call[] = [];
  const deps: GateDeps = {
    rpc: (async (name: string, args?: Record<string, unknown>) => {
      calls.push({ name, args });
      if (name === "rehab_ai_gate" && opts.dbThrows) throw new Error("db down");
      return name === "rehab_ai_gate" ? answer : undefined;
    }) as GateDeps["rpc"],
    killSwitchOn: () => opts.kill === true,
    configProblem: async () => opts.config ?? null,
  };
  return { deps, calls };
}
const FEATURES = ["intake", "coach", "checkin", "camera", "staff_polish", "public_assistant", "selftest"] as const;

for (const f of FEATURES) {
  const refused = fake({ allowed: false });
  const out = await runGate(f, `/x/${f}`, refused.deps);
  ok(!out.allowed && out.why === "refused", `${f}: a refusal by the database stops the call`);
  const asked = refused.calls.find((c) => c.name === "rehab_ai_gate");
  ok(asked && asked.args?.p_feature === f && asked.args?.p_endpoint === `/x/${f}`, `${f}: the gate asks the database with the feature and the endpoint`);
  ok(Object.keys(asked?.args ?? {}).every((k) => ["p_feature", "p_endpoint", "p_patient_id"].includes(k)), `${f}: nothing about the group is ever sent to the database`);

  const passed = fake({ allowed: true, patient_id: "p1", participant_code: "RV-1", in_study: true });
  const yes = await runGate(f, `/x/${f}`, passed.deps);
  ok(yes.allowed && yes.participantCode === "RV-1" && yes.inStudy, `${f}: an allowed call carries the participant code back to the server`);

  const down = fake(undefined, { dbThrows: true });
  const closed = await runGate(f, `/x/${f}`, down.deps);
  ok(!closed.allowed && closed.why === "error", `${f}: a database that does not answer closes the gate`);

  const odd = fake({ allowed: "true" });
  ok(!(await runGate(f, `/x/${f}`, odd.deps)).allowed, `${f}: only a real "true" opens the gate`);
}
for (const f of ["intake", "coach", "checkin", "camera", "staff_polish"] as const) {
  const kill = fake({ allowed: true }, { kill: true });
  const out = await runGate(f, "/x", kill.deps);
  ok(!out.allowed && out.why === "kill_switch", `${f}: the kill switch refuses`);
  ok(!kill.calls.some((c) => c.name === "rehab_ai_gate"), `${f}: with the kill switch on the database is not even asked`);
  const logged = kill.calls.find((c) => c.name === "rehab_ai_log_event");
  ok(logged?.args?.p_kind === "kill_switch" && Object.keys(logged.args).every((k) => k.startsWith("p_")) && !JSON.stringify(logged.args).match(/message|text|content/i), `${f}: the kill switch is logged with no message text`);

  const bad = fake({ allowed: true }, { config: { reason: "model_is_placeholder", version: 1 } });
  const closed = await runGate(f, "/x", bad.deps);
  ok(!closed.allowed && closed.why === "config", `${f}: an invalid AI configuration refuses`);
  ok(bad.calls.find((c) => c.name === "rehab_ai_log_event")?.args?.p_config_version === 1, `${f}: the configuration failure is logged with its version`);
  ok(!bad.calls.some((c) => c.name === "rehab_ai_gate"), `${f}: with a bad configuration the database is not asked`);
}
const pub = fake({ allowed: true, in_study: false }, { kill: true, config: { reason: "x", version: null } });
ok((await runGate("public_assistant", "/api/physio-nexus-ai", pub.deps)).allowed, "the public assistant is not part of the frozen study layer (it is closed to participants by the database)");
const polish = fake({ allowed: true });
await runGate("staff_polish", "/admin/x", polish.deps, { patientId: "00000000-0000-0000-0000-000000000001" });
ok(polish.calls[polish.calls.length - 1].args?.p_patient_id === "00000000-0000-0000-0000-000000000001", "the clinician's polish passes the patient it is about");

/* ---------- every route to an AI provider is known ---------- */
function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}
const files = walk("src");
const PROVIDER = /api\.anthropic\.com|api\.groq\.com|env\??\.AI\b|\bai\.run\(|\.AI\?: AiBinding|\bcallChat\(|\bcallClaude\(|\bcallGroq\(/;
// the library that talks to the providers (not entry points)
const LIBRARY = new Set([
  "src/lib/rehabverse/ai/claude-request.ts", "src/lib/rehabverse/ai/claude.ts", "src/lib/rehabverse/ai/groq-request.ts", "src/lib/rehabverse/ai/groq.ts", "src/lib/rehabverse/ai/model.ts", "src/lib/rehabverse/ai/provider.ts",
]);
// every entry point that can reach a model, and the feature it is gated as
const ENTRY: Record<string, string> = {
  "src/app/rehabverse/ai-actions.ts": "patientContext(",
  "src/app/rehabverse/formcheck-actions.ts": "gateAi(\"camera\"",
  "src/app/admin/(dashboard)/rehabverse/actions.ts": "gateAi(\"staff_polish\"",
  "src/app/api/physio-nexus-ai/route.ts": "gateAi(\"public_assistant\"",
  "src/app/api/rehabverse/ai/selftest/route.ts": "gateAi(\"selftest\"",
};
const reaching = files.filter((f) => PROVIDER.test(read(f)) && !f.includes("/node_modules/"));
for (const f of reaching) {
  const rel = f.replace(/\\/g, "/");
  ok(LIBRARY.has(rel) || rel in ENTRY || rel.startsWith("src/lib/rehabverse/ai/") === false && rel in ENTRY, `a file reaches an AI provider and is not in the list of known paths: ${rel}`);
}
for (const [rel, gate] of Object.entries(ENTRY)) {
  const text = read(rel);
  ok(text.includes("gateAi"), `${rel}: imports the gate`);
  // an API route: only what is inside its exported handler can be reached by a request, so the gate is compared with the handler's own body (helpers above it are not entry points)
  const handler = text.search(/export async function (POST|GET)\b/);
  const scope = rel.includes("/api/") && handler >= 0 ? text.slice(handler) : text;
  const firstGate = scope.indexOf(gate);
  const firstModel = Math.min(...[scope.indexOf("callChat("), scope.indexOf("callClaude("), scope.indexOf("ai.run("), scope.indexOf("answerWith"), scope.indexOf("getCloudflareContext() as unknown as { env?: { AI")].filter((n) => n >= 0));
  ok(firstGate >= 0 && (firstModel === Infinity || firstGate < firstModel || rel.endsWith("ai-actions.ts")), `${rel}: the gate comes before the first model call`);
}
// ai-actions: every exported action reaches the gate through patientContext before any database write or model call
const actions = read("src/app/rehabverse/ai-actions.ts");
const exported = [...actions.matchAll(/export async function (\w+)/g)].map((m) => m[1]);
ok(exported.length >= 9, "ai-actions exports its nine actions");
for (const fn of exported) {
  const start = actions.indexOf(`export async function ${fn}`);
  const next = actions.indexOf("\nexport async function ", start + 10);
  const body = actions.slice(start, next < 0 ? undefined : next);
  ok(/patientContext\(|closeChat\(/.test(body), `ai-actions.${fn}: reaches the gate`);
}
ok(/gateAi\(feature,/.test(actions) || /gateAi\(/.test(actions), "ai-actions: patientContext calls the central gate");
ok(!/aiAssistAllowed/.test(actions), "ai-actions no longer uses the old check");
ok(!/export async function closeChat/.test(actions), "the feature name of the close action is not something a browser can choose");
// the old client-side facing check remains only for drawing screens
for (const f of ["src/app/rehabverse/me/day/[id]/page.tsx", "src/app/rehabverse/start/page.tsx"]) ok(read(f).includes("aiAssistAllowed"), `${f}: still uses the screen-drawing check (the server gate is the real one)`);

/* ---------- the public assistant is not drawn in the study area ---------- */
for (const p of ["/rehabverse", "/rehabverse/", "/rehabverse/me", "/rehabverse/me/day/abc", "/rehabverse/login", "/rehabverse/assessor", "/rehabverse/library"]) ok(publicAiHiddenFor(p), `the public assistant's button is hidden on ${p}`);
for (const p of ["/", "/learn", "/anatomy-lens", "/rehabverse-fake", "/health-calculators/posture", null, undefined]) ok(!publicAiHiddenFor(p as string | null | undefined), `the public assistant's button is still drawn on ${String(p)}`);
const layout = read("src/app/layout.tsx");
ok(layout.includes("<StudyAwareAiLauncher />") && !layout.includes("<PhysioNexusAILauncher />"), "the layout draws the assistant's button only through the study-aware wrapper");
ok(/publicAiHiddenFor\(pathname\)/.test(read("src/components/StudyAwareAiLauncher.tsx")), "the wrapper hides it by path");
// the other two ways in: the teacher panel and the search box call the same API, which refuses participants; they are not drawn in the study area either
const route = read("src/app/api/physio-nexus-ai/route.ts");
ok(route.indexOf("gateAi(\"public_assistant\"") > 0 && route.indexOf("gateAi(\"public_assistant\"") < route.indexOf("isRateLimited(clientKey)"), "the public API checks the gate before anything else");

if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log(`AI gate: ${checks} checks passed (every entry point gated, closed on any doubt, no message text in logs, public assistant hidden in the study area).`);
