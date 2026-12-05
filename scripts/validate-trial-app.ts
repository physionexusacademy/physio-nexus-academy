/**
 * The trial's app layer, checked on the source (no database, no network):
 *   node --experimental-strip-types scripts/validate-trial-app.ts
 *
 * Proves: the participant's study screen and actions know nothing about the group; the AI chat code never touches the study questions; the key holder's page calls
 * only its own function; the export columns in the app equal the database's; every participant text that the researcher must supply is a visible placeholder.
 */
import fs from "node:fs";
import { EXPORT_COLUMNS, toCsv } from "../src/lib/rehabverse/export-csv.ts";
import { CONSENT_PLACEHOLDER, OUTSIDE_AI_QUESTION, SUS_ITEMS, WORDING_PLACEHOLDER, providerStatement } from "../src/lib/rehabverse/study-text.ts";
import { PROVIDER_LABEL, TRIAL_AI_CONFIG } from "../src/lib/rehabverse/ai/trial-config.ts";

let checks = 0;
const failures: string[] = [];
const ok = (c: unknown, m: string) => { checks += 1; if (!c) failures.push(m); };
const read = (f: string) => fs.readFileSync(f, "utf8");
const rpcs = (t: string) => [...t.matchAll(/["'`](rehab_[a-z0-9_]+)["'`]/g)].map((m) => m[1]);

// the participant's actions: three functions, none of them about the group or the AI
const study = read("src/app/rehabverse/study-actions.ts");
ok(JSON.stringify([...new Set(rpcs(study))].sort()) === JSON.stringify(["rehab_patient_outside_ai_submit", "rehab_patient_sus_submit", "rehab_patient_withdraw"]), "study-actions calls only its own three functions");
for (const f of ["src/app/rehabverse/study-actions.ts", "src/components/rehabverse/StudyPage.tsx", "src/components/rehabverse/StudyLoader.tsx", "src/app/rehabverse/me/study/page.tsx"]) {
  const t = read(f);
  ok(!/allocat|\barm\b|\bgroup\b|ai_assist|no_ai|study_arm/i.test(t.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "").replace(/aria-label="[^"]*"/g, "")), `${f}: does not mention the group or the allocation`);
}
ok(read("src/app/rehabverse/me/study/page.tsx").includes("rehab_my_study"), "the study page reads only rehab_my_study");

// the AI chat code never touches the study questions
const ai = read("src/app/rehabverse/ai-actions.ts");
ok(!/sus_submit|outside_ai|rmdq|rehab_patient_withdraw|rehab_my_study/i.test(ai), "the AI actions never ask or store a study question");
for (const f of ["src/lib/rehabverse/ai/prompts.ts", "src/lib/rehabverse/ai/model.ts"]) if (fs.existsSync(f)) ok(!/outside_ai|sus_submit/i.test(read(f)), `${f}: no study question in the AI prompts`);
ok(!fs.readdirSync("src/lib/rehabverse/ai").some((n) => /outside|sus/.test(n)), "no AI helper for the study questions exists");

// key holder
const kh = read("src/app/rehabverse/keyholder-actions.ts");
ok(JSON.stringify([...new Set(rpcs(kh))]) === JSON.stringify(["rehab_keyholder_export"]), "the key holder's actions call only the export");
ok(!/rehab_admin_/.test(read("src/components/rehabverse/research-room/KeyholderRoom.tsx")), "the key holder's page calls no staff function");
const rolesAct = read("src/app/admin/(dashboard)/rehabverse/research-room/actions.ts");
ok(/rehab_admin_study_set_keyholder/.test(rolesAct) && !/rehab_keyholder_export/.test(rolesAct), "staff can name a key holder but cannot download the coded export");

// the columns in the app equal the columns of the database's export table
const sql = read("supabase/migrations/20261209120000_rehab_trial_measures.sql");
const table = sql.match(/rv_export \(([\s\S]*?)\) on commit drop/)?.[1] ?? "";
const dbCols = table.split(",").map((c) => c.trim().split(/\s+/)[0]).filter((c) => c && c !== "reached");
ok(JSON.stringify(dbCols) === JSON.stringify(EXPORT_COLUMNS), `export columns equal the database's (db: ${dbCols.join(",")})`);
ok(!EXPORT_COLUMNS.some((c) => /name|phone|email|ai_assist|arm|camera|ai_use|message|note/i.test(c.replace("outside_ai_used", ""))), "no identifying or group column in the export");
const dd = read("DATA_DICTIONARY.md");
for (const c of EXPORT_COLUMNS) ok(dd.includes("`" + c + "`"), `DATA_DICTIONARY.md describes ${c}`);
ok(toCsv([{ a: "=1+1", b: 'x,"y"' }], ["a", "b"]) === `a,b\n'=1+1,"x,""y"""\n`, "the CSV writer defuses formulas and quotes properly");

// placeholders and the provider sentence
ok(CONSENT_PLACEHOLDER.startsWith("[CONSENT TEXT"), "the consent text is a visible placeholder");
ok(SUS_ITEMS.length === 10 && SUS_ITEMS.every((t) => t.startsWith(WORDING_PLACEHOLDER)), "all ten usability statements are placeholders");
ok(OUTSIDE_AI_QUESTION.ru.startsWith(WORDING_PLACEHOLDER) && OUTSIDE_AI_QUESTION.en.includes("any other AI tool"), "outside-AI question: English given, Roman Urdu a placeholder");
for (const l of ["en", "ru"] as const) ok(providerStatement(l).includes(PROVIDER_LABEL[TRIAL_AI_CONFIG.provider][l]), `the provider sentence names the frozen provider (${l})`);

// clocks: the browser sends no time
const hook = read("src/components/rehabverse/admin/useReviewClock.ts");
ok(!/Date\.now\(\)\s*-\s*start|performance\.now/.test(hook) && /pingClockAction\(id\.current\)/.test(hook), "the clock hook sends no time, only a ping");
ok(/rehab_admin_time_close/.test(read("src/app/admin/(dashboard)/rehabverse/actions.ts")) && /clockId/.test(read("src/components/rehabverse/admin/HistoryReview.tsx")), "the history review takes its minutes from the server clock");

if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log(`Trial app layer: ${checks} checks passed.`);
