/**
 * Accuracy check log: the user types a reference measurement (a goniometer reading, a hand count of steps, a stopwatch time) next to what the camera measured.
 * Rows stay in this browser only and can be downloaded as a CSV for a validation study. Nothing is uploaded.
 */
export type AccuracyRow = { at: string; tool: string; finding: string; camera: number; reference: number; unit: string; note: string };
const KEY = "pna-bodylab-accuracy-v1";
const MAX = 500;
/** Findings a person can check by hand: id -> what to measure with. */
export const REFERENCE_KIND: Record<string, { en: string; ur: string; unit: string }> = {
  cadence: { en: "Count your steps for the same clip and enter steps per minute", ur: "Isi clip ke qadam gin kar steps per minute likhein", unit: "steps/min" },
  holdSeconds: { en: "Time the hold with a stopwatch (seconds)", ur: "Stopwatch se hold ka waqt likhein (second)", unit: "s" },
  rom_knee: { en: "Goniometer reading for this joint (degrees)", ur: "Is joint ki goniometer reading (degrees)", unit: "deg" },
  rom_elbow: { en: "Goniometer reading for this joint (degrees)", ur: "Is joint ki goniometer reading (degrees)", unit: "deg" },
  rom_shoulderAbd: { en: "Goniometer reading for this joint (degrees)", ur: "Is joint ki goniometer reading (degrees)", unit: "deg" },
  rom_shoulderFlex: { en: "Goniometer reading for this joint (degrees)", ur: "Is joint ki goniometer reading (degrees)", unit: "deg" },
  rom_hip: { en: "Goniometer reading for this joint (degrees)", ur: "Is joint ki goniometer reading (degrees)", unit: "deg" },
  rom_trunk: { en: "Inclinometer or goniometer reading (degrees)", ur: "Inclinometer ya goniometer reading (degrees)", unit: "deg" },
};
export function loadAccuracy(): AccuracyRow[] {
  try { const raw = JSON.parse(window.localStorage.getItem(KEY) ?? "[]"); return Array.isArray(raw) ? raw : []; } catch { return []; }
}
export function saveAccuracy(row: AccuracyRow) {
  try { window.localStorage.setItem(KEY, JSON.stringify([...loadAccuracy(), row].slice(-MAX))); window.dispatchEvent(new Event("pna-bodylab-accuracy")); return true; } catch { return false; }
}
export function clearAccuracy() { try { window.localStorage.removeItem(KEY); window.dispatchEvent(new Event("pna-bodylab-accuracy")); } catch { /* ignore */ } }
const q = (s: string | number) => `"${String(s).replace(/"/g, '""')}"`;
export const accuracyCsv = (rows: AccuracyRow[]) => ["time,tool,finding,camera,reference,error,unit,note", ...rows.map((r) => [q(r.at), q(r.tool), q(r.finding), r.camera, r.reference, Math.round((r.camera - r.reference) * 10) / 10, q(r.unit), q(r.note)].join(","))].join("\n");
/** mean absolute error and bias per finding, for the on-screen summary */
export function accuracySummary(rows: AccuracyRow[]) {
  const by = new Map<string, number[]>();
  for (const r of rows) by.set(r.finding, [...(by.get(r.finding) ?? []), r.camera - r.reference]);
  return [...by].map(([finding, e]) => ({ finding, n: e.length, mae: Math.round((e.reduce((a, b) => a + Math.abs(b), 0) / e.length) * 10) / 10, bias: Math.round((e.reduce((a, b) => a + b, 0) / e.length) * 10) / 10 }));
}
