import fs from "node:fs";
import { LENS_REGIONS } from "../src/lib/anatomy-lens/lens-regions.ts";
import { CONDITION_TITLES } from "../src/lib/anatomy-lens/condition-titles.ts";
import { AREA_FOCUS, AREA_IDS, anchorsOf, areaOf, type BodyPoints } from "../src/lib/anatomy-explorer/areas.ts";
import { cardFromGuide, lead } from "../src/lib/anatomy-explorer/treatment.ts";
import { buildPool, COMMON_SLUGS, isCorrect, makeRound, promptFor, type QItem } from "../src/lib/anatomy-explorer/quiz.ts";
import { explorerHref, forCondition, forExercise, forLecture, LINK_SLUGS } from "../src/lib/anatomy-explorer/links.ts";

/**
 * The 3D Body Explorer: one whole 3D body made of the Anatomy Lens model, with layers, isolate and a tap-for-problems panel. Checks that the areas are the Anatomy Lens's own, that the
 * landmarks of the body fall in the right area, that every problem an area lists has a guide the panel can summarise, that every structure has a model file, and that the page keeps the
 * licence credit, loads in the browser only (not in the Cloudflare Worker), and does not use the camera or send anything anywhere.
 */
const read = (f: string) => fs.readFileSync(f, "utf8");
let checks = 0;
const failures: string[] = [];
const ok = (c: unknown, m: string) => { checks++; if (!c) failures.push(m); };

const DIR = "public/anatomy-lens/models";
type Part = { f: number; n: string; k: string; l: string; t: string; s: string };
const index = JSON.parse(read(`${DIR}/regions.json`)) as { points: BodyPoints; regions: Record<string, { files: string[]; parts: Part[] }> };
const P = index.points;

/* 1. the areas are the Anatomy Lens's ten, and each has a camera focus */
ok(JSON.stringify([...AREA_IDS].sort()) === JSON.stringify(LENS_REGIONS.map((r) => r.id).sort()), "the explorer's areas are the Anatomy Lens's regions");
for (const r of LENS_REGIONS) ok(r.id in AREA_FOCUS, `${r.id}: has a camera focus`);
const anchors = anchorsOf(P);
for (const id of AREA_IDS) {
  ok(anchors.some((a) => a.area === id), `${id}: has anchors`);
  const t = AREA_FOCUS[id].target(P);
  ok(t.every(Number.isFinite), `${id}: the camera target is a real point`);
}

/* 2. the landmarks fall in the right area (both sides) */
const expect = (pt: number[], area: string, what: string) => ok(areaOf(pt as [number, number, number], P, anchors) === area, `${what} is in ${area}`);
expect(P.mid.headtop, "jaw-head", "the top of the head");
expect(P.mid.chin, "jaw-head", "the chin");
expect(P.mid.c7, "neck", "C7");
expect(P.mid.l5, "back", "L5");
for (const [name, side] of [["left", P.left], ["right", P.right]] as const) {
  expect(side.shoulder, "shoulder", `${name} shoulder`);
  expect(side.elbow, "elbow", `${name} elbow`);
  expect(side.wrist, "wrist-hand", `${name} wrist`);
  expect(side.fingertip, "wrist-hand", `${name} fingertip`);
  expect(side.hip, "hip", `${name} hip`);
  expect(side.knee, "knee", `${name} knee`);
  expect(side.ankle, "ankle-foot", `${name} ankle`);
  expect(side.bigtoe, "ankle-foot", `${name} big toe`);
  expect([(side.shoulder[0] + P.mid.t1[0]) / 2, side.shoulder[1] - 0.1, side.shoulder[2]], "chest", `${name} upper chest wall`);
}

/* 3. every problem an area lists has a guide the panel can summarise */
const guides = new Map<string, ReturnType<typeof cardFromGuide>>();
for (const r of LENS_REGIONS) {
  ok(r.problems.length > 0, `${r.id}: lists problems`);
  for (const slug of r.problems) {
    ok(slug in CONDITION_TITLES, `${slug}: has a title`);
    const file = `public/conditions-data/${slug}.json`;
    ok(fs.existsSync(file), `${slug}: guide file exists`);
    if (!fs.existsSync(file)) continue;
    if (!guides.has(slug)) guides.set(slug, cardFromGuide(JSON.parse(read(file))));
    const c = guides.get(slug);
    ok(!!c && c.name.length > 0 && c.summary.length > 20, `${slug}: the panel gets a name and a summary`);
    ok(!!c && (c.firstSteps.length > 0 || c.looksLike.length > 0), `${slug}: the panel gets what it feels like or the treatment approach`);
    ok(!!c && c.href === `/conditions/${slug}`, `${slug}: links to its guide`);
  }
}
ok(cardFromGuide(null) === null && cardFromGuide({}) === null && cardFromGuide({ slug: "x", name: "X" })?.firstSteps.length === 0, "a missing or empty guide gives no card, or an empty one");
ok(lead("One. Two. Three.") === "One. Two." && lead("No full stop") === "No full stop" && lead(5) === "", "the lead is the first two sentences");

/* 4. every structure has a model file, and the types are layers the panel knows */
const BASE = ["spine-trunk", "head-neck", "shoulder", "hip-pelvis", "knee", "ankle-foot", "elbow-forearm", "wrist-hand"];
const seen = new Set<string>();
const types = new Set<string>();
for (const rid of BASE) for (const p of index.regions[rid].parts) {
  const fj = p.n.split(":").pop()!;
  if (seen.has(fj)) continue;
  seen.add(fj); types.add(p.t);
  ok(fs.existsSync(`${DIR}/${index.regions[rid].files[p.f]}`), `${p.n}: model file exists`);
}
ok(seen.size > 300, `the body has more than 300 structures (${seen.size})`);
ok([...types].every((t) => ["bone", "muscle", "tendon", "ligament", "joint", "nerve", "vessel"].includes(t)), `every structure type is a layer (${[...types].join(", ")})`);

/* 4b. the explorer loads a light, compressed copy of every file (the lens keeps the full-detail ones), small enough for a low-end phone */
const LITE = "public/anatomy-explorer/models";
let liteBytes = 0;
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith(".glb"))) {
  ok(fs.existsSync(`${LITE}/${f}`), `${f}: light copy exists`);
  if (fs.existsSync(`${LITE}/${f}`)) { const b = fs.statSync(`${LITE}/${f}`).size; liteBytes += b; ok(b < fs.statSync(`${DIR}/${f}`).size, `${f}: light copy is smaller`); }
}
ok(liteBytes < 8e6, `the light models are under 8 MB in total (${(liteBytes / 1e6).toFixed(1)} MB)`);
const liteIdx = JSON.parse(read(`${LITE}/regions.json`));
ok(liteIdx.regions["spine-trunk"].parts.length === index.regions["spine-trunk"].parts.length + 2 && fs.existsSync(`${LITE}/supplement-spine-trunk-muscle-abdominals.glb`), "the light index is the lens's plus the external oblique");

/* 5. the page: credit, browser-only, no camera, nothing sent out */
const explorer = read("src/app/anatomy-explorer/Explorer.tsx");
const engine = read("src/components/anatomy-explorer/explorer-engine.ts");
const loader = read("src/app/anatomy-explorer/ExplorerLoader.tsx");
const page = read("src/app/anatomy-explorer/page.tsx");
ok(/BodyParts3D/.test(explorer) && /CC BY 4\.0/.test(explorer) && /Database Center for Life Science/.test(explorer), "the page shows the BodyParts3D credit and licence");
ok(/anatomy-explorer\/models/.test(explorer) && /MeshoptDecoder/.test(engine), "the explorer loads the light copy and decodes it");
ok(/ssr:\s*false/.test(loader) && !/three/.test(page) && !/explorer-engine/.test(page), "the 3D code loads in the browser only and is not part of the server page");
ok(!/getUserMedia|openCamera|formcheck/.test(explorer + engine), "the explorer does not use the camera");
ok(!/POST|sendBeacon|XMLHttpRequest/.test(explorer + engine), "nothing is sent out");
ok(/approximate|approx/i.test(explorer) && /not a diagnosis/i.test(explorer), "the page says the nerves and arteries are approximate and that it is not a diagnosis");
ok(/anatomy-explorer/.test(read("src/app/sitemap.ts")) && /anatomy-explorer/.test(read("src/lib/academy-map.ts")), "the page is in the sitemap and the site map");
ok(/How accurate is this model\?/.test(explorer) && /Not in the data/.test(explorer), "the page says what is real, what is approximate and what is missing");
ok(/addConnective/.test(engine) && /\(approx\.\)/.test(engine) && ["anterior-cruciate-ligament", "medial-collateral-ligament", "patellar-tendon", "external-oblique"].every((k) => /\n\s*"/.test("") || read("src/lib/anatomy-lens/descriptions.ts").includes(`"${k}"`)), "the added structures are marked approximate (where drawn) and have descriptions");
ok(/aria-label/.test(explorer) && /type="search"/.test(explorer), "the model has a text alternative and a search");

/* 6. links from the rest of the site: plain links, nothing of the 3D code on those pages, every structure they name exists in the model */
const modelSlugs = new Set<string>();
for (const rid of BASE) for (const p of liteIdx.regions[rid].parts) modelSlugs.add(p.k);
for (const sl of LINK_SLUGS) ok(modelSlugs.has(sl), `link structure ${sl} exists in the model`);
ok(explorerHref({ area: "knee" }) === "/anatomy-explorer?area=knee" && explorerHref({ focus: ["soleus", "gastrocnemius"] }) === "/anatomy-explorer?focus=soleus,gastrocnemius" && explorerHref({}) === "/anatomy-explorer", "the link format");
for (const r of LENS_REGIONS) for (const slug of r.problems) ok(LENS_REGIONS.filter((x) => x.problems.includes(slug)).some((x) => x.id === forCondition(slug, "whole")?.area), `${slug}: the guide links to an area that lists it`);
ok(forCondition("zzz", "knee")?.area === "knee" && forCondition("zzz", "neuro") === null && forCondition("zzz", "whole") === null, "a guide the lens does not list uses its own body area, or gets no link");
ok(forLecture("Knee Joint — Ligaments, Menisci and the Locking Mechanism", "Anatomy")?.area === "knee", "an anatomy lecture about one joint links to it");
ok(forLecture("Hip Kinesiology — Femoral Angles", "Movement Science")?.area === "hip", "a kinesiology lecture links to its joint");
ok(forLecture("Goniometry of the Hip, Knee and Ankle", "Movement Science") === null && forLecture("Hip, Knee and Ankle Muscles", "Anatomy") === null, "a lecture about several areas, or a skills one, gets no link");
ok(forLecture("Pelvic Floor Muscles — The Floor of the Trunk", "Anatomy") === null && forLecture("Knee Pain Guidelines", "Pathology") === null, "structures the model does not have, and other subjects, get no link");
ok(JSON.stringify(forExercise("Gastrocnemius and soleus (calf)")?.focus) === JSON.stringify(["gastrocnemius", "soleus"]) && forExercise("Hamstrings")?.focus?.length === 3 && forExercise("Ankle and hip stabilisers; balance") === null && forExercise("Biceps femoris")?.focus?.includes("biceps-brachii") === false && forExercise("Biceps femoris")?.focus?.includes("biceps-femoris") === true, "an exercise links to the muscles it names, and to none when it names none");
let withLink = 0, exTotal = 0;
for (const f of fs.readdirSync("public/rehabverse-data").filter((x) => x.endsWith(".json"))) {
  try { const arr = JSON.parse(read(`public/rehabverse-data/${f}`)); for (const e of Array.isArray(arr) ? arr : (arr.exercises ?? [])) { if (typeof e?.targets !== "string") continue; exTotal++; if (forExercise(e.targets)) withLink++; } } catch { /* not an exercise file */ }
}
ok(exTotal === 0 || withLink > exTotal * 0.2, `a fair share of the exercises name a muscle the model has (${withLink} of ${exTotal})`);
ok(/forCondition/.test(read("src/app/conditions/[slug]/page.tsx")) && /forLecture/.test(read("src/app/learn/[slug]/page.tsx")) && /forExercise/.test(read("src/components/rehabverse/ExerciseDetails.tsx")), "the condition guide, the lecture and the exercise page carry the link");
ok(!/anatomy-explorer\/(Explorer|ExplorerLoader)|explorer-engine|from "three/.test(read("src/app/conditions/[slug]/page.tsx") + read("src/app/conditions/ConditionGuide.tsx") + read("src/app/learn/[slug]/page.tsx") + read("src/components/rehabverse/ExerciseDetails.tsx") + read("src/lib/anatomy-explorer/links.ts")), "those pages and the link helper import none of the 3D code");
ok(/URLSearchParams/.test(explorer) && /focus/.test(explorer) && /area/.test(explorer), "the explorer reads ?area= and ?focus=");
/* 7. the quiz: questions only from real structures, never the guides or the grouped hand and foot bones, a fixed set of common ones, and a tap is right only on the same structure and side */
for (const sl of COMMON_SLUGS) ok(modelSlugs.has(sl), `quiz structure ${sl} exists in the model`);
const qItems: QItem[] = [];
const seenQ = new Set<string>();
for (const rid of BASE) for (const p of liteIdx.regions[rid].parts) { const k = p.n + p.s; if (seenQ.has(k)) continue; seenQ.add(k); qItems.push({ slug: p.k, label: p.l, type: p.t, side: p.s as QItem["side"], gk: p.k, approx: false }); }
qItems.push({ slug: "median-nerve", label: "Median nerve (approx.)", type: "nerve", side: "left", gk: "median-nerve", approx: true }, { slug: "x", label: "Fifth metacarpal", type: "bone", side: "left", gk: "g-metacarpals", approx: false });
const muscles = buildPool(qItems, "muscle", "all"), bones = buildPool(qItems, "bone", "all"), common = buildPool(qItems, "both", "common");
ok(muscles.length > 80 && bones.length > 100, `the quiz has enough muscles and bones (${muscles.length}, ${bones.length})`);
ok(muscles.every((q) => q.type === "muscle") && bones.every((q) => q.type === "bone") && !bones.some((q) => q.slug === "x") && ![...muscles, ...bones].some((q) => q.slug === "median-nerve"), "a muscle quiz asks only about muscles, a bone quiz only bones, never an approximate guide or a grouped small bone");
ok(common.length >= 40 && common.every((q) => COMMON_SLUGS.includes(q.slug)), `the common level has only common structures (${common.length} questions)`);
ok(new Set(common.map((q) => q.slug + q.side)).size === common.length, "no question twice");
let seedN = 7; const rnd = () => { seedN = (seedN * 16807) % 2147483647; return seedN / 2147483647; };
const round = makeRound(common, 10, rnd);
ok(round.length === 10 && new Set(round.map((q) => q.slug + q.side)).size === 10 && makeRound(common.slice(0, 3), 10, rnd).length === 3, "a round has ten different questions (fewer if the pool is smaller)");
const q0 = { slug: "biceps-brachii", label: "Biceps brachii", type: "muscle", side: "left" as const };
ok(isCorrect(q0, { slug: "biceps-brachii", side: "left" }) && !isCorrect(q0, { slug: "biceps-brachii", side: "right" }) && !isCorrect(q0, { slug: "triceps-brachii", side: "left" }) && !isCorrect(q0, null), "a tap is right only on the same structure and the same side");
ok(promptFor(q0) === "Tap the left biceps brachii" && promptFor({ ...q0, label: "Sacrum", side: "mid" }) === "Tap the sacrum", "the question wording");
ok(/startQuiz/.test(explorer) && /Quiz me/.test(explorer) && /quizRef/.test(explorer), "the explorer has the quiz");

if (failures.length) { console.error(`3D Body Explorer: ${failures.length} problem(s)\n - ${failures.join("\n - ")}`); process.exit(1); }
console.log(`3D Body Explorer: ${checks} checks passed (${AREA_IDS.length} areas, ${guides.size} guides, ${seen.size} structures).`);
