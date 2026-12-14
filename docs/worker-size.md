# Keeping the Cloudflare worker under its 3 MiB (gzip) limit

The deployed worker must stay below **3072 KiB gzip**. Measure it with `opennextjs-cloudflare build` followed by
`wrangler deploy --dry-run` ("Total Upload … gzip: …"). To find what grew, gzip `custom-worker.js` from the dry-run output
and diff it against the previous build (`diff` shows new `chunks/NNNN.js` modules; `grep -l GoTrueClient .next/server/chunks/*.js`
shows which chunks carry a Supabase client).

## What actually costs size (measured)
- **Server-rendered client components pull their imports into the worker.** A client component is still rendered on the
  server, so everything it imports statically ends up in the worker bundle. The Supabase browser client
  (`@/lib/supabase/client` → `@supabase/ssr` + `supabase-js`) is ~220 KB raw / **~85 KiB gzip**. The first version of the
  student-account screens imported it directly and the worker grew by ~90 KiB (2760 → 2850 KiB). Loading them client-only brought it back to 2763 KiB: the whole account feature now costs ~3 KiB of worker.
- **Fix: client-only screens.** Load anything that talks to Supabase (or is large and private) with
  `next/dynamic(..., { ssr: false })`, as the RehabVerse `*Loader.tsx` files and `AccountApp` / `StudentSync` do. The code then
  ships as a browser chunk (static asset, not counted) and never enters the worker. Do not `import()` it from a module that is
  reachable on the server either: the server build still emits a chunk for a plain dynamic `import()`.
- **Each route** adds its prerendered HTML and RSC payload: roughly **4–15 KiB gzip**. Prefer a view inside an existing route.
- Client-reference manifests (one per route, ~40 KB raw each) compress to ~53 KiB gzip in total, and adding a client component
  barely changes that. Not worth optimising.
- Static assets in `public/` and browser JS chunks are *not* counted. Content, models and large data belong there
  (fetched in the browser or through the `ASSETS` binding).

## Rules for new features
1. Put a feature on an existing route when it can live there (`/account` serves the landing page, forms and the whole
   My PNA dashboard from one client component).
2. Anything that imports the Supabase client, a 3D/AI library or a large dataset is loaded client-only (`ssr: false`).
3. Measure before and after every feature; a surprise of more than ~20 KiB means something heavy was imported statically.

## Cutting what the server never uses (Nov 2026)
Measured with the source maps of a `next build` (set `experimental.serverSourceMaps` in a scratch copy of `next.config.js` and attribute
the bytes of `.next/server/**/*.js` to their source files; the same on `.next/server/src/middleware.js`). The worker holds **three copies**
of the Supabase client (the server-component layer, the route/action layer and the edge middleware), so a dependency we do not use is paid
for three times:

- **Unused Supabase parts are stubbed in the server and edge builds** (`scripts/worker-stubs/`, wired in `next.config.js`): realtime
  sockets and `phoenix` (nothing opens a channel), the WebAuthn/passkey code in auth-js (a browser ceremony), and, in the middleware only,
  the storage and edge-functions clients. `npm run validate:worker-stubs` fails if source starts using them. The browser build is untouched.
- **A redirect-only page costs about 12 KiB** (page module + client-reference manifest) even though it never runs, because
  `next.config.js` redirects first. The old `/manual-therapy/world-approaches` pages were exactly that and are deleted (the redirects stay).
  Before adding a route that only redirects, add it to `redirects()` instead.
- Worker: 2,988.9 KiB before, **2,931.1 KiB** after (limit 3,072).

Largest remaining items (raw KB in the worker): `teacher/lesson-index.ts` 168 (moved out, see below), `daily-content/pool.generated.ts` 134 (moved out, see below), the manual-therapy data files (~700 together), zod (2 copies, ~170), `tailwind-merge` (2 copies, ~38).

## Chapter text lives in static files, not in the worker (Nov 2026)
The Manual Therapy chapter pages are prerendered, but the text they render (application guides, mechanisms, mastery guides, expert depth, Roman Urdu, stories,
worldwide deep chapters; about 760 KB of source, more than 200 KiB gzip) used to be imported by the page code and so travelled inside the worker.
It is now one static file per chapter, `public/manual-therapy-data/chapters/<slug>.json`, plus a small `index.json` for the encyclopedia cards:

- `npm run build:manual-therapy-data` writes them from the same content modules (edit a chapter's content, run it, commit the changed JSON).
  `src/lib/manual-therapy-chapter-build.ts` is the only code that imports those modules, and only the generator and the validator import it.
- The pages read them with `src/lib/manual-therapy-chapter-loader.ts`: the file in the repository when the pages are built, the ASSETS binding on Cloudflare
  if a page is ever rendered on request. A chapter that is listed but has no file fails the build (it is never turned into a 404).
- `npm run validate:manual-therapy-data` (a deploy gate) fails when a generated file is stale or not plain JSON, and when any of the heavy chapter modules
  becomes reachable from a page, layout, route or the middleware, printing the import chain. Components take the chapter data as props; do not import a
  heavy module back into a component to "just look something up".
- The rendered pages did not change: the visible markup, the JSON-LD and the `<head>` of all 337 prerendered Manual Therapy pages are identical to the build
  before, and the page data (the RSC payload) is the same set of rows (only the order of the rows and one framework row, `IconMark`, differ).

The regions pages followed in Nov 2026 (next section).

## The daily challenge's lesson questions are a static file (Nov 2026)
The 397 lesson-based questions of the Daily Clinical Challenge (`public/daily-content/pool.json`, written by `scripts/build-daily-pool.ts`) used to be a TypeScript module
(`pool.generated.ts`, ~54 KiB gzip inside the worker). They are now read at request time through the ASSETS binding by `src/lib/daily-pool-loader.ts` (the file in the repository
in the build and local development), which cut the worker from 3,004.3 to 2,962.0 KiB. `challengeQuestions()` / `publicDailyQuestions()` are therefore async.
- These questions are built from the PNA Teacher lessons, whose checks are public already (`public/teacher-data`), so the file adds no new exposure. The hand-written
  100-question bank, which is not published anywhere else, stays in the worker with its answers.
- `GET /api/daily-challenge/status` now also builds today's five questions and reports `"questions":5`; the deploy smoke test checks it, so a pool that cannot be read
  fails the deploy run (without writing anything to the database).
- After changing lessons, run `node --experimental-strip-types scripts/build-daily-pool.ts` and commit the changed `public/daily-content/pool.json`.

## The PNA Teacher lesson index is a static file (Nov 2026)
`src/lib/teacher/generated/lesson-index.json` (308 KB raw, ~67 KiB gzip) was imported by the learn pages, the sitemap, the AI assistant and two home components, so it travelled
inside the worker. It is now `public/teacher-data/index.json` (written by `npm run build:teacher-data`) and read with `loadLessonIndex()` / `getLessonMeta()` in
`src/lib/teacher/lesson-index.ts` (async; `src/lib/static-json.ts` reads the ASSETS binding on Cloudflare and the file in the build). Worker: 2,962.0 -> 2,905.0 KiB.
- The home page only needs the counts: `src/lib/teacher/counts.ts` (a tiny generated file). Do not import the index into a client component.
- The assistant's resource list is built at build time: `npm run build:ai-data` (also run by `build:teacher-data`) turns `src/lib/pna-ai/build-resources.ts` into
  `public/ai-data/resources.json`; `getLearningResources()` in `physio-nexus-ai-index.ts` only reads that file (the route answers 503 if it cannot be read).
  `validate:ai-data` fails the deploy if the file is stale. Never import `build-resources.ts` from app code: it pulls the condition keywords, site guide and technique lists into the worker.
- Checked on the real build: the HTML of all 662 prerendered pages is identical to the build before (the Hyderabad page differs between any two builds, because `locations/hyderabad`
  and `locations/[city]` both generate it); the flight (RSC) rows only differ by the extra suspense row of the now-async `TechniqueTeacher` and `/learn`.

## The regional manual-therapy guides are static files (Nov 2026)
The 288 regional guides (`manual-therapy-regional*.ts`, `-subtechniques`, `-priority-depth`, `-stories`, `-learning-labs`: about 230 KB of source) were imported by the regions pages,
the sitemap and the AI assistant. They are now `public/manual-therapy-data/regions/<slug>.json` plus `regions/index.json`, written by the same generator as the chapters
(`npm run build:manual-therapy-data`) and read with `loadRegionData()` / `loadRegionIndex()` in `manual-therapy-chapter-loader.ts`; the types and the one tiny function pages need
are in `src/lib/manual-therapy-regions.ts`. `validate:manual-therapy-data` now also fails if any of those modules becomes reachable from a page. Worker: 2,905.0 -> 2,835.6 KiB.
- `RegionalLearningLab` takes the lab as a prop instead of looking it up.
- The HTML of all 662 prerendered pages is identical to the build before.

Total since the 3,004.3 KiB measured on the deployed build: **2,835.6 KiB (-168.7 KiB)**.
- The conditions catalogue is a static file too: `public/conditions-data/catalog.json` (written by `npm run build:conditions-data`), read with the async
  `loadConditionCatalog()` / `getCondition()` in `src/lib/conditions/catalog.ts`. Do not import the JSON file from app code. With the assistant index above,
  this took the worker from 2,931.1 KiB to the size in the PR that made the change.
- The "Related" links are a static file as well: `public/related-data/related.json` (written by `npm run build:related-data`), read by the async
  `relatedForCondition()` / `conditionsLinkingTo()` in `src/lib/related/index.ts`.

## The public forms use `zod/mini` (Dec 2026)
The seven form schemas (contact, book order, appointment, home visit, workshop registration, the server-side appointment / home-visit schemas, and the book-order action) use
`zod/mini` instead of full `zod`. Same rules, same messages; full zod was ~57 KiB gzip of the worker (it was bundled for every server layer). Worker: 2,995.96 -> 2,938.95 KiB
(local `opennextjs-cloudflare build` + `wrangler deploy --dry-run`; CI reports about 17 KiB more than a local build). `npm run validate:form-schemas` checks them. Use `zod/mini`
for any new schema (checks go in `.check(...)`, e.g. `z.string().check(z.minLength(2, "msg"))`); do not import full `zod` again.
- Things that did NOT help (measured): making the browser Supabase client client-only on the server (no change, 2,996.6 KiB). The three Supabase auth copies sit in the
  server-component layer, the route/action layer and the middleware.

## More data moved to static files, and the stale /courses redirect (Dec 2026)
Measured with a local `opennextjs-cloudflare build` + `wrangler deploy --dry-run`: **3,118.0 -> 2,990.5 KiB gzip (-127.5 KiB)**. All HTML of the pages checked (`/learn`, a learning path, `/msk-special-tests`, `/manual-therapy`, a world chapter, a course) is byte-identical to the live site.
- **PNA Teacher learning paths** (`teacher/paths-data.ts`, 116 KB source) -> `public/teacher-data/paths.json`, read with `loadTeacherPaths()` / `getTeacherPath()` in `teacher/paths.ts` (server-only). The two helpers the client components need (`recommendPathSlug`, `stepsPerDay`) are in the tiny `teacher/path-picks.ts`, so the 116 KB no longer travels to the browser either. `WelcomeChat` gets the paths as a prop. `validate:teacher` fails if app code imports `paths-data`. -44.8 KiB.
- **Certified courses** (`courses/catalog-data.ts`), **MSK special tests** (`msk-special-tests*.ts`), **worldwide manual-therapy approaches** and the **classic techniques** (`manual-therapy-world.ts`, `all-manual-therapy.ts`) -> static JSON, generated by ONE script: `npm run build:offloaded-data` (`scripts/build-offloaded-data.ts`). `npm run validate:offloaded-data` (a deploy gate) fails if a file is stale or app code imports a source module again. To offload another data set, add it to `DATASETS` there and read it with `readStaticJson`.
  The source modules must be importable by plain Node (`node --experimental-strip-types`): relative imports with a `.ts` extension, no `@/` aliases (that is why the `msk-special-tests*.ts` and `all-manual-therapy.ts` imports changed).
- The old `/courses` -> `/learn` redirect in `next.config.js` was left over from the retired-sections clean-up and made the real `/courses` hub (and the homepage "Certified Courses" card) unreachable; it is removed.
- Not worth doing (checked): the symptom checker and RehabVerse screens are already client-only; the Teacher subjects and the atlas are imported by client components, so offloading them would put the data into the page payload instead.
