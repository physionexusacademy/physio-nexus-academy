// PNA arcade games: content accuracy rules and game-logic simulations (Nerve Runner, Reflex Hammer, Disease Boss Battle).
import { existsSync, readFileSync } from "node:fs";
import { MAX_SCORE, rng } from "../src/lib/games/common.ts";
import { MAX_GATES, makeDeck, simulateRun, type NerveData } from "../src/lib/games/nerve-logic.ts";
import { MAX_TRIAL_SCORE, TRIALS, amplitude, gradeScore, makeTrials, timingQuality, trialScore, type ReflexData } from "../src/lib/games/reflex-logic.ts";
import { MAX_BOSS_SCORE, PLAYER_HP, RUN_BOSSES, autoFight, bossScore, dealHand, makeRun, newFight, play, rate, type BossData } from "../src/lib/games/boss-logic.ts";
import { ARM_LEVELS, BUDGET, CASES_PER_RUN, LEG_LEVELS, LEVEL_SUMMARY, MAX_NEURO_SCORE, MYOTOMES, POINTS, REFLEXES, caseScore, makeCases, solvable, testPower, testReflex, type Level } from "../src/lib/games/neuro-logic.ts";
import { LANDMARKS, MUSCLES } from "../src/lib/games/muscle-data.ts";
import { LESIONS, NERVES, NERVE_OF } from "../src/lib/games/nerve-data.ts";
import { MAX_SNAP_SCORE, QUESTIONS_PER_RUN, makeRun as makeMuscleRun } from "../src/lib/games/muscle-logic.ts";
import { MAX_TEST_SCORE, ROUNDS, leaks, makeRound as makeTestRound, type SpecialTest } from "../src/lib/games/stest-logic.ts";
import { MAX_TYCOON_SCORE, simulate as simulateClinic } from "../src/lib/games/tycoon-logic.ts";
import { CHAINS, NORMAL, REGIONS } from "../src/lib/games/chain-data.ts";
import { CASES_PER_RUN as CHAIN_CASES, MAX_CHAIN_SCORE, makeRun as makeChainRun } from "../src/lib/games/chain-logic.ts";
import { GATES_PER_RUN, MAX_GATE_SCORE, makeGateDeck, simulateGates, type GateData } from "../src/lib/games/gate-logic.ts";
import { cleanNickname } from "../src/lib/mystery-score.ts";

const problems: string[] = [];
const check = (ok: boolean, msg: string) => { if (!ok) problems.push(msg); };
const read = <T>(p: string): T => JSON.parse(readFileSync(p, "utf8"));
const bi = (b: { en: string; ur: string } | undefined, min = 8) => !!b && b.en.length >= min && b.ur.length >= min;

// ---------- Nerve Runner ----------
const nd = read<NerveData>("public/games-data/nerves.json");
const nerveIds = new Set(nd.nerves.map((n) => n.id));
check(nd.nerves.length >= 20, "at least 20 nerves");
check(nd.items.length >= 60, `at least 60 items, got ${nd.items.length}`);
check(new Set(nd.items.map((i) => i.id)).size === nd.items.length, "item ids unique");
// a dual-supply muscle must never appear as a question (answer would be ambiguous)
const DUAL = /pectoralis major|adductor magnus|biceps femoris|\bbrachialis|pectineus|flexor digitorum profundus|FDP/i;
for (const it of nd.items) {
  check(nerveIds.has(it.nerve), `${it.id}: unknown nerve ${it.nerve}`);
  check(bi(it.text, 3), `${it.id}: needs English and Roman Urdu text`);
  check(!DUAL.test(it.text.en), `${it.id}: dual-supply muscles are not allowed`);
}
for (const n of nd.nerves) check(/^(C|L|S|CN)/.test(n.root), `${n.id}: root text`);
// every gate has exactly one right answer and no wrong option that is a parent/branch of the answer
let gates = 0;
for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
  const deck = makeDeck(nd, seed);
  for (let n = 0; n < 120; n++) {
    const g = deck.next(n % MAX_GATES); gates++;
    const ans = g.item.nerve;
    check(g.options.length === 3 && new Set(g.options).size === 3, `${g.item.id}: three distinct options`);
    check(g.options[g.correct] === ans, `${g.item.id}: correct index`);
    const bad = new Set(nd.related[ans] ?? []);
    for (const o of g.options) if (o !== ans) check(!bad.has(o), `${g.item.id}: option ${o} is also acceptable for ${ans}`);
  }
}
// no repeats within the first stretch of a run
{ const deck = makeDeck(nd, 99); const seen = new Set<string>(); let dup = 0; for (let n = 0; n < 30; n++) { const g = deck.next(n); if (seen.has(g.item.id)) dup++; seen.add(g.item.id); } check(dup === 0, `repeat items in the first 30 gates (${dup})`); }
// scoring bounds and skill ordering
{
  let max = 0; const avg = (skill: number) => { let t = 0; for (let s = 1; s <= 200; s++) { const r = simulateRun(nd, s, skill); max = Math.max(max, r.score); t += r.score; } return t / 200; };
  const lo = avg(0.4), mid = avg(0.8), hi = avg(0.97), perfect = simulateRun(nd, 5, 1.01);
  check(lo < mid && mid < hi, `better players score higher (${lo.toFixed(0)} < ${mid.toFixed(0)} < ${hi.toFixed(0)})`);
  check(perfect.gates === MAX_GATES && perfect.lives === 3, "a perfect player finishes with all lives");
  check(max <= MAX_SCORE["nerve-runner"] && perfect.score <= MAX_SCORE["nerve-runner"], `nerve runner scores under cap ${MAX_SCORE["nerve-runner"]} (max ${Math.max(max, perfect.score)})`);
  console.log(`nerve-runner: ${nd.items.length} items, ${gates} gates checked, avg score skill .4/.8/.97 = ${lo.toFixed(0)}/${mid.toFixed(0)}/${hi.toFixed(0)}, perfect ${perfect.score}`);
}

// ---------- Reflex Hammer ----------
const rd = read<ReflexData>("public/games-data/reflex.json");
check(rd.reflexes.length === 5, "five reflexes");
const roots: Record<string, RegExp> = { biceps: /C5-6/, brachioradialis: /C5-6|C6/, triceps: /C6-8|C7/, patellar: /L3-4|L2-4/, achilles: /S1/ };
for (const r of rd.reflexes) { check(roots[r.id]?.test(r.root), `${r.id}: root ${r.root}`); check(bi(r.name) && bi(r.site) && bi(r.response), `${r.id}: bilingual text`); }
check(rd.grades.length === 5 && rd.grades.every((g, i) => g.g === i && bi(g.teach, 30) && bi(g.name, 2)), "five grades 0..4 with bilingual teaching");
check(rd.grades.map((g) => g.label).join() === "0,1+,2+,3+,4+", "grade labels follow the 0 to 4+ scale");
// response rules: absent stays absent; diminished is a barely visible flicker until reinforced; amplitude rises with grade; only 4+ has clonus
check(amplitude(0, true) === 0 && amplitude(0, false) === 0, "absent reflex stays absent");
check(amplitude(1, false) < 5 && amplitude(1, true) >= 8, "1+ shows a trace until reinforced, then a visible twitch");
for (let g = 1; g < 4; g++) check(amplitude(g, false) < amplitude(g + 1, false) || g === 3, "amplitude rises with grade");
check(timingQuality(0.5) === "perfect" && timingQuality(0.65) === "good" && timingQuality(0.05) === "weak", "timing zones");
check(gradeScore(0, 0, false) === 25 && gradeScore(0, 0, true) === 50, "absent needs reinforcement for full points");
check(gradeScore(1, 0, false) === 0, "calling 1+ absent without reinforcing earns nothing");
check(gradeScore(2, 4, true) === 0 && gradeScore(2, 3, true) === 15 && gradeScore(3, 3, false) === 50, "grade scoring");
{
  let max = 0;
  for (let s = 1; s <= 300; s++) {
    const t = makeTrials(s);
    check(t.length === TRIALS, "ten trials");
    check(t.some((x) => x.grade === 0) && t.some((x) => x.grade === 4), "each run has an absent and a clonus reflex");
    for (let i = 1; i < t.length; i++) check(t[i].reflex !== t[i - 1].reflex, "no same reflex twice in a row");
    for (const id of Object.keys(roots)) check(t.filter((x) => x.reflex === id).length === 2, "each reflex twice");
    let streak = 0, total = 0;
    for (const x of t) { const r = trialScore({ siteOk: true, timing: "perfect", truth: x.grade, answer: x.grade, reinforced: x.grade <= 1, streak, secs: 5 }); total += r.points; streak = r.fullyCorrect ? streak + 1 : 0; }
    max = Math.max(max, total);
  }
  check(max <= MAX_SCORE["reflex-hammer"] && max <= MAX_TRIAL_SCORE * TRIALS, `reflex perfect run ${max} under cap`);
  console.log(`reflex-hammer: perfect run = ${max} (cap ${MAX_SCORE["reflex-hammer"]})`);
}

// ---------- Disease Boss Battle ----------
const bd = read<BossData>("public/games-data/bosses.json");
const cardIds = new Set(bd.cards.map((c) => c.id));
check(bd.cards.length >= 18 && bd.bosses.length >= 14, "enough cards and bosses");
for (const c of bd.cards) check(bi(c.name, 3) && bi(c.desc, 10), `${c.id}: bilingual card`);
const allRed = bd.bosses.filter((b) => b.red);
check(allRed.length >= 3, "at least three red-flag bosses");
for (const b of bd.bosses) {
  check(bi(b.name) && bi(b.nick, 4) && bi(b.story, 60) && bi(b.teach, 40), `${b.id}: bilingual text`);
  const all = [...b.strong, ...b.ok, ...b.harmful];
  check(new Set(all).size === all.length, `${b.id}: a card sits in two groups`);
  for (const id of all) check(cardIds.has(id), `${b.id}: unknown card ${id}`);
  if (b.red) { check(b.strong.length === 1 && b.strong[0] === "refer" && b.ok.length === 0, `${b.id}: red flag is beaten only by referral`); check(bi(b.why.refer, 40), `${b.id}: referral explanation`); }
  else {
    check(b.strong.length >= 2 && b.strong.length <= 3, `${b.id}: two or three strong cards`);
    check(!all.includes("refer"), `${b.id}: referral card belongs to red flags only`);
    for (const id of [...b.strong, ...b.harmful]) check(bi(b.why[id], 20), `${b.id}: ${id} needs a bilingual reason`);
  }
}
// cards that must never be "strong" for a given problem (clinical safety rules from current guidance)
const mustNotBeStrong: Record<string, string[]> = { "acute-lbp": ["rest", "inject"], "hemi-shoulder": ["pulley", "force"], "tennis-elbow": ["inject"], achilles: ["inject", "force"], "frozen-shoulder": ["force"] };
for (const [id, cards] of Object.entries(mustNotBeStrong)) { const b = bd.bosses.find((x) => x.id === id)!; for (const c of cards) check(b && b.harmful.includes(c) || (id === "acute-lbp" && c === "inject"), `${id}: ${c} must be rated harmful (or at least not helpful)`); }
{
  const rate1 = (id: string, card: string) => rate(bd.bosses.find((b) => b.id === id)!, card);
  check(rate1("hemi-shoulder", "pulley") === "harmful", "overhead pulleys harmful after stroke");
  check(rate1("cauda-equina", "massage") === "redflag" && rate1("cauda-equina", "refer") === "strong", "red flags");
  check(!["strong", "ok"].includes(rate1("acute-lbp", "inject")), "no injection for acute back pain");
}
// simulations: every hand has a strong card; careful play always wins; careless play sometimes loses; scores stay under the cap
{
  const r = rng(7);
  const best = (hand: string[], b: BossData["bosses"][number]) => hand.find((c) => rate(b, c) === "strong") ?? hand.find((c) => rate(b, c) === "ok") ?? hand.find((c) => rate(b, c) === "weak") ?? hand[0];
  const random = (hand: string[], _b: unknown, rr: () => number) => hand[Math.floor(rr() * hand.length)];
  let losses = 0, runs = 0, maxFight = 0;
  for (const b of bd.bosses) for (let k = 0; k < 120; k++) {
    const hand = dealHand(b, bd.cards, r);
    check(hand.length === 5 && new Set(hand).size === 5 && hand.some((c) => rate(b, c) === "strong"), `${b.id}: hand needs 5 distinct cards with a strong one`);
    const good = autoFight(b, bd.cards, r, best);
    check(good.won, `${b.id}: careful play must win`); maxFight = Math.max(maxFight, bossScore(good));
    const rnd = autoFight(b, bd.cards, r, random); runs++; if (!rnd.won) losses++;
  }
  check(maxFight <= MAX_BOSS_SCORE, `a boss scores at most ${MAX_BOSS_SCORE}`);
  check(maxFight * RUN_BOSSES <= MAX_SCORE["boss-battle"], "five-boss run under cap");
  check(losses > 0, "random play should lose sometimes (game has stakes)");
  const f0 = play(newFight(bd.bosses.find((b) => b.id === "cauda-equina")!), "massage");
  check(f0.fight.health === PLAYER_HP - 6 && !f0.fight.over, "a red-flag mistake costs 5 health plus the flare");
  for (let s = 1; s <= 100; s++) { const run = makeRun(bd, s); check(run.length === RUN_BOSSES && new Set(run.map((b) => b.id)).size === RUN_BOSSES && run.filter((b) => b.red).length <= 1, "boss run: five different bosses, at most one red flag"); }
  console.log(`boss-battle: ${bd.bosses.length} bosses, ${bd.cards.length} cards, random-play loss rate ${(100 * losses / runs).toFixed(0)}%, best single boss ${maxFight}`);
}
// ---------- Neuro Clinic ----------
{
  const all = [...ARM_LEVELS, ...LEG_LEVELS] as Level[];
  const ASIA_MUSCLE: Record<string, RegExp> = { C5: /elbow flexion/i, C6: /wrist extension/i, C7: /elbow extension/i, C8: /finger flexion/i, T1: /finger abduction/i, L2: /hip flexion/i, L3: /knee extension/i, L4: /dorsiflexion/i, L5: /toe extension/i, S1: /plantarflexion/i };
  for (const l of all) {
    check(solvable(l), `${l}: a lesion must show weakness and numbness at its own level only`);
    check(MYOTOMES.filter((m) => m.level === l).length === 1 && ASIA_MUSCLE[l].test(MYOTOMES.find((m) => m.level === l)!.name.en), `${l}: key muscle follows ASIA`);
    check(POINTS.filter((p) => p.level === l).length === 1, `${l}: one key sensory point`);
    check(bi(LEVEL_SUMMARY[l], 30), `${l}: bilingual summary`);
  }
  // reflex roots: no reflex for C8 or L5 (teaching point), others reduce at their own roots
  const probe = (level: Level) => REFLEXES.filter((r) => testReflex({ level, story: { en: "", ur: "" }, weakGrade: 3, sensory: "reduced", side: "right" }, r).reduced).map((r) => r.id).join();
  check(probe("C8") === "" && probe("L5") === "" && probe("T1") === "" && probe("L2") === "", "C8, T1, L2 and L5 have no reflex change");
  check(probe("C6") === "biceps,brachioradialis" && probe("C7") === "triceps" && probe("L4") === "patellar" && probe("S1") === "achilles" && probe("L3") === "patellar" && probe("C5") === "biceps", "reflex roots");
  check(testPower({ level: "C6", story: { en: "", ur: "" }, weakGrade: 2, sensory: "absent", side: "left" }, MYOTOMES[0]).weak === false, "other myotomes stay normal");
  for (let s = 1; s <= 200; s++) { const cs = makeCases(s); check(cs.length === CASES_PER_RUN && new Set(cs.map((c) => c.level)).size === CASES_PER_RUN, "eight different levels per run"); check(cs.filter((c) => c.level.startsWith("C") || c.level === "T1").length === 4, "four arm and four leg patients"); }
  check(caseScore(true, 3) === 100 + (BUDGET - 3) * 10 && caseScore(true, 7) === 100 && caseScore(false, 3) === 0, "case scoring");
  check(MAX_NEURO_SCORE <= MAX_SCORE["neuro-clinic"], "neuro clinic max score under cap");
  console.log(`neuro-clinic: ${all.length} levels solvable, max score ${MAX_NEURO_SCORE}`);
}
// ---------- Muscle Snap, Special Test Master, Clinic Tycoon ----------
{
  const rig = read<{ landmarks: Record<string, unknown> }>("src/lib/virtual-patient/generated/rig.json");
  for (const l of LANDMARKS) { check(l.id in rig.landmarks, `landmark ${l.id} exists on the Virtual Patient`); check(l.views.length > 0, `landmark ${l.id} is visible from some angle`); }
  const ids = new Set(MUSCLES.map((m) => m.id));
  check(ids.size === MUSCLES.length && MUSCLES.length >= 60, "muscle ids unique, at least 60 muscles");
  for (const k of Object.keys(NERVE_OF)) check(ids.has(k), `nerve map: unknown muscle ${k}`);
  for (const v of Object.values(NERVE_OF)) check(NERVES.some((n) => n.name === v), `nerve map: unknown nerve ${v}`);
  for (const l of LESIONS) check(NERVES.some((n) => n.name === l.nerve), `lesion ${l.id} nerve exists`);
  for (const m of MUSCLES) {
    for (const t of m.taps ?? []) check(LANDMARKS.some((l) => l.id === t.lm) && t.note.length > 30, `${m.id}: tap landmark and teaching note`);
    check(m.action.length > 8 && m.group.length > 0, `${m.id}: action and group`);
  }
  check(MUSCLES.filter((m) => m.taps?.length).length >= 20, "at least 20 muscles can be tapped");
  for (let sd = 1; sd <= 300; sd++) {
    const run = makeMuscleRun(sd);
    check(run.length === QUESTIONS_PER_RUN && new Set(run.map((q) => q.muscle)).size === run.length, "muscle run: 12 different questions");
    for (const q of run) { if (q.type === "quiz") check(new Set(q.options).size === 4 && q.options[q.answer] !== undefined && q.note.length > 10, "muscle quiz question has 4 options and a right answer"); if (q.type === "action") check(new Set(q.options).size === 4 && q.answer >= 0 && q.options[q.answer] === MUSCLES.find((m) => m.id === q.muscle)!.action, "muscle action question has one right answer"); }
  }
  check(MAX_SNAP_SCORE <= MAX_SCORE["muscle-snap"], "muscle snap max score under cap");
  const tests = read<SpecialTest[]>("public/msk-tests-data/tests.json");
  check(tests.length >= 60, "special tests library loaded");
  for (let sd = 1; sd <= 200; sd++) {
    const round = makeTestRound(tests, sd);
    check(round.length === ROUNDS, "special test round has 15 questions");
    for (const q of round) { check(new Set(q.options).size === 4 && q.options[q.answer] === q.test, `special test question for ${q.test} has one right answer`); check(!leaks(q.prompt, q.test), `${q.test}: clue must not name the test`); }
  }
  check(MAX_TEST_SCORE <= MAX_SCORE["special-test"], "special test max score under cap");
  const bd = read<BossData>("public/games-data/bosses.json"); bd.bosses.push(...read<{ bosses: BossData["bosses"] }>("public/games-data/clinic-extra.json").bosses);
  check(bd.bosses.length >= 50 && new Set(bd.bosses.map((b) => b.id)).size === bd.bosses.length, "clinic tycoon: at least 50 patients, ids unique");
  let rnd = 0, best = 0;
  for (let sd = 1; sd <= 100; sd++) { rnd += simulateClinic(bd, sd, "random").score; const b = simulateClinic(bd, sd, "best").score; best = Math.max(best, b); check(b <= MAX_TYCOON_SCORE, "clinic tycoon perfect play stays under cap"); }
  check(best > rnd / 100 * 1.5, "clinic tycoon rewards good play over random play");
  console.log(`muscle-snap: ${MUSCLES.length} muscles, max ${MAX_SNAP_SCORE}; special-test: ${tests.length} tests; clinic-tycoon: random avg ${Math.round(rnd / 100)}, best ${best}`);
}
// ---------- Chain Reaction ----------
{
  const rig = read<{ landmarks: Record<string, unknown> }>("src/lib/virtual-patient/generated/rig.json");
  for (const r of REGIONS) check(r.lm in rig.landmarks, `chain region ${r.id}: landmark exists`);
  check(CHAINS.length >= 28 && new Set(CHAINS.map((c) => c.id)).size === CHAINS.length, "at least 28 chains, ids unique");
  for (const c of CHAINS) {
    const abn = Object.entries(c.abn);
    check(abn.every(([k]) => k in NORMAL), `${c.id}: finding keys valid`);
    check(abn.some(([k, f]) => k.startsWith(c.root + ".") && f!.kind === "cause"), `${c.id}: the root region has a 'cause' finding`);
    check(abn.filter(([, f]) => f!.kind === "cause").every(([k]) => k.startsWith(c.root + ".")), `${c.id}: causes only in the root region`);
    check(c.steps.length >= 3 && c.steps[0].region === c.root, `${c.id}: chain starts at the root`);
    check(c.mech.length > 40 && c.learn.length > 40 && c.complaint.en.length > 30 && c.complaint.ur.length > 30, `${c.id}: texts`);
  }
  for (let sd = 1; sd <= 100; sd++) { const run = makeChainRun(sd); check(run.length === CHAIN_CASES && new Set(run.map((q) => q.chain.id)).size === CHAIN_CASES, "chain run: 10 different patients"); for (const q of run) check(new Set(q.mechOptions).size === 4 && q.mechOptions[q.mechAnswer] === q.chain.mech, "chain mechanism question has one right answer"); }
  check(MAX_CHAIN_SCORE <= MAX_SCORE["chain-reaction"], "chain reaction max score under cap");
  console.log(`chain-reaction: ${CHAINS.length} chains, max ${MAX_CHAIN_SCORE}`);
}

// ---------- Dermatome Dash / Fracture Fast-Lane / Red Flag Rush ----------
for (const [id, file, minItems] of [["dermatome-dash", "dermatome", 40], ["fracture-lane", "fractures", 30], ["red-flag-rush", "redflags", 40]] as const) {
  const gd = read<GateData>(`public/games-data/${file}.json`);
  const ids = new Set(gd.options.map((o) => o.id));
  check(ids.size === gd.options.length, `${id}: unique option ids`);
  check(gd.items.length >= minItems, `${id}: at least ${minItems} items`);
  check(new Set(gd.items.map((i) => i.id)).size === gd.items.length, `${id}: unique item ids`);
  for (const o of gd.options) check(bi(o.name, 2), `${id}: option ${o.id} bilingual`);
  const used = new Set<string>();
  for (const it of gd.items) { used.add(it.answer); check(ids.has(it.answer), `${id}/${it.id}: answer exists`); check(bi(it.text, 12), `${id}/${it.id}: bilingual text`); if (id === "red-flag-rush") check(bi(it.why, 12), `${id}/${it.id}: has a bilingual explanation`); }
  if (gd.fixed) { check(gd.fixed.length === 3 && gd.fixed.every((f) => ids.has(f)), `${id}: fixed lanes valid`); for (const f of gd.fixed) check(gd.items.filter((i) => i.answer === f).length >= 10, `${id}: lane ${f} has 10+ items`); }
  else check(used.size >= 10, `${id}: answers cover 10+ options`);
  for (let sd = 1; sd <= 60; sd++) { const deck = makeGateDeck(gd, sd); for (let n = 0; n < GATES_PER_RUN; n++) { const q = deck.next(n); check(q.options.length === 3 && new Set(q.options).size === 3 && q.options[q.correct] === q.item.answer, `${id}: gate has 3 distinct lanes with one right answer`); } }
  const perfect = simulateGates(gd, 7, 1);
  check(perfect.score <= MAX_SCORE[id] && MAX_GATE_SCORE <= MAX_SCORE[id], `${id}: scores under cap ${MAX_SCORE[id]}`);
  console.log(`${id}: ${gd.items.length} items, ${gd.options.length} options, perfect ${perfect.score}`);
}
check(cleanNickname("Dr Ali") === "Dr Ali" && cleanNickname("x") === null, "nickname rules shared with the games API");
check(existsSync("supabase/migrations/20261217130000_pna_game_scores.sql") && existsSync("supabase/migrations/20261217140000_pna_game_scores_neuro_clinic.sql") && existsSync("supabase/migrations/20261218090000_pna_game_scores_arcade2.sql") && existsSync("supabase/migrations/20261218120000_pna_game_scores_gates.sql"), "game scores migration files exist");

if (problems.length) { console.error("Games validation failed:\n- " + [...new Set(problems)].join("\n- ")); process.exit(1); }
console.log("Games validation passed.");
