"use client";

import dynamic from "next/dynamic";

/** The podcast tool runs only in the browser, so it is loaded there and never added to the server bundle. */
const NotesPodcast = dynamic(() => import("@/components/tools/NotesPodcast").then((m) => m.NotesPodcast), {
  ssr: false,
  loading: () => <main className="tl"><p aria-busy="true">Loading…</p></main>,
});

export default function PodcastLoader() {
  return <NotesPodcast />;
}
