/**
 * Local database for RehabVerse development and tests: PGlite (WASM Postgres 17, the same major
 * version as the production project) + a stub of the Supabase roles/auth helpers + the real migration.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");

export async function createDb({ dataDir } = {}) {
  const db = dataDir ? new PGlite(dataDir) : new PGlite();
  await db.waitReady;
  // Test the standalone product's single database bundle instead of the migration list (REHABVERSE_BUNDLE=supabase/rehabverse-standalone/bundle.sql).
  if (process.env.REHABVERSE_BUNDLE) {
    const done = await db.query("select to_regclass('public.rehab_patients') as t").then((r) => r.rows[0].t);
    if (!done) {
      await db.exec(fs.readFileSync(path.join(here, "stub-supabase.sql"), "utf8"));
      await db.exec(fs.readFileSync(path.resolve(root, process.env.REHABVERSE_BUNDLE), "utf8"));
      // The shipped bundle starts with research OFF; the study validators assume the switch is on (REHABVERSE_BUNDLE_RESEARCH=on).
      if (process.env.REHABVERSE_BUNDLE_RESEARCH === "on") await db.exec("update public.rehab_research_mode set is_on = true where singleton");
    }
    return db;
  }
  const already = await db.query("select to_regclass('public.rehab_patients') as t").then((r) => r.rows[0].t);
  if (!already) {
    await db.exec(fs.readFileSync(path.join(here, "stub-supabase.sql"), "utf8"));
    await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261114120000_rehabverse.sql"), "utf8"));
  }
  const hasStudent = await db.query("select to_regclass('public.student_profiles') as t").then((r) => r.rows[0].t);
  if (!hasStudent) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261115120000_student_accounts.sql"), "utf8"));
  const hasLeagues = await db.query("select to_regclass('public.league_entries') as t").then((r) => r.rows[0].t);
  if (!hasLeagues) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261116120000_leagues_and_reminders.sql"), "utf8"));
  const hasParticipants = await db.query("select to_regclass('public.daily_reminder_optouts') as t").then((r) => r.rows[0].t);
  if (!hasParticipants) {
    const hasDaily = await db.query("select to_regclass('public.daily_challenge_attempts') as t").then((r) => r.rows[0].t);
    if (!hasDaily) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261009_pna_daily_challenge.sql"), "utf8"));
    await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261117120000_daily_participant_reminders.sql"), "utf8"));
  }
  const hasAiAssist = await db.query("select 1 from information_schema.columns where table_schema = 'public' and table_name = 'rehab_patients' and column_name = 'ai_assist'").then((r) => r.rows.length > 0);
  if (!hasAiAssist) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261120120000_rehab_ai_assist.sql"), "utf8"));
  const hasAiChat = await db.query("select to_regclass('public.rehab_ai_conversations') as t").then((r) => r.rows[0].t);
  if (!hasAiChat) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261121120000_rehab_ai_chat.sql"), "utf8"));
  const hasCoach = await db.query("select to_regprocedure('public.rehab_ai_coach_notify(uuid, uuid, text, text, text)') as f").then((r) => r.rows[0].f);
  if (!hasCoach) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261122120000_rehab_ai_coach.sql"), "utf8"));
  const hasCheckin = await db.query("select to_regprocedure('public.rehab_ai_checkin_held(uuid, uuid, text)') as f").then((r) => r.rows[0].f);
  if (!hasCheckin) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261123120000_rehab_ai_checkin.sql"), "utf8"));
  const hasPilot = await db.query("select to_regclass('public.rehab_ai_pilot') as t").then((r) => r.rows[0].t);
  if (!hasPilot) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261124120000_rehab_ai_pilot.sql"), "utf8"));
  const noLimit = await db.query("select 1 from pg_constraint where conname = 'rehab_ai_pilot_max_patients_check' and pg_get_constraintdef(oid) like '%100000%'").then((r) => r.rows.length > 0);
  if (!noLimit) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261125120000_rehab_ai_pilot_no_limit.sql"), "utf8"));
  const hasApproval = await db.query("select 1 from information_schema.columns where table_schema = 'public' and table_name = 'rehab_patients' and column_name = 'decided_at'").then((r) => r.rows.length > 0);
  if (!hasApproval) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261126120000_rehab_account_approval.sql"), "utf8"));
  const hasSnapshots = await db.query("select to_regclass('public.rehab_checker_snapshots') as t").then((r) => r.rows[0].t);
  if (!hasSnapshots) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261127120000_rehab_checker_snapshot.sql"), "utf8"));
  const hasOutcomes = await db.query("select to_regclass('public.rehab_outcome_plans') as t").then((r) => r.rows[0].t);
  if (!hasOutcomes) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261128120000_rehab_outcomes.sql"), "utf8"));
  const hasBoard = await db.query("select 1 from information_schema.columns where table_schema = 'public' and table_name = 'rehab_patients' and column_name = 'research_consent'").then((r) => r.rows.length > 0);
  if (!hasBoard) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261129120000_rehab_board_research.sql"), "utf8"));
  const hasFormcheck = await db.query("select to_regclass('public.rehab_formcheck_sets') as t").then((r) => r.rows[0].t);
  if (!hasFormcheck) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261201120000_rehab_formcheck.sql"), "utf8"));
  const hasResearchRoom = await db.query("select to_regclass('public.rehab_studies') as t").then((r) => r.rows[0].t);
  if (!hasResearchRoom) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261202120000_rehab_research_room.sql"), "utf8"));
  const hasSiteMembers = await db.query("select to_regclass('public.site_members') as t").then((r) => r.rows[0].t);
  if (!hasSiteMembers) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261203120000_site_members.sql"), "utf8"));
  const hasPhase2 = await db.query("select to_regclass('public.rehab_engagement_events') as t").then((r) => r.rows[0].t);
  if (!hasPhase2) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261204120000_rehab_research_phase2.sql"), "utf8"));
  const hasPhase3 = await db.query("select to_regclass('public.rehab_safety_reports') as t").then((r) => r.rows[0].t);
  if (!hasPhase3) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261205120000_rehab_research_phase3.sql"), "utf8"));
  const hasGuardian = await db.query("select 1 from information_schema.columns where table_schema = 'public' and table_name = 'rehab_patients' and column_name = 'guardian_name'").then((r) => r.rows.length > 0);
  if (!hasGuardian) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261206120000_rehab_phone_and_guardian.sql"), "utf8"));
  const hasAiGate = await db.query("select to_regclass('public.rehab_ai_gate_log') as t").then((r) => r.rows[0].t);
  if (!hasAiGate) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261208120000_rehab_ai_gate.sql"), "utf8"));
  const hasAiConfig = await db.query("select to_regclass('public.rehab_ai_config_log') as t").then((r) => r.rows[0].t);
  if (!hasAiConfig) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261208130000_rehab_ai_config.sql"), "utf8"));
  const hasBaseline = await db.query("select to_regclass('public.rehab_study_baseline') as t").then((r) => r.rows[0].t);
  if (!hasBaseline) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261208140000_rehab_study_baseline.sql"), "utf8"));
  const hasMeasures = await db.query("select to_regclass('public.rehab_staff_time') as t").then((r) => r.rows[0].t);
  if (!hasMeasures) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261209120000_rehab_trial_measures.sql"), "utf8"));
  const hasSafety = await db.query("select to_regclass('public.rehab_ai_accuracy_audits') as t").then((r) => r.rows[0].t);
  if (!hasSafety) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261210120000_rehab_trial_safety_flags.sql"), "utf8"));
  const hasDp = await db.query("select to_regclass('public.rehab_study_dp_assessment') as t").then((r) => r.rows[0].t);
  if (!hasDp) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261211120000_rehab_dp_assessment.sql"), "utf8"));
  const hasMode = await db.query("select to_regclass('public.rehab_research_mode') as t").then((r) => r.rows[0].t);
  if (!hasMode) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261212120000_rehab_research_mode.sql"), "utf8"));
  return db;
}

/** Runs SQL as a Supabase API role ("anon" | "authenticated") with the given JWT claims. */
export async function withRole(db, claims, fn) {
  const role = claims?.role === "service_role" ? "service_role" : claims ? "authenticated" : "anon";
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${role}`);
    await tx.query("select set_config('request.jwt.claims', $1, true), set_config('request.jwt.claim.sub', $2, true)", [
      claims ? JSON.stringify(claims) : "",
      claims?.sub ?? "",
    ]);
    return fn(tx);
  });
}

const procCache = new Map();
async function procInfo(tx, fn) {
  const missing = () => Object.assign(new Error(`Could not find the function public.${fn}`), { code: "PGRST202" });
  if (!/^[a-z_][a-z0-9_]*$/.test(fn)) throw missing();
  if (procCache.has(fn)) return procCache.get(fn);
  const { rows } = await tx.query(
    `select p.proargnames as names, array(select format_type(t, null) from unnest(p.proargtypes::oid[]) t) as types,
            format_type(p.prorettype, null) as ret
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = $1 limit 1`,
    [fn],
  );
  if (!rows.length) throw missing();
  procCache.set(fn, rows[0]);
  return rows[0];
}

/** PostgREST-style RPC: POST /rest/v1/rpc/<fn> with named JSON arguments. */
export async function callRpc(db, claims, fn, args = {}) {
  return withRole(db, claims, async (tx) => {
    const info = await procInfo(tx, fn);
    const names = info.names ?? [];
    const parts = [];
    const params = [];
    for (const [key, value] of Object.entries(args ?? {})) {
      const index = names.indexOf(key);
      if (index < 0) throw Object.assign(new Error(`Could not find the function public.${fn}(${Object.keys(args).join(", ")})`), { code: "PGRST202" });
      const type = info.types[index];
      params.push(type === "jsonb" || type === "json" ? (value === undefined ? null : JSON.stringify(value)) : value);
      parts.push(`${key} => $${params.length}::${type}`);
    }
    const { rows } = await tx.query(`select public.${fn}(${parts.join(", ")}) as result`, params);
    return { value: rows[0]?.result ?? null, returns: info.ret };
  });
}

/** Maps a Postgres error to the HTTP status PostgREST would use. */
export function httpStatus(error, isAnon) {
  const code = error?.code ?? "";
  if (code === "PGRST202") return 404;
  if (code === "42501") return isAnon ? 401 : 403;
  if (code.startsWith("23")) return 409;
  return 400;
}
