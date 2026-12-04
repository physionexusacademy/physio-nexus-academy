/** A CSV with a fixed set of columns, in the order given. Text that starts with = + - @ is prefixed so a spreadsheet cannot run it as a formula. */
export function toCsv(rows: Record<string, unknown>[], columns: string[]): string {
  const cell = (v: unknown) => {
    if (v === null || v === undefined) return "";
    let s = String(v);
    if (/^[=+\-@\t\r]/.test(s) && typeof v === "string") s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.join(","), ...rows.map((r) => columns.map((c) => cell(r[c])).join(","))].join("\n") + "\n";
}

/** The columns of the key holder's rows. Anything the database adds that is not on this list is not written to the file (see DATA_DICTIONARY.md). */
export const EXPORT_COLUMNS = [
  "participant", "grp", "timepoint", "day", "status", "withdrawn_at", "dropout_reason", "rmdq24", "expectation", "sus_patient", "outside_ai_used",
  "days_planned", "days_done", "active_days", "days_opened", "exercises_done", "exercise_minutes", "min_history_review", "min_daily_review", "min_total", "min_per_week",
  "ae_count", "sae_count", "ae_detail",
];
