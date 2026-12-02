"use client";

import dynamic from "next/dynamic";

/**
 * The Anatomy Lens loads in the browser only, so the 3D engine, the body-finder and the anatomy texts never become part of the Cloudflare Worker, which has a size limit.
 * The words above it are rendered on the server so search engines and slow phones see them at once.
 */
const AnatomyLens = dynamic(() => import("./AnatomyLens"), {
  ssr: false,
  loading: () => <div className="al-shell"><div className="al-card" aria-busy="true">Loading the Anatomy Lens…</div></div>,
});

export default function AnatomyLensLoader() {
  return <AnatomyLens />;
}
