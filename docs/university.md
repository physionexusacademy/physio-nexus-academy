# PNA University (`/university`)

A separate section laid out like a university: the five years of the Doctor of Physical Therapy (DPT), each core course with a code, credit hours,
semester, summary, learning outcomes, recommended textbooks and an outline of units and topics. Non-clinical subjects (English, Pakistan Studies,
Islamic Studies, computing) are left out on purpose. The PNA Teacher section (`/learn`) is unchanged; a topic links to a PNA Teacher lesson where one
fits, and shows "In preparation" where none exists yet.

- **Data:** `content/university/curriculum.json` (5 years, 40 courses, 394 topics). It follows the usual HEC course outline; universities differ in
  names, order and credit hours.
- **Worker size:** one route (`src/app/university/[[...slug]]`) prebuilds six pages: the campus and the five years. Each course is a full section of
  its year's page (`/university/year/1#dpt-101`), because every prebuilt page adds entries to the manifests the worker carries (46 pages cost about
  40 KiB; six cost a few). `src/lib/university/load.ts` reads the curriculum from disk at build time, so it is not bundled; only
  `src/lib/university/generated/routes.json` (the year numbers) is imported, by the sitemap.
- **Pages:** `/university` (campus, admission card, the five years) and `/university/year/<n>` (course cards, then every course's outline).
- **Progress:** `UniProgress` marks finished lectures from the PNA Teacher progress kept on the device; the student card is kept in `localStorage`
  (`pna-university-v1`). Nothing is sent to the server.
- **Look:** `src/app/university/university.css`, deep navy and gold with each year's colour, with its own light look; the dark-zone generator skips it.

## Adding or changing a topic

Edit `content/university/curriculum.json` (a topic is `{ "t": "title" }` or `{ "t": "title", "lesson": "<PNA Teacher slug>" }`), then run
`npm run build:university-data`. `npm run validate:university` (in the deploy workflow) checks the codes, semesters, units and that every lesson link
exists, and that no page imports the curriculum.

## Writing a lecture: language rules (owner's instructions)

- **English stays English.** Every bilingual field is `English || Roman Urdu`. A `step:` line is `title :: detail || title UR :: detail UR`; the English
  view shows only the English half. `validate:teacher` fails if a raw `||`, ` :: ` or ` ;; ` reaches the reader.
- **Roman Urdu is the everyday English-Urdu mix**, the way students and patients speak: keep medical and common words in English
  ("Har lung pleura ki double layer mein wrapped hota hai"), never bookish Urdu ("Har phephra pleura ki dohri teh mein lipta hai").
  Use lung, chest, wall, layer, fluid, change, movement, evidence, symptoms, severe, consent, diagnosis, speed, around, etc.
- `scripts/roman-urdu-plain.mjs` lists the heavy words with their plain form. `node scripts/roman-urdu-plain.mjs` rewrites lesson sources;
  `--check` (part of `validate:teacher`) fails on any of them. Add new heavy words to its list when you meet them.
- The lesson chat ("Mission Console") stays dark in both looks; light-mode surface rules skip `.pna-console` so its light text keeps a dark background.

## Semester order (December 2026)

The courses now follow the HEC DPT scheme (the 2025 batch sheet): Year 1 = semesters I-II, Year 2 = III-IV, Year 3 = V-VI, Year 4 = VII-VIII, Year 5 = IX-X. Course codes are DPT-<year><nn> in semester order (DPT-101 Anatomy I ... DPT-511 Geriatric). The 2025 sheet also lists general-education courses (English, Quran, Pakistan Studies and so on) and Supervised Clinical Practice I-VI; those are not taught as PNA lectures, so they are not in the curriculum. Old codes (DPT-104 Biochemistry I and so on) were retired; the lessons were all kept and re-homed.
