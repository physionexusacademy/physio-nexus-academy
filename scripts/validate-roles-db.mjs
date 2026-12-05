/**
 * Every database endpoint against every role, on the real migrations in a throw-away local Postgres:
 *   node scripts/validate-roles-db.mjs
 * Roles: anonymous visitor, signed-in person with no study role (this is also what a developer account is), participant, blinded assessor, key holder, clinic admin.
 * Each endpoint has ONE owner role; every other role must be refused. An endpoint nobody has classified fails the test, so a new function cannot slip in unreviewed.
 */
import assert from "node:assert/strict";
import { createDb, callRpc, withRole } from "./rehabverse-local/db.mjs";
import { startStudy, enrolParticipant } from "./rehabverse-local/study-fixtures.mjs";

const db = await createDb();
let checks = 0;
const ok = (c, m) => { checks += 1; assert.ok(c, m); };
const rpc = async (claims, fn, args) => (await callRpc(db, claims, fn, args)).value;
async function makeUser(email, { admin = false } = {}) {
  const { rows } = await db.query("insert into auth.users (email) values ($1) returning id", [email]);
  if (admin) await db.query("insert into public.profiles (id, full_name, role) values ($1, 'Dr Test', 'owner')", [rows[0].id]);
  return { sub: rows[0].id, email, role: "authenticated", aud: "authenticated" };
}
const admin = await makeUser("doc@example.com", { admin: true });
const h = { rpc, admin };
await startStudy(h);
const pUser = await makeUser("p@example.com");
const reg = await rpc(pUser, "rehab_register_patient", { p_payload: { full_name: "Synthetic P", age_years: 40, phone: "0300 1112223", consent: true, preferred_language: "en" } });
await enrolParticipant(h, { id: reg.id }, 4);
const developer = await makeUser("developer@example.com");          // a signed-in account with no role at all
const assessor = await makeUser("assessor@example.com");
const keyholder = await makeUser("independent@example.com");
await rpc(admin, "rehab_admin_study_set_assessor", { p_email: "assessor@example.com", p_active: true });
await rpc(admin, "rehab_admin_study_set_keyholder", { p_email: "independent@example.com", p_active: true });
const ROLES = { anonymous: null, developer, participant: pUser, assessor, keyholder, admin };

// who owns each endpoint
const ANY_SIGNED_IN = ["rehab_register_patient", "rehab_ai_enabled", "rehab_ai_config_current", "rehab_ai_gate", "rehab_ai_log_event", "rehab_my_patient_id", "rehab_my_overview", "rehab_my_features"];   // the last two answer with the caller's own (empty) record
const PUBLIC = ["is_admin"];
function owner(name) {
  if (PUBLIC.includes(name)) return "public";
  if (ANY_SIGNED_IN.includes(name)) return "signed_in";
  if (name.startsWith("rehab_admin_")) return "admin";
  if (name.startsWith("rehab_assessor_")) return "assessor";
  if (name.startsWith("rehab_keyholder_")) return "keyholder";
  if (/^rehab_(my_|patient_|submit_|log_engagement|set_language|set_reminders|mark_notifications_read)/.test(name)) return "participant";
  return null;
}
const fns = (await db.query(`select p.oid, p.proname, pg_get_function_identity_arguments(p.oid) args from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and (p.proname like 'rehab%' or p.proname = 'is_admin') and has_function_privilege('authenticated', p.oid, 'execute') order by 1`)).rows;
ok(fns.length > 60, `the list of endpoints is read from the database (${fns.length})`);
const unknown = fns.filter((f) => !owner(f.proname)).map((f) => f.proname);
assert.deepEqual(unknown, [], `endpoints with no owner role (classify them in this test): ${unknown.join(", ")}`);
checks += 1;

const DUMMY = { uuid: "'00000000-0000-0000-0000-000000000000'::uuid", text: "'x'", jsonb: "'{}'::jsonb", integer: "1", boolean: "false", "text[]": "'{}'::text[]", date: "current_date", "timestamp with time zone": "now()" };
function callSql(f) {
  const args = f.args ? f.args.split(/,\s*(?=[a-z_]+ )/).map((a) => { const m = a.trim().match(/^[a-z_0-9]+ (.+)$/); const t = m ? m[1].replace(/ DEFAULT.*/, "") : a; assert.ok(t in DUMMY, `no dummy value for type ${t} (${f.proname})`); return DUMMY[t]; }) : [];
  return `select public.${f.proname}(${args.join(", ")})`;
}
const DENIED = /not authorised|patient profile required|permission denied|not enrolled|not allowed/i;
let denied = 0; const bad = [];
for (const f of fns) {
  const own = owner(f.proname);
  for (const [role, claims] of Object.entries(ROLES)) {
    const allowed = own === "public" || (own === "signed_in" && role !== "anonymous") || (own === "participant" && role === "participant") || (own === "admin" && role === "admin")
      || (own === "assessor" && role === "assessor") || (own === "keyholder" && role === "keyholder");
    if (allowed) continue;
    // register_patient is for a person who is not yet a patient: a participant is refused for a different reason, so it is not part of the denial check
    let message = null;
    try { await withRole(db, claims, (tx) => tx.query(callSql(f))); } catch (e) { message = String(e.message); }
    checks += 1;
    if (!(message && DENIED.test(message))) bad.push(`${f.proname} / ${role}: ${message ?? "it ran"}`);
    denied += 1;
  }
}
assert.deepEqual(bad, [], `endpoints that did not refuse a role:\n${bad.join("\n")}`);
ok(denied > 300, `${denied} refusals were checked`);

// the anonymous visitor can execute nothing in the study except the public admin check
const anonCan = (await db.query(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'rehab%' and has_function_privilege('anon', p.oid, 'execute')`)).rows;
assert.deepEqual(anonCan, [], "an anonymous visitor can execute no study function");
checks += 1;

/* ---------- what the allowed roles can read: no group where blinding matters ---------- */
const asr = JSON.stringify([await rpc(assessor, "rehab_assessor_queue", {}), await rpc(assessor, "rehab_assessor_plan", { p_patient_id: reg.id })]);
ok(!/no_ai|"arm"|ai_assist|allocation|stratum/i.test(asr), "the blinded assessor's two endpoints return no group, AI switch or stratum");
const mine = JSON.stringify(await rpc(pUser, "rehab_my_study", {}));
ok(!/no_ai|"arm"|allocation/i.test(mine), "the participant's study screen shows no group");
ok(!/no_ai|"arm"|allocation/i.test(JSON.stringify(await rpc(pUser, "rehab_my_outcomes", {}))), "the participant's outcomes show no group");
const kh = await rpc(keyholder, "rehab_keyholder_export", { p_swap: false });
ok(!/"arm"|ai_assist|no_ai/.test(JSON.stringify(kh.rows)), "the coded export's rows contain no arm name (the key is a separate field)");
// a developer account reaches nothing that holds outcomes, by group or otherwise
for (const f of fns.filter((x) => owner(x.proname) === "signed_in")) {
  let out = null;
  try { out = (await withRole(db, developer, (tx) => tx.query(callSql(f)))).rows[0]; } catch { out = null; }
  ok(!/rmdq|outcome|sus|withdraw|allocation|no_ai/i.test(JSON.stringify(out ?? {})), `${f.proname} returns no study data to a developer account`);
}

console.log(`Roles: ${checks} checks passed (${fns.length} endpoints x 6 roles: each endpoint has one owner role, all others are refused; blinded assessor, participant and developer never see the group).`);
await db.close();
