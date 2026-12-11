/**
 * Writes the certified-course answer keys to public/exam-data/<course-slug>.json so they stay OUT of the Worker bundle (every KiB of the bundle counts against
 * Cloudflare's 3 MiB gzip limit, see docs/worker-size.md). The server reads them through the ASSETS binding (src/lib/courses/exam-server.ts); the Worker answers
 * 404 to any outside request for /exam-data/ so the keys are never public (custom-worker.ts, wrangler.jsonc run_worker_first).
 *
 * Authoring stays in src/lib/courses/exams/*.ts. Add a course by adding its file and one line to EXAMS below.
 * `--check` fails when a JSON file is missing or stale.
 */
import fs from "node:fs";
import path from "node:path";
import { register } from "node:module";
import { pathToFileURL } from "node:url";

// The exam sources import "../exam-types" without an extension (the app's bundler allows it); let Node find the .ts file as well.
register(
  "data:text/javascript," +
    encodeURIComponent(
      'export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(e&&e.code==="ERR_MODULE_NOT_FOUND"&&s.startsWith("."))return n(s+".ts",c);throw e}}',
    ),
);

/** course slug (src/lib/courses/catalog.ts) -> authoring file in src/lib/courses/exams/ */
export const EXAMS: Record<string, string> = {
  "clinical-reasoning-soap-notes": "clinical-reasoning-soap-notes",
  "electrotherapy-physical-agents": "electrotherapy-physical-agents",
  "maitland-joint-mobilisation": "maitland-joint-mobilisation",
  "mulligan-concept": "mulligan-concept",
  "strain-counterstrain-positional-release": "strain-counterstrain",
  "mckenzie-mdt": "mckenzie-mdt",
  "dry-needling": "dry-needling",
  "cupping-therapy": "cupping-therapy",
  "iastm": "iastm",
  "vestibular-balance-and-dizziness-rehabilitation": "vestibular-balance-and-dizziness-rehabilitation",
  "nutrition-for-physiotherapists-and-rehabilitation": "nutrition-for-physiotherapists-and-rehabilitation",
  "mental-health-sleep-and-pain-psychology-for-physiotherapists": "mental-health-sleep-and-pain-psychology-for-physiotherapists",
  "burns-wounds-amputee-and-prosthetic-rehabilitation": "burns-wounds-amputee-and-prosthetic-rehabilitation",
  "oncology-palliative-and-lymphoedema-rehabilitation": "oncology-palliative-and-lymphoedema-rehabilitation",
  "hand-and-wrist-therapy": "hand-and-wrist-therapy",
  "emergency-first-aid-and-acute-care-for-physiotherapists": "emergency-first-aid-and-acute-care-for-physiotherapists",
  "private-practice-ethics-and-communication": "private-practice-ethics-and-communication",
  "research-methods-and-biostatistics-for-physiotherapists": "research-methods-and-biostatistics-for-physiotherapists",
  "pharmacology-for-physiotherapists": "pharmacology-for-physiotherapists",
  "clinical-diagnosis-imaging-ecg-and-lab-tests": "clinical-diagnosis-imaging-ecg-and-lab-tests",
  "post-operative-orthopaedic-rehabilitation": "post-operative-orthopaedic-rehabilitation",
  "pain-science-and-evidence-based-practice": "pain-science-and-evidence-based-practice",
  "gait-analysis-ergonomics-and-clinical-skills": "gait-analysis-ergonomics-and-clinical-skills",
  "manual-therapy-soft-tissue-and-manipulation-skills": "manual-therapy-soft-tissue-and-manipulation-skills",
  "sports-rehabilitation-and-return-to-sport": "sports-rehabilitation-and-return-to-sport",
  "geriatric-falls-and-frailty": "geriatric-falls-and-frailty",
  "paediatric-physiotherapy": "paediatric-physiotherapy",
  "womens-health-physiotherapy": "womens-health-physiotherapy",
  "cardiopulmonary-and-icu-physiotherapy": "cardiopulmonary-and-icu-physiotherapy",
  "neurological-rehabilitation": "neurological-rehabilitation",
  "acupuncture-western-medical": "acupuncture-western-medical",
  "taping-kinesiology-tape": "taping-kinesiology-tape",
  "myofascial-release": "myofascial-release",
  "exercise-therapy-prescription": "exercise-therapy-prescription",
  "mphil-msk-exam-ais-core-shoulder-spine": "mphil-exam-ais-core-shoulder-spine",
  "mphil-msk-exam-limbs-chronic-pain-osteoporosis": "mphil-exam-limbs-chronic-pain-osteoporosis",
  "mphil-msk-exam-fractures-as-mckenzie": "mphil-exam-fractures-as-mckenzie",
  "mphil-neuro-exam-movement-pd-ms-dementia": "mphil-neuro-exam-movement-pd-ms-dementia",
  "mphil-neuro-exam-stroke-tbi-technology": "mphil-neuro-exam-stroke-tbi-technology",
  "mphil-msk-exam-notebook-high-yield": "mphil-exam-notebook-high-yield",
};

const root = process.cwd();
const outDir = path.join(root, "public", "exam-data");
const check = process.argv.includes("--check");
let bad = 0;

fs.mkdirSync(outDir, { recursive: true });
for (const [slug, file] of Object.entries(EXAMS)) {
  const mod = (await import(pathToFileURL(path.join(root, "src/lib/courses/exams", `${file}.ts`)).href)) as { questions: { q: string; options: string[]; answer: number; why: string }[] };
  const json = JSON.stringify(mod.questions);
  const target = path.join(outDir, `${slug}.json`);
  if (check) {
    if (!fs.existsSync(target) || fs.readFileSync(target, "utf8") !== json) {
      console.error(`stale or missing: public/exam-data/${slug}.json (run npm run build:exam-data)`);
      bad += 1;
    }
  } else {
    fs.writeFileSync(target, json);
  }
}
if (check) {
  const known = new Set(Object.keys(EXAMS).map((s) => `${s}.json`));
  for (const f of fs.readdirSync(outDir)) if (!known.has(f)) { console.error(`unexpected file: public/exam-data/${f}`); bad += 1; }
  if (bad) process.exit(1);
  console.log(`exam-data OK (${Object.keys(EXAMS).length} courses)`);
} else {
  console.log(`wrote ${Object.keys(EXAMS).length} exam files to public/exam-data/`);
}
