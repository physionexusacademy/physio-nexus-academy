"use client";

import dynamic from "next/dynamic";

/** The 3D scene, the model index and the texts load in the browser only, so none of it becomes part of the Cloudflare Worker (which has a size limit). */
const Explorer = dynamic(() => import("./Explorer"), {
  ssr: false,
  loading: () => <div className="ax-shell"><div className="ax-loading" aria-busy="true">Loading the 3D Body Explorer…</div></div>,
});

export default function ExplorerLoader() {
  return <Explorer />;
}
