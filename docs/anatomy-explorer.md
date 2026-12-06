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
