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

Lesson files are numbered; check the highest number with `ls src/lib/teacher/lessons/authored | sort -V | tail -1` (244 after Year 1) and use the next one.

## 3. Progress so far

- **All five years are complete: every one of the 394 topics in all 40 courses has a lecture** (PRs #312, #315–#327).
- New PNA Teacher areas added for the university: Anatomy, Physiology, Biochemistry, Pathology, Professional Practice.
- Check coverage at any time:
  `node -e 'const d=require("./content/university/curriculum.json");for(const y of d.years)for(const c of y.courses){const t=c.units.flatMap(u=>u.topics);console.log(c.code,c.title,t.filter(x=>x.lesson).length+"/"+t.length)}'`

### Phase 2: full syllabus (in progress)

Each course is being expanded to its full HEC syllabus (about 25–35 topics), one course per PR, core subjects first. Add new topics to the
existing units (keep titles unique), reuse an existing lesson where one fits, and write the rest. Done so far: DPT-101 Human Anatomy I (17 → 30 topics), DPT-102 Human Physiology I (14 → 26), DPT-103 Kinesiology I (13 → 30), DPT-104 Biochemistry I (11 → 22), DPT-105 Human Anatomy II (14 → 29), DPT-106 Human Physiology II (14 → 28), DPT-107 Kinesiology II (15 → 27), DPT-108 Biochemistry II (8 → 21). Year 1 is now fully expanded. Year 2 is also expanded (lessons 426–469): DPT-201 (23 topics), DPT-202 (21), DPT-203 (15), DPT-204 (16), DPT-205 (13), DPT-206 (17), DPT-207 (13), DPT-208 (12). Year 3 is also expanded (lessons 470–500): DPT-301 (17 topics), DPT-302 (13), DPT-303 (12), DPT-304 (13), DPT-305 (9), DPT-306 (13), DPT-307 (17), DPT-308 (10), DPT-309 (10). Year 4 is expanded too (lessons 501–516): DPT-401 (20 topics), DPT-402 (18), DPT-403 (30, lessons 563–569), DPT-404 (9), DPT-405 (9), DPT-406 (10), DPT-407 (11); these courses can still take more topics. Year 5 now has new lectures (517–528) in every course (DPT-501 10 topics, DPT-502 10, DPT-503 9, DPT-504 7, DPT-505 7, DPT-506 8, DPT-507 6, DPT-508 7); every course can still take more topics, so keep adding lectures where the HEC syllabus is not yet covered.

### Possible next steps (ask the owner first)

1. Phase 2 ideas: course-level quizzes or end-of-year exams, printable syllabi, or a study planner per year.
2. Review and deepen older PNA Teacher lessons that the university links to, keeping the same format.
3. If new topics are added to the curriculum, write a lecture for each and link it with `"lesson"`.

**Lesson file numbering:** check the highest number with `ls src/lib/teacher/lessons/authored | sort -V | tail -1` (530 after the latest lectures) and use the next one.

**Search pitfall:** lesson titles and slugs feed the site AI search (`npm run validate:ai`). A lesson named like a site service (for example "home visits") can outrank the
service page; rename the lesson rather than changing the AI code.

**Roman Urdu style (owner's rule, enforced):** plain spoken English-Urdu mix, not bookish Urdu: "Har lung pleura ki double layer mein wrapped hota
hai", not "Har phephra pleura ki dohri teh mein lipta hai". Medical and common words stay in English. `npm run validate:teacher` runs
`node scripts/roman-urdu-plain.mjs --check`; `node scripts/roman-urdu-plain.mjs` rewrites heavy words in place. Copy the style of
`238-energy-systems-during-exercise.pna` or `244-bone-and-calcium-metabolism.pna`.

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


## Update: Years 4 and 5 expansion (round 2)

Topic counts now (lessons 553-598 are new): DPT-401 40, 402 37, 403 30, 404 29, 405 25, 406 28, 407 27, 501 25, 502 27, 503 31, 504 25, 505 23, 506 28, 507 25, 508 23
(880 topics, all with a lecture). Still below the 30-topic target: 404 (+1), 405 (+5), 406 (+2), 407 (+3), 501 (+5), 502 (+3), 504 (+5), 505 (+7), 506 (+2), 507 (+5), 508 (+7).
Many topics reuse existing PNA Teacher lessons (cross-links); new lessons were written for the real gaps. New lessons are AI-drafted and need Dr. Raza's clinical review; verify references on PubMed.

### Update: Years 4 and 5 to 30 topics (round 3)
Lessons 599–604 added (athlete screening, return to play, methods writing, viva, SMA, diabetic foot screening) plus cross-links. Every Year 4/5 course now has at least 30 topics (926 topics in total). New lessons are AI-written and still need Dr. Raza's clinical review and PubMed checking of references.
