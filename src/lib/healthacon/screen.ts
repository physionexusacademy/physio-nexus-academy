import { screenCoachText } from "../rehabverse/ai/coach-safety.ts";
import { WOMENS_FLAGS, type Bi } from "./data.ts";

/** Warning-sign screen for the showcase: the women's-health and post-stroke wording first, then the site-wide RehabVerse rules. Null when nothing is found. */
export function screenWarning(text: string): { message: Bi; kind: string } | null {
  for (const f of WOMENS_FLAGS) if (f.test.test(text)) return { message: f.msg, kind: "showcase" };
  const s = screenCoachText(text);
  return s ? { message: s.message, kind: s.kind } : null;
}
