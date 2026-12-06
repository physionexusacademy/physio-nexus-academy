import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DaySessionLoader } from "@/components/rehabverse/DaySessionLoader";
import { RehabError, getSession, rpc } from "@/lib/rehabverse/api";
import { requirePatient } from "@/lib/rehabverse/guard";
import { aiAssistAllowed } from "@/lib/rehabverse/ai-access";
import { liveStudyRules } from "@/lib/research-room/live";

export const metadata: Metadata = { title: "Today's session", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function DayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { patient } = await requirePatient();
  try {
    // The database only returns a day that belongs to the signed-in patient.
    const data = await getSession(id);
    // the exercise coach and the check-in assistant are offered only when the admin has switched AI on for this patient (checked again on the server for every message)
    // the camera form check is part of the AI layer, and while a study recruits it is offered only if the study's rules include it
    const [ai, rules] = await Promise.all([aiAssistAllowed(), liveStudyRules(patient.id)]);
    // while a study recruits the camera is also kept off until a validation record exists (the database checks the same thing again when a camera set is saved)
    const validated = rules.recruiting ? await rpc<{ camera: boolean }>("rehab_my_features").then((f) => f.camera === true).catch(() => false) : true;
    return <DaySessionLoader data={data} ai={ai} camera={ai && rules.camera && validated} preferredLanguage={patient.preferred_language} />;
  } catch (error) {
    if (error instanceof RehabError) notFound();
    throw error;
  }
}
