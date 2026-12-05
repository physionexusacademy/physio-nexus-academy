/**
 * DP assessment form e2e (LOCAL backend, never a real project): the clinician fills the DRAFT baseline McKenzie-based form.
 *   REHAB_DEV_SQL=1 node scripts/rehabverse-local/server.mjs ; next dev on :3100 against it (see e2e.cjs) ; node scripts/rehabverse-local/e2e-trial-compare.cjs
 * Screenshots (participant phone width, clinician desktop) go to $E2E_OUT. Compares what each group sees, the AI gate as the signed-in participant, role refusals, and the server-side review timer.
 */
const { chromium } = require("playwright");
const fs = require("fs");
const crypto = require("crypto");
const path = require("path");
const BASE = process.env.E2E_BASE ?? "http://127.0.0.1:3100";
const API = process.env.E2E_API ?? "http://127.0.0.1:54321";
const OUT = process.env.E2E_OUT ?? path.join(process.cwd(), "e2e-out/dp");
fs.mkdirSync(OUT, { recursive: true });
const stamp = Date.now().toString(36);
const ADMIN = { email: "admin@pna.test", password: "AdminPass#2026" };
const mk = (n) => ({ email: `tr${n}.${stamp}@example.test`, password: "Patient-pass-2026-x", name: `Synthetic ${n} ${stamp}` });
const PEOPLE = [mk("P1")];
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
  const { STUDY, LIST, SCREEN, CONSENT, BASELINE, TEST_AI_CONFIG } = await import("./study-fixtures.mjs");
  const J = (v) => "$j$" + JSON.stringify(v) + "$j$";
  const browser = await chromium.launch();
  const mkctx = (vp) => browser.newContext({ viewport: vp }).then((c) => { c.setDefaultTimeout(60000); c.setDefaultNavigationTimeout(60000); return c; });
  const errors = [];
  await devSql(asAdmin(`perform public.rehab_admin_ai_config_register(1, '${TEST_AI_CONFIG.p_config_hash}', 'anthropic', '${TEST_AI_CONFIG.p_model_id}', ${J(TEST_AI_CONFIG.p_settings)}::jsonb, ${J(TEST_AI_CONFIG.p_prompts)}::jsonb, 'Synthetic configuration for the e2e');
    perform public.rehab_admin_study_save(${J(STUDY({ code: "RV-E2E-DP" }))}::jsonb);
    perform public.rehab_admin_study_load_sequence(${J(LIST)}::jsonb, 'independent');
    perform public.rehab_admin_study_set_status('recruiting');`));
  const c1 = await mkctx({ width: 390, height: 844 }), p1 = await c1.newPage();
  await register(p1, PEOPLE[0], "0300 7771111");
  await devSql(asAdmin(`perform public.rehab_admin_study_enrol((select id from public.rehab_patients where full_name = '${PEOPLE[0].name}'), ${J(SCREEN(4))}::jsonb, ${J(CONSENT)}::jsonb, ${J(BASELINE)}::jsonb);`));
  const id = (await devSql("select id from public.rehab_patients where full_name = $1", [PEOPLE[0].name]))[0].id;
  const ca = await mkctx({ width: 1280, height: 1100 }), adm = await ca.newPage();
  adm.on("pageerror", (e) => { if (!/ViewTransition/.test(String(e))) errors.push(e.message); });
  await adm.goto(`${BASE}/admin/login`); await adm.fill("input[name=email]", ADMIN.email); await adm.fill("input[name=password]", ADMIN.password);
  await adm.locator("form button[type=submit]").first().click(); await adm.waitForURL((u) => u.pathname === "/admin");
  await adm.goto(`${BASE}/admin/rehabverse/patients/${id}`); await adm.waitForLoadState("networkidle").catch(() => {});
  const summary = adm.locator("summary", { hasText: "Baseline McKenzie-based assessment" });
  await summary.waitFor();
  check("D1 The draft form is on the clinician's record of an enrolled participant, marked DRAFT", /DRAFT/.test(await summary.innerText()));
  await summary.click();
  const body0 = await adm.locator("body").innerText();
  check("D2 The form shows no group and no pathway before anything is saved", /No assessment recorded yet/.test(body0));
  const save = adm.getByRole("button", { name: "Save assessment" });
  check("D3 Save stays disabled until the form is complete", await save.isDisabled());
  await adm.getByLabel("Repeated extension in lying", { exact: true }).check();
  await adm.getByLabel("Repeated extension in lying: pain before, 0 to 10").fill("6");
  await adm.getByLabel("Repeated extension in lying: pain after, 0 to 10").fill("3");
  await adm.getByLabel("Repeated extension in lying: effect").selectOption("centralizing");
  check("D4 Still disabled while the rest is empty", await save.isDisabled());
  const sel = (label, v) => adm.getByLabel(label).selectOption(v);
  await sel("Directional preference", "extension"); await sel("Assessing therapist's qualification", "mckenzie_diploma");
  await sel("Centralization", "yes"); await sel("Peripheralization", "no");
  await sel("Most distal symptom before", "below_knee"); await sel("Most distal symptom after", "buttock");
  check("D5 Save is enabled once everything is chosen", await save.isEnabled());
  await adm.screenshot({ path: path.join(OUT, "dp-form-filled.png"), fullPage: true });
  await save.click();
  await adm.getByText(/Saved \(revision 1\)/).waitFor();
  await adm.getByText(/Latest \(revision 1 of 1\)/).waitFor();
  const after = await adm.locator("body").innerText();
  check("D6 Saved: the page reports the pathway worked out by the server", /Pathway: directional exercises/.test(after));
  check("D7 A therapist who is not credentialed is told to say McKenzie-informed", /McKenzie-informed/.test(after), "diploma holder, not credentialed");
  const row = (await devSql("select directional_preference, pathway, assessor_credential, revision from public.rehab_study_dp_assessment where patient_id = $1", [id]))[0];
  check("D8 The database holds the record (extension, dp_positive, diploma, revision 1)", row && row.directional_preference === "extension" && row.pathway === "dp_positive" && row.assessor_credential === "mckenzie_diploma" && row.revision === 1, JSON.stringify(row));
  check("D9 No group appears anywhere in the form area", !/Group A|Group B|\bno_ai\b/.test(await adm.locator("details", { hasText: "Baseline McKenzie-based assessment" }).innerText()));
  await sel("Directional preference", "none"); await sel("Centralization", "no");
  await adm.getByRole("button", { name: "Save as a new revision" }).click();
  await adm.getByText(/Saved \(revision 2\)/).waitFor();
  await adm.getByText(/Latest \(revision 2 of 2\)/).waitFor();
  const after2 = await adm.locator("body").innerText();
  check("D10 A correction is revision 2 and the pathway becomes the standardized alternative", /revision 2 of 2/.test(after2) && /standardized alternative active programme/.test(after2));
  await adm.screenshot({ path: path.join(OUT, "dp-form-saved.png"), fullPage: true });
  /* a participant never sees the form: the clinician area is closed to them */
  const pa = await c1.newPage(); await pa.goto(`${BASE}/admin/rehabverse/patients/${id}`);
  check("D11 A participant cannot open the clinician record", /\/admin\/login/.test(pa.url()) || !/Baseline McKenzie-based assessment/.test(await pa.locator("body").innerText()), pa.url());
  check("D12 No page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  await browser.close();
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
