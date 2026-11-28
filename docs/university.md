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
