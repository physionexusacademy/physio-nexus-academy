# PNA University — handoff for the next Claude Code session

Read this first, then `docs/university.md`. It explains what PNA University is, how the lectures are made, how to deploy, and what to do next.

## 1. The goal (in the owner's words, translated)

The owner is a physiotherapist and runs Physio Nexus Academy (physionexusacademy.com). They want **PNA University** to feel like
"entering the best university in the world": a separate section laid out like a real DPT (Doctor of Physical Therapy) programme,
Year 1 to Year 5, every core subject, every topic taught as a proper lecture.

- **Non-clinical subjects are left out on purpose** (English, Pakistan Studies, Islamic Studies, computing). Do not add them.
- The existing **PNA Teacher** lessons (`/learn`) stay as they are. University topics link to them where they fit.
- The lecture style is the **PNA Teacher style** (bilingual, interactive, case-based). The owner likes it; keep it.
- **Keep the Cloudflare worker small** (see section 5). This is a hard rule.
- Talk to the owner in **Roman Urdu**, short and clear. They are not a programmer.

## 2. Where things are

| What | Where |
|---|---|
| Curriculum (5 years, 40 courses, 394 topics) | `content/university/curriculum.json` |
| A topic | `{ "t": "Title" }`, or `{ "t": "Title", "lesson": "<slug>" }` once it has a lecture |
| University pages | `src/app/university/[[...slug]]/page.tsx` (one route: `/university` and `/university/year/1`–`5`; each course is a section `#dpt-101`) |
| Look | `src/app/university/university.css` (navy and gold, its own light look), `src/components/university/*` |
| Data loader (reads JSON from disk at build time, never bundled) | `src/lib/university/load.ts` |
| Checks for the curriculum | `scripts/build-university-data.ts` (`npm run build:university-data`, `npm run validate:university`) |
| Lectures (PNA Teacher lessons) | `src/lib/teacher/lessons/authored/NNN-slug.pna` |
| Lesson parser (format rules and error messages) | `src/lib/teacher/authored.ts` |
| Areas / categories / subjects | `src/lib/teacher/types.ts` (`TeacherArea`), `categories.ts`, `subjects.ts` |
| Built lesson data (generated, committed) | `public/teacher-data/` (`index.json`, `flashcards.json`, `lessons/<slug>.json`) |

The **last lesson file is `189-blood-groups.pna`**. The next new file is `190-...`.

## 3. Progress so far

- Phase 1 (done): campus, years, courses, syllabus, admission card, progress from PNA Teacher.
- **DPT-101 Human Anatomy I: 17/17 topics taught. DPT-102 Human Physiology I: 14/14.** (Lessons 165–189, PR #312, live.)
- 239 of 394 topics now have a lecture. Coverage per course: run
  `node -e 'const d=require("./content/university/curriculum.json");for(const y of d.years)for(const c of y.courses){const t=c.units.flatMap(u=>u.topics);console.log(c.code,c.title,t.filter(x=>x.lesson).length+"/"+t.length)}'`

### Next: the rest of Year 1 (55 topics)

Work course by course, in this order. Each topic becomes one lecture.

- **DPT-105 Human Anatomy II** (12): Pelvic girdle and hip joint; Gluteal muscles and their roles; Femoral triangle and adductor canal; Compartments of the thigh; Knee joint: ligaments and menisci; Compartments of the leg; Ankle and subtalar joints; Arches of the foot; Muscles and retinacula of the foot; Anterior abdominal wall and core muscles; Pelvic floor muscles; Lumbosacral plexus
- **DPT-106 Human Physiology II** (10): Cardiac muscle and conduction; Cardiac output and its control; Blood pressure regulation; Mechanics of breathing; Lung volumes and capacities; Gas exchange and transport; Kidney function; Fluid balance; Acid-base balance; Heart and lung responses to exercise
- **DPT-103 Kinesiology I** (7): Planes, axes and degrees of freedom; Osteokinematics and arthrokinematics; Close-packed and loose-packed positions; Agonist, antagonist and synergist roles; Length-tension and force-velocity relationships; Centre of gravity and base of support; Stability and equilibrium
- **DPT-107 Kinesiology II** (9): Shoulder complex; Elbow and forearm; Wrist and hand; Hip; Knee and patellofemoral joint; Ankle and foot; Cervical, thoracic and lumbar spine; Muscle activity during gait; Common gait deviations
- **DPT-104 Biochemistry I** (11) and **DPT-108 Biochemistry II** (6): see the curriculum file.

**Before writing a topic, check whether a PNA Teacher lesson already covers it.** List the slugs with
`node -e 'console.log(require("./public/teacher-data/index.json").map(l=>l.slug).join("\n"))'`. If one fits well, just add `"lesson": "<slug>"`
to the topic; do not write a duplicate. Some Kinesiology topics may already be covered (for example `convex-concave-rule`, `scapulohumeral-rhythm`).

New areas may be needed, such as `"Biochemistry"` or `"Kinesiology"`. To add one, add it to `TeacherArea` in `types.ts`, add it to a category's
`areas` in `categories.ts`, and add a unit for it in a subject in `subjects.ts`. Lessons 165–189 did this for Anatomy and Physiology; copy that.
Kinesiology can also use the existing `"Movement Science"` area.

## 4. How to write a lecture (the `.pna` format)

**Copy an existing lesson as the template**, for example `178-heart-great-vessels-overview.pna` or `188-haemostasis-clotting.pna`. Every lecture
has these parts, in this order:

```
slug: kebab-case-slug            (must match the file name after the number)
title: Main title — short subtitle
area: Anatomy                    (a TeacherArea value)
level: Foundation                (or Clinical)
best: 1st year
minutes: 10
hook: English || Roman Urdu
goal: By the end, you'll ... || End tak aap ...

say: The core teaching, **bold** key terms || Roman Urdu
analogy: An everyday comparison || Roman Urdu
steps: Steps heading || Roman Urdu
step: Title :: detail || Title UR :: detail UR        (4 step lines)

check: Question || Roman Urdu
ok: answer || UR || feedback || feedback UR           (1 ok)
no: answer || UR || why wrong || why wrong UR         (2 no)
compare: Table title || UR
head: Col1 || UR ;; Col2 || UR ;; Col3 || UR           (EXACTLY 3 columns, " ;; " between cells)
row: a || UR ;; b || UR ;; c || UR                     (3 rows)
memory: A memory trick || UR
mistake: A common mistake and how to avoid it || UR
check: ...   (second check, same shape)
check: ...   (third check)
clinic: How it applies in physiotherapy || UR
reveal: Question || Q UR || Answer || Answer UR
case: patient || assessment || treatment || reassessment   (English, 4 parts)
summary: point || UR             (3 lines)
card: Q || Q UR || A || A UR      (4 flashcards)
deeper: Title || /learn/<existing-slug> || note || note UR   (2 lines; the link MUST exist)
source: Full citation || search terms                        (2 real sources)
```

Rules that matter:
- **Every text field is `English || Roman Urdu`.** Inside a `compare` row, cells are separated by ` ;; `, not `||`. One wrong separator breaks the build
  (the error names the file and line).
- `deeper:` links must point to lessons that exist (or that you write in the same batch). The validator fails otherwise.
- **Sources must be real.** Use standard textbooks: Moore *Clinically Oriented Anatomy* 8e (2018), Drake *Gray's Anatomy for Students* 4e (2020),
  Neumann *Kinesiology of the Musculoskeletal System* 3e (2017), Levangie *Joint Structure and Function* 6e (2019), Hall *Guyton and Hall Medical
  Physiology* 14e (2021), Barrett *Ganong's Review of Medical Physiology* 26e (2019), plus real guidelines and papers (NICE, BTS, GINA, ISL…). Never invent a citation.
- Clinical content must be safe: red flags, when to stop and refer, local guidance. Use plain English and natural Roman Urdu, as in the existing lessons.

After writing, run:
```
npm run build:teacher-data && npm run validate:teacher
```
Then add the `"lesson"` slugs to the topics in `content/university/curriculum.json`. Keep topic titles unchanged and unique within the course,
and keep at least 2 topics per unit. Then run:
```
npm run build:university-data && npm run validate:university
```

## 5. Worker size (hard limit)

The site runs on Cloudflare Workers (Next.js 15 + OpenNext). The worker must stay **under 3072 KiB gzip**. It is **about 2994 KiB** now.

- Lectures are JSON files in `public/` (static assets). They cost almost nothing (25 lessons added about 4.6 KiB).
- **Do not add new routes or prebuilt pages to PNA University.** Each prebuilt page adds about 1 KiB of manifest; each route about 20 KiB.
  The validator enforces one route and six pages.
- **Never import `curriculum.json` from a page or component**, because that would bundle it into the worker. Only `load.ts` reads it, with `fs`.
- Measure after big changes:
  `npx opennextjs-cloudflare build && npx wrangler deploy --dry-run --outdir /tmp/wdry` (read the "Total Upload … gzip" line).

## 6. Deploy

- Production deploys when a PR is merged into **`cloudflare-deploy`** (workflow `.github/workflows/deploy-cloudflare-production.yml`, about 69 checks).
- Process: work on your own branch, then run the checks locally (the `npm run validate:*` and `node scripts/...` steps in that workflow).
  Then commit, push, open a PR into `cloudflare-deploy`, and squash-merge it.
  - Use the PR number the create call returns; never guess it.
  - Pass the full 40-character head SHA as `expectedHeadSha` when merging.
- After merging, bring your branch up to date: `git fetch origin cloudflare-deploy && git merge origin/cloudflare-deploy`, then push.
- Check it is live: `curl -s -o /dev/null -w "%{http_code}" https://physionexusacademy.com/teacher-data/lessons/<slug>.json` should return 200.
  Then check `/learn/<slug>` and `/university/year/1`.
- Never force-push. **Never change the production database** (Supabase) without the owner's explicit approval each time.
  The "members only" switch is the owner's choice; leave it as it is.

## 7. Pitfalls already hit

- A `compare` table needs exactly 3 columns. A 4-column table fails the build.
- A `||` typed where ` ;; ` belongs inside a compare row fails the build ("expected English || Roman Urdu, got 4 parts").
- A `deeper:` link to a lesson not yet written fails validation. Write that lesson in the same batch, or link an existing one.
- Do not commit `tsconfig.tsbuildinfo` changes (`git checkout tsconfig.tsbuildinfo`).
- CSS: never use `--a` as a colour variable; a registered `@property --a` exists. Files named `dark-zone*.css` are auto-scoped to dark mode.

## 8. Good batch size

About 10–14 lectures per PR, one course at a time. Then:
1. Build and validate.
2. Link the curriculum.
3. Run the workflow checks.
4. Deploy and check it is live.
5. Tell the owner in Roman Urdu what was added, the new course coverage, and the worker size.
