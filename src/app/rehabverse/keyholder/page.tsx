import type { Metadata } from "next";
import { KeyholderRoom } from "@/components/rehabverse/research-room/KeyholderRoom";

export const metadata: Metadata = { title: "Study key holder", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** The study's key holder. Access is checked by the database on every call; the page itself shows nothing to anyone else. */
export default function KeyholderPage() {
  return <div className="container-content pb-20 pt-6 sm:pt-9"><KeyholderRoom /></div>;
}
