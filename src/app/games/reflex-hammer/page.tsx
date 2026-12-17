import { redirect } from "next/navigation";

/** The old 2D Reflex Hammer drill is now part of Neuro Exam (3D patient, real hammer, dermatomes and myotomes). */
export default function Page() {
  redirect("/games/neuro-clinic");
}
