import type { ExamRoom, PatientPosition, Outfit } from "@/lib/virtual-patient/engine";

/** Opens the Virtual Patient room (rigged CC0 body, PNA clinic) inside `host`. Browser only; called from client-side dynamic code so it never reaches the Worker. */
export async function openRoom(host: HTMLElement, opts: { position?: PatientPosition; outfit?: Outfit; onProgress?: (pct: number) => void; isStopped?: () => boolean }): Promise<ExamRoom | null> {
  const eng = await import("@/lib/virtual-patient/engine");
  if (opts.isStopped?.()) return null;
  if (!eng.webglAvailable()) return null;
  const exam = new eng.ExamRoom(host);
  try { await exam.load("/virtual-patient/patient.glb", (f) => opts.onProgress?.(Math.round(f * 100))); } catch { exam.dispose(); return null; }
  if (opts.isStopped?.()) { exam.dispose(); return null; }
  void exam.setClinic(true);
  exam.setOutfit(opts.outfit ?? "sport");
  exam.setPosition(opts.position ?? "standing", false);
  exam.placeOnSupport();
  return exam;
}
