import fs from "node:fs";
import { LENS_REGIONS } from "../src/lib/anatomy-lens/lens-regions.ts";
import { CONDITION_TITLES } from "../src/lib/anatomy-lens/condition-titles.ts";
import { AREA_FOCUS, AREA_IDS, anchorsOf, areaOf, type BodyPoints } from "../src/lib/anatomy-explorer/areas.ts";
import { cardFromGuide, lead } from "../src/lib/anatomy-explorer/treatment.ts";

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

if (failures.length) { console.error(`3D Body Explorer: ${failures.length} problem(s)\n - ${failures.join("\n - ")}`); process.exit(1); }
console.log(`3D Body Explorer: ${checks} checks passed (${AREA_IDS.length} areas, ${guides.size} guides, ${seen.size} structures).`);
