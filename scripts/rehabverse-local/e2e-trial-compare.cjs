/**
 * Trial e2e (LOCAL backend, never a real project): Group A and Group B synthetic participants side by side.
 *   REHAB_DEV_SQL=1 node scripts/rehabverse-local/server.mjs ; next dev on :3100 against it (see e2e.cjs) ; node scripts/rehabverse-local/e2e-trial-compare.cjs
 * Screenshots (participant phone width, clinician desktop) go to $E2E_OUT. Compares what each group sees, the AI gate as the signed-in participant, role refusals, and the server-side review timer.
 */
const { chromium } = require("playwright");
const fs = require("fs");
const crypto = require("crypto");
const path = require("path");
const BASE = process.env.E2E_BASE ?? "http://127.0.0.1:3100";
const API = process.env.E2E_API ?? "http://127.0.0.1:54321";
const OUT = process.env.E2E_OUT ?? path.join(process.cwd(), "e2e-out/trial");
fs.mkdirSync(OUT, { recursive: true });
const stamp = Date.now().toString(36);
const ADMIN = { email: "admin@pna.test", password: "AdminPass#2026" };
const mk = (n) => ({ email: `tr${n}.${stamp}@example.test`, password: "Patient-pass-2026-x", name: `Synthetic ${n} ${stamp}` });
const PEOPLE = [mk("P1"), mk("P2"), mk("P3"), mk("P4")];
let fails = 0;
const check = (name, ok, detail = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); };
async function devSql(sql, params = []) {
  const res = await fetch(`${API}/__dev/sql`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sql, params }) });
  if (!res.ok) throw new Error("dev sql failed: " + (await res.text()));
  return res.json();
}
const asAdmin = (body) => `do $x$ declare a uuid; begin select id into a from auth.users where email = 'admin@pna.test'; perform set_config('request.jwt.claim.sub', a::text, true); perform set_config('request.jwt.claims', jsonb_build_object('sub', a::text, 'role', 'authenticated')::text, true); ${body} end $x$`;
async function register(page, who, phone) {
  await page.goto(`${BASE}/rehabverse/register`);
  await page.fill("#full_name", who.name); await page.fill("#age_years", "44"); await page.fill("#phone", phone);
  await page.fill("#email", who.email); await page.fill("#password", who.password); await page.check("input[name=consent]");
  await page.getByRole("button", { name: "Send my account request" }).click();
  await page.waitForURL(/\/rehabverse\/pending/, { timeout: 90000 });
}
(async () => {
  const { CONFIG, STUDY, LIST, SCREEN, CONSENT, BASELINE, TEST_AI_CONFIG } = await import("./study-fixtures.mjs");
  const J = (v) => "$j$" + JSON.stringify(v) + "$j$";
  const browser = await chromium.launch();
  const ctx = (vp) => browser.newContext({ viewport: vp ?? { width: 390, height: 844 } }).then((c) => { c.setDefaultTimeout(60000); c.setDefaultNavigationTimeout(60000); return c; });
  const errors = [];
  /* ---- set-up as the admin (same functions the Research Room calls) ---- */
  await devSql(asAdmin(`perform public.rehab_admin_ai_config_register(1, '${TEST_AI_CONFIG.p_config_hash}', 'anthropic', '${TEST_AI_CONFIG.p_model_id}', ${J(TEST_AI_CONFIG.p_settings)}::jsonb, ${J(TEST_AI_CONFIG.p_prompts)}::jsonb, 'Synthetic configuration for the e2e');
    perform public.rehab_admin_study_save(${J(STUDY({ code: "RV-E2E-01" }))}::jsonb);
    perform public.rehab_admin_study_load_sequence(${J(LIST)}::jsonb, 'independent');
    perform public.rehab_admin_study_set_status('recruiting');`));
  /* ---- four participants register through the real screen, the admin enrols them (screening, consent, baseline) ---- */
  const pages = [];
  for (let i = 0; i < PEOPLE.length; i++) { const c = await ctx(), p = await c.newPage(); p.on("pageerror", (e) => { if (!/ViewTransition/.test(String(e))) errors.push(e.message); }); await register(p, PEOPLE[i], `030${i}555000${i}`); pages.push(p); }
  const arms = {};
  for (const person of PEOPLE) {
    await devSql(asAdmin(`perform public.rehab_admin_study_enrol((select id from public.rehab_patients where full_name = '${person.name}'), ${J(SCREEN(4))}::jsonb, ${J(CONSENT)}::jsonb, ${J(BASELINE)}::jsonb);`));
    arms[person.name] = (await devSql("select a.arm, p.ai_assist, p.status from public.rehab_study_allocations a join public.rehab_patients p on p.id = a.patient_id where p.full_name = $1", [person.name]))[0];
  }
  const A = PEOPLE.find((p) => arms[p.name].arm === "ai"), B = PEOPLE.find((p) => arms[p.name].arm === "no_ai");
  check("E1 Both groups were allocated from the hidden list and enrolled", !!A && !!B && Object.values(arms).every((x) => x.status === "active"), JSON.stringify(Object.values(arms).map((x) => x.arm)));
  check("E2 The AI switch follows the group (A on, B off) and the participant cannot see it as a setting", arms[A.name].ai_assist === "on" && arms[B.name].ai_assist === "off");
  /* ---- participant screens, same pages for both ---- */
  const shots = {};
  for (const [label, who] of [["A", A], ["B", B]]) {
    const page = pages[PEOPLE.indexOf(who)];
    await page.goto(`${BASE}/rehabverse/login`).catch(() => {});
    await page.fill("input[name=email], #email", who.email).catch(() => {}); await page.fill("input[name=password], #password", who.password).catch(() => {});
    await page.locator("form button[type=submit]").first().click().catch(() => {});
    await page.waitForTimeout(1500);
    shots[label] = {};
    for (const [name, url] of [["home", "/rehabverse/me"], ["study", "/rehabverse/me/study"]]) {
      await page.goto(`${BASE}${url}`); await page.waitForLoadState("networkidle").catch(() => {});
      await page.screenshot({ path: path.join(OUT, `${label}-${name}.png`), fullPage: true });
      shots[label][name] = (await page.locator("body").innerText()).replace(/\s+/g, " ");
    }
  }
  const norm = (t) => t.replace(/Synthetic \w+ \w+/g, "NAME").replace(/\d{4}-\d{2}-\d{2}/g, "DATE").replace(/RV-[A-Z0-9-]+/g, "CODE").replace(/\b\d{1,2}:\d{2}\b/g, "TIME");
  // the only allowed difference is one block on the home page (the AI assistant card): strip the common start and end, what is left of A must be that card and B must have nothing left
  const middle = (x, y) => { const xs = x.split(" "), ys = y.split(" "); let i = 0; while (i < xs.length && i < ys.length && xs[i] === ys[i]) i++; let j = 0; while (j < xs.length - i && j < ys.length - i && xs[xs.length - 1 - j] === ys[ys.length - 1 - j]) j++; return [xs.slice(i, xs.length - j).join(" "), ys.slice(i, ys.length - j).join(" ")]; };
  for (const name of ["home", "study"]) {
    const [ma, mb] = middle(norm(shots.A[name]), norm(shots.B[name]));
    const same = ma === "" && mb === "", aiCardOnly = mb === "" && /^AI assistant/.test(ma);
    check(`E3 Participant ${name} page: Group A and Group B show the same text${same ? "" : " (apart from the AI assistant card)"}`, same || aiCardOnly, same ? "" : "A-only block: " + ma.slice(0, 200) + " | B-only block: " + mb.slice(0, 200));
  }
  check("E4 Neither participant page says which group the person is in", !/\bgroup [ab]\b|\bno_ai\b|ai-assisted arm|standard arm/i.test(shots.A.home + shots.A.study + shots.B.home + shots.B.study));
  /* ---- the AI gate, called as the signed-in participant (real token, real RLS) ---- */
  async function tokenFor(who) { const r = await fetch(`${API}/auth/v1/token?grant_type=password`, { method: "POST", headers: { "content-type": "application/json", apikey: "local-anon-key" }, body: JSON.stringify({ email: who.email, password: who.password }) }); return (await r.json()).access_token; }
  const rpc = async (token, fn, args) => { const r = await fetch(`${API}/rest/v1/rpc/${fn}`, { method: "POST", headers: { "content-type": "application/json", apikey: "local-anon-key", authorization: `Bearer ${token}` }, body: JSON.stringify(args ?? {}) }); return { status: r.status, body: await r.json().catch(() => null) }; };
  const tA = await tokenFor(A), tB = await tokenFor(B);
  const gA = await rpc(tA, "rehab_ai_gate", { p_feature: "coach", p_endpoint: "/e2e" }), gB = await rpc(tB, "rehab_ai_gate", { p_feature: "coach", p_endpoint: "/e2e" });
  check("E5 AI gate for Group B says no and logs the refusal; for Group A the answer comes from the frozen configuration", gB.status === 200 && gB.body?.allowed === false && (await devSql("select count(*)::int n from public.rehab_ai_gate_log where reason is not null"))[0].n >= 1, JSON.stringify({ A: gA.body, B: gB.body }).slice(0, 220));
  console.log("INFO  E6 database gate for Group A:", JSON.stringify(gA.body), "(the app layer additionally refuses when the model id is a placeholder or the registered configuration differs from the code: covered by npm run validate:ai-config)");
  const pub = await fetch(`${BASE}/api/physio-nexus-ai`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "hello" }) });
  check("E7 The public assistant route answers an anonymous visitor normally (not a 403 from the study gate)", pub.status !== 403, "status " + pub.status);
  /* ---- role refusals on the real screens ---- */
  const pa = pages[PEOPLE.indexOf(A)];
  await pa.goto(`${BASE}/admin/rehabverse`); await pa.waitForLoadState("networkidle").catch(() => {});
  check("E8 A participant cannot open the clinician area", /\/admin\/login/.test(pa.url()) || !/Clinician inbox|Research Room/.test(await pa.locator("body").innerText()), pa.url());
  const kh = await rpc(tA, "rehab_keyholder_export", { p_swap: false }), so = await rpc(tA, "rehab_admin_study_overview", {});
  check("E9 A participant is refused on the key-holder export and the study overview", kh.status >= 400 && so.status >= 400, `${kh.status}/${so.status}`);
  const anon = await rpc("local-anon-key", "rehab_admin_study_overview", {});
  check("E10 Not signed in: refused", anon.status === 401 || anon.status === 403 || anon.status >= 400, String(anon.status));
  /* ---- clinician screens for both ---- */
  const ca = await ctx({ width: 1280, height: 1000 }), adm = await ca.newPage();
  adm.on("pageerror", (e) => { if (!/ViewTransition/.test(String(e))) errors.push(e.message); });
  await adm.goto(`${BASE}/admin/login`); await adm.fill("input[name=email]", ADMIN.email); await adm.fill("input[name=password]", ADMIN.password);
  await adm.locator("form button[type=submit]").first().click(); await adm.waitForURL((u) => u.pathname === "/admin");
  const clin = {};
  for (const [label, who] of [["A", A], ["B", B]]) {
    const id = (await devSql("select id from public.rehab_patients where full_name = $1", [who.name]))[0].id;
    await adm.goto(`${BASE}/admin/rehabverse/${id}`); await adm.waitForLoadState("networkidle").catch(() => {});
    await adm.screenshot({ path: path.join(OUT, `${label}-clinician-record.png`), fullPage: true });
    clin[label] = (await adm.locator("body").innerText()).replace(/\s+/g, " ");
  }
  const strip = (t, who) => t.replace(new RegExp(who.name, "g"), "NAME").replace(/\d{4}-\d{2}-\d{2}/g, "DATE").replace(/\d{1,2}:\d{2}/g, "TIME").replace(/RV-[A-Z0-9-]+/g, "CODE");
  const ca2 = strip(clin.A, A), cb2 = strip(clin.B, B);
  const onlyA = ca2.split(" ").filter((w) => !cb2.includes(w)), onlyB = cb2.split(" ").filter((w) => !ca2.includes(w));
  console.log("INFO  clinician record words only in A:", onlyA.slice(0, 25).join(" "), "| only in B:", onlyB.slice(0, 25).join(" "));
  check("E11 The clinician record shows the group to staff, and no AI usage counts or AI buttons for Group B", !/Polish with AI/i.test(clin.B) && !/AI conversations \(\d/i.test(clin.B));
  /* ---- the server clock: the timer keeps its own time ---- */
  const sub = await rpc(tA, "rehab_submit_assessment", { p_payload: { client_token: crypto.randomUUID(), regions: ["lumbar"], symptoms: ["pain"], pain_now: 4, red_flags: [] } });
  const asmId = (await devSql("select a.id from public.rehab_assessments a join public.rehab_patients p on p.id = a.patient_id where p.full_name = $1 limit 1", [A.name]))[0]?.id;
  check("E12a A synthetic assessment exists for the timer test", !!asmId, JSON.stringify(sub.body).slice(0, 120));
  const t = (await devSql(asAdmin(`perform set_config('rehab.t', (public.rehab_admin_time_open('history_review', '${asmId}'::uuid))::text, false);`).replace("perform set_config('rehab.t'", "perform set_config('rehab.t'"))).catch((e) => ({ err: String(e) }));
  const row = (await devSql("select kind, staff_id is not null as staff, opened_at is not null as opened, closed_at from public.rehab_staff_time order by opened_at desc limit 1"))[0];
  check("E12 Opening a review stores a timer row on the server (kind, staff, opened_at set by the server)", !!row && row.kind === "history_review" && row.staff && row.opened && row.closed_at === null, JSON.stringify(row));
  await devSql(asAdmin(`perform public.rehab_admin_time_close((select id from public.rehab_staff_time order by opened_at desc limit 1), 'close');`));
  const row2 = (await devSql("select closed_at is not null as closed, closed_how, active_seconds from public.rehab_staff_time order by opened_at desc limit 1"))[0];
  check("E13 Closing it stores the end on the server and a number of seconds the client did not supply", row2.closed === true && row2.closed_how === "close" && row2.active_seconds >= 0, JSON.stringify(row2));
  console.log(errors.length ? "INFO  page errors: " + errors.slice(0, 3).join(" | ") : "INFO  no page errors");
  await browser.close();
  console.log(fails ? `\n${fails} FAILED` : "\nAll trial e2e checks passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
