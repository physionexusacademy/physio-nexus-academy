import type { Metadata } from "next";
import "@/components/tools/tools.css";
import PodcastLoader from "./PodcastLoader";

export const metadata: Metadata = {
  title: "Notes Podcast | Physio Nexus Academy",
  description: "Turn your own notes into a two-voice study conversation.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <PodcastLoader />;
}
