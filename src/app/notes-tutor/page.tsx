import type { Metadata } from "next";
import { NotesTutor } from "@/components/tools/NotesTutor";

export const metadata: Metadata = {
  title: "Notes Tutor | Physio Nexus Academy",
  description: "Upload your notes as a PDF and listen to every section explained step by step, in simple English or Roman Urdu.",
  alternates: { canonical: "https://physionexusacademy.com/notes-tutor" },
};

export default function Page() {
  return <NotesTutor />;
}
