/**
 * The pelvic floor squeeze cannot be seen by a camera, so it is measured the way pelvic health physiotherapy measures it away from the clinic:
 * the patient times her own holds and counts her own reps (the PERFECT scheme: Power, Endurance, Repetitions, Fast contractions, Every contraction Timed)
 * and, only if she wishes, says how her bladder control feels (no counting of leaks or pads: private and gentle). The log is written into the feedback note, so it reaches the physiotherapist through the
 * existing feedback with no new database table. Held on the device until sent.
 */
export const PELVIC_IDS = ["kegel-quick-flicks", "kegel-hold-and-count", "kegel-side-lying", "kegel-standing", "the-knack", "pelvic-floor-bridge", "pelvic-floor-lying", "pelvic-floor-sitting"];
export const hasPelvic = (ids: string[]) => ids.some((i) => PELVIC_IDS.includes(i));

export type PelvicLogData = { hold?: number; reps?: number; flicks?: number; comfort?: "better" | "same" | "worse"; effort?: number };
const key = (id: string) => `pna-pf-${id}`;
export const PELVIC_EVENT = "pna-pf-change";

export function readPelvic(id: string): PelvicLogData {
  try { return JSON.parse(sessionStorage.getItem(key(id)) ?? "{}") as PelvicLogData; } catch { return {}; }
}
export function writePelvic(id: string, d: PelvicLogData) {
  try { sessionStorage.setItem(key(id), JSON.stringify(d)); } catch { /* private mode: the note simply stays empty */ }
  try { window.dispatchEvent(new Event(PELVIC_EVENT)); } catch { /* ignore */ }
}
/** One plain line for the physiotherapist; empty when nothing was logged. */
export function pelvicSummary(d: PelvicLogData): string {
  const parts: string[] = [];
  if (d.hold != null) parts.push(`longest hold ${d.hold} s`);
  if (d.reps != null) parts.push(`${d.reps} holds done`);
  if (d.flicks != null) parts.push(`${d.flicks} quick flicks`);
  if (d.effort != null) parts.push(`effort ${d.effort}/10`);
  if (d.comfort) parts.push(`bladder control feels ${d.comfort}`);
  return parts.length ? `Pelvic floor log (self-timed): ${parts.join(", ")}.` : "";
}
