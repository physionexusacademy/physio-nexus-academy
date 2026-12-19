/** Recovery monitoring for the women's pathway: turns the patient's own saved logs into a plain trend. Numbers only, no counting of leaks or pads. */
export type WomenLogRow = { session_id: string; exercise_id: string; hold_seconds: number | null; reps: number | null; flicks: number | null; effort: number | null; comfort: "better" | "same" | "worse" | "prefer_not" | null; logged_at: string };

export type WomenTrend = {
  days: number;
  hold: number[]; // longest hold per logged day, oldest first
  holdChange: number | null; // latest minus first, seconds
  lastComfort: "better" | "same" | "worse" | null;
  comfortWorseTwice: boolean;
  effortHigh: boolean; // effort 8+ on the last two logs: working too hard, ask the therapist
  summary: { en: string; ur: string };
};

export function womenTrend(rows: WomenLogRow[]): WomenTrend {
  const r = [...rows].sort((a, b) => a.logged_at.localeCompare(b.logged_at));
  const hold = r.map((x) => x.hold_seconds).filter((x): x is number => x != null);
  const holdChange = hold.length >= 2 ? hold[hold.length - 1] - hold[0] : null;
  const comforts = r.map((x) => x.comfort).filter((c): c is "better" | "same" | "worse" => c === "better" || c === "same" || c === "worse");
  const lastComfort = comforts.length ? comforts[comforts.length - 1] : null;
  const comfortWorseTwice = comforts.length >= 2 && comforts.slice(-2).every((c) => c === "worse");
  const eff = r.map((x) => x.effort).filter((x): x is number => x != null);
  const effortHigh = eff.length >= 2 && eff.slice(-2).every((e) => e >= 8);
  let en = "Not enough days logged yet.";
  let ur = "Abhi kam din log hue hain.";
  if (r.length >= 2) {
    if (comfortWorseTwice) { en = "Bladder control felt worse on the last two logs: please review."; ur = "Aakhri do logs mein bladder control behtar nahi laga: review karein."; }
    else if (holdChange != null && holdChange > 0) { en = `Longest hold is up by ${holdChange} s since the first log.`; ur = `Sab se lambi hold pehle log se ${holdChange} second barh gayi.`; }
    else if (holdChange != null && holdChange < 0) { en = `Longest hold is down by ${-holdChange} s: check for tiredness or pain.`; ur = `Sab se lambi hold ${-holdChange} second kam hui: thakan ya dard check karein.`; }
    else { en = "Hold time is steady."; ur = "Hold ka waqt barabar hai."; }
  }
  return { days: r.length, hold, holdChange, lastComfort, comfortWorseTwice, effortHigh, summary: { en, ur } };
}
