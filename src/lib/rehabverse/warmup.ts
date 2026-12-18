/**
 * The warm-up before a RehabVerse day.
 *
 * Group with the camera layer (the AI group): a short Rehab Game picked from the body region of today's exercises. The game page reports back through this browser's
 * sessionStorage (no database column, no extra research event), so nothing here changes the study's record.
 * Group without it: a plain breathing pacer (no camera, no model).
 * A warm-up is always optional, and a stop for pain is carried into the day's feedback form so the physiotherapist sees it.
 */
import type { Region } from "./types";

export type WarmGame = { slug: string; name: { en: string; ru: string }; why: { en: string; ru: string } };

const GAME: Record<Region, WarmGame> = {
  cervical: { slug: "balloon-neck", name: { en: "Balloon Neck", ru: "Balloon Neck" }, why: { en: "Gentle neck turns", ru: "Gardan ke narm mor" } },
  thoracic: { slug: "surf-lean", name: { en: "Surf Lean", ru: "Surf Lean" }, why: { en: "Easy side leans of the trunk", ru: "Dhad ke aasan side jhukaw" } },
  lumbar: { slug: "surf-lean", name: { en: "Surf Lean", ru: "Surf Lean" }, why: { en: "Easy side leans of the trunk", ru: "Dhad ke aasan side jhukaw" } },
  shoulder: { slug: "star-catcher", name: { en: "Star Catcher", ru: "Star Catcher" }, why: { en: "Slow arm raises", ru: "Bazu aahista uthana" } },
  elbow_hand: { slug: "fist-fireworks", name: { en: "Fist Fireworks", ru: "Fist Fireworks" }, why: { en: "Open and close the hand", ru: "Haath kholna aur band karna" } },
  hip: { slug: "side-kick", name: { en: "Side Kick", ru: "Side Kick" }, why: { en: "Leg out to the side", ru: "Tang side mein uthana" } },
  knee: { slug: "march-parade", name: { en: "March Parade", ru: "March Parade" }, why: { en: "Easy marching on the spot", ru: "Jagah par aasan march" } },
  ankle_foot: { slug: "march-parade", name: { en: "March Parade", ru: "March Parade" }, why: { en: "Easy marching on the spot", ru: "Jagah par aasan march" } },
};
const FALLBACK = GAME.shoulder;

/** The game for today's exercises: the region of the first exercise that has one. */
export function warmupGame(regions: (Region | undefined)[]): WarmGame {
  for (const r of regions) if (r && GAME[r]) return GAME[r];
  return FALLBACK;
}

export type WarmStatus = "done" | "pain" | "skipped";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const key = (sessionId: string) => `pna-warmup-${sessionId}`;

export const isSessionId = (v: string | null | undefined): v is string => !!v && UUID.test(v);

export function setWarmStatus(sessionId: string, status: WarmStatus): void {
  if (!isSessionId(sessionId)) return;
  try { window.sessionStorage.setItem(key(sessionId), status); } catch { /* optional */ }
}
export function getWarmStatus(sessionId: string): WarmStatus | null {
  try { const v = window.sessionStorage.getItem(key(sessionId)); return v === "done" || v === "pain" || v === "skipped" ? v : null; } catch { return null; }
}
