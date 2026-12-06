# 3D Body Explorer (/anatomy-explorer)

One whole 3D body built from the Anatomy Lens model (BodyParts3D, CC BY 4.0).

- Drag to rotate, scroll/pinch to zoom, tap a structure to select it.
- Layer chips: bone, muscle, tendon, ligament, disc, nerve, vessel (tap = toggle, double-tap = only that layer).
- "Show only it" isolates the selected structure; "Highlight it" dims the rest; "Hide it" peels it away to see what lies beneath.
- Tapping a body area (or an area chip) lists the common problems for that area (from the Anatomy Lens `problems` list) and opens a short treatment card built from `/conditions-data/<slug>.json`, with red flags and a link to the full guide.
- Nerves and arteries are approximate schematic guides, not exact anatomy. Educational, not a diagnosis.
- Browser-only (dynamic import, `ssr:false`) so the Cloudflare Worker size is unchanged. No camera, nothing sent out.

Models: the explorer loads a light copy (`public/anatomy-explorer/models`, ~5 MB, made by `node scripts/optimize-explorer-models.mjs`: fewer triangles, quantised, meshopt-compressed); the Anatomy Lens keeps the full-detail files.
Code: `src/app/anatomy-explorer/`, `src/components/anatomy-explorer/explorer-engine.ts`, `src/lib/anatomy-explorer/`.
Check: `npm run validate:anatomy-explorer`.

## Accuracy (what is real, what is a guide, what is missing)
- Real (BodyParts3D 4.0, one average adult male): bones, ~55 muscles incl. the external oblique, spinal discs, a few ligaments. Left/right and joint positions checked on the model (343 sided structures, none on the wrong side).
- Guide, marked "(approx.)": nerves, main arteries (`src/components/anatomy-lens/schematic.ts`), the four knee ligaments and the patellar tendon (`addConnective()` in the engine, drawn between the real bones on screen).
- Not in the source ("unavailable" in the pack): sternum, internal oblique, transversus abdominis, rectus abdominis, latissimus dorsi, multifidus, menisci, labrum, rotator cuff tendons, spinal cord, organs, fascia, skin. The page lists these.
- The abdominal muscle file is kept in `scripts/anatomy-explorer/source/` and compressed by `scripts/optimize-explorer-models.mjs`.
- Problem lists, treatment cards and descriptions are general education, pending physiotherapist review.

## Links from the rest of the site
Plain links (nothing of the 3D code or models loads on those pages); helper: `src/lib/anatomy-explorer/links.ts`.
- Condition guides: "See the <area> in the 3D body" (`?area=`), from the Anatomy Lens problem lists, else the guide's own body area (not for heart/lung/neuro/whole-body guides).
- Lectures (`/learn/<slug>`): anatomy lessons and kinesiology lessons whose title names exactly one body area; none for several areas, the pelvic floor, diaphragm, nerve-injury and skills lessons.
- RehabVerse exercises (clinical details): "See these muscles in the 3D body" (`?focus=slug,slug`) when the "targets" line names muscles the model has.
- The explorer reads `?area=` and `?focus=` once the model has loaded.

## Quiz ("Quiz me")
Tap the structure that is asked for ("Tap the left biceps brachii"): 10 questions per round, muscles / bones / both, "common" (about 40 structures every first-year student should know) or "all". Only the layer asked about is shown; a wrong answer shows the right structure and the tapped one; nothing is sent or stored. Logic: `src/lib/anatomy-explorer/quiz.ts` (tested in the validator). Deep structures (e.g. subscapularis, psoas) are left out of "common" because they cannot be seen from the front.
