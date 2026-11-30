/**
 * The content data files in public/ (lesson texts, condition guides, manual-therapy chapters, skills, patient cases, exercise library ...).
 * Cloudflare serves files from public/ BEFORE the Worker runs, so without help the members-only gate could not cover them and anyone could read the
 * lessons by typing the file's address. wrangler.jsonc lists these prefixes in assets.run_worker_first, so the Worker (and the gate) sees the request
 * first; the Worker then serves the file itself through the ASSETS binding (custom-worker.ts). Pictures, icons, fonts and the 3D skeleton are not content
 * of this kind and stay served directly (fast, no Worker request).
 * Keep this list and wrangler.jsonc's run_worker_first identical (scripts/validate-site-members.ts checks it).
 */
export const GATED_ASSET_PREFIXES = [
  "/teacher-data/",
  "/conditions-data/",
  "/manual-therapy-data/",
  "/skills-data/",
  "/virtual-patient/",
  "/rehabverse-data/",
  "/ai-data/",
  "/related-data/",
  "/daily-content/",
] as const;

export const isGatedAsset = (pathname: string) => GATED_ASSET_PREFIXES.some((prefix) => pathname.startsWith(prefix));
