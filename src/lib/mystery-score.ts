/** Mystery Patient scoring and nickname rules, shared by the page and the API so both agree. */
export const dayNumber = (nowMs = Date.now()) => Math.floor((nowMs + 5 * 3600000) / 86400000); // Pakistan time (UTC+5)
/** 100 for a first-try solve; each extra guess costs 12, each hint 5 (a solve always earns at least 25). An unsolved case scores 0 but still counts as played. */
export function mysteryPoints(won: boolean, tries: number, hints: number) {
  if (!won) return 0;
  return Math.max(10, 100 - 12 * (tries - 1) - 5 * hints);
}
const BLOCK = ["fuck", "shit", "bitch", "cunt", "dick", "porn", "sex", "nazi", "rape", "gaand", "chut", "lund", "harami", "kutta", "kutti", "randi", "bhosd", "madarchod", "behenchod"];
/** Letters, digits, spaces and . _ - only; 2-24 characters; no blocked words. Returns the cleaned nickname or null. */
export function cleanNickname(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.normalize("NFKC").replace(/[^A-Za-z0-9 ._-]/g, "").replace(/\s+/g, " ").trim();
  if (s.length < 2 || s.length > 24) return null;
  const flat = s.toLowerCase().replace(/[^a-z]/g, "").replace(/0/g, "o");
  if (BLOCK.some((w) => flat.includes(w))) return null;
  return s;
}
