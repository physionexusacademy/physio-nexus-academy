import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanNickname, dayNumber, mysteryPoints } from "@/lib/mystery-score";

export const dynamic = "force-dynamic";
export const revalidate = 0;
const headers = { "Cache-Control": "no-store, max-age=0" };
const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status, headers });

/** Saves one finished daily case for the friendly leaderboard. Only a nickname is kept. Points are worked out here, never trusted from the browser. */
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return bad("Invalid request origin.", 403);
  if (!request.headers.get("content-type")?.includes("application/json")) return bad("Expected a JSON request.", 415);
  if (Number(request.headers.get("content-length") || 0) > 2048) return bad("Request too large.", 413);
  let body: unknown;
  try { body = await request.json(); } catch { return bad("Invalid request format."); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return bad("Invalid score.");
  const d = body as Record<string, unknown>;
  const nickname = cleanNickname(d.nickname);
  if (!nickname) return bad("Please choose a nickname of 2 to 24 letters or numbers, without bad words.");
  const deviceId = typeof d.deviceId === "string" && /^[A-Za-z0-9-]{16,64}$/.test(d.deviceId) ? d.deviceId : null;
  const tries = Number(d.tries), hints = Number(d.hints ?? 0);
  if (!deviceId || !Number.isInteger(tries) || tries < 1 || tries > 6 || !Number.isInteger(hints) || hints < 0 || hints > 3 || typeof d.won !== "boolean") return bad("Invalid score.");
  const day = dayNumber();
  if (Number(d.day) !== day) return bad("This case is from another day, so it cannot be added to today's board.", 409);
  const points = mysteryPoints(d.won, tries, hints);
  try {
    const { error } = await createAdminClient().from("pna_mystery_scores").insert({ play_day: day, device_id: deviceId, nickname, tries, hints, won: d.won, points });
    if (error) {
      if (error.code === "23505") return bad("Today's score is already on the board.", 409);
      console.error("PNA_MYSTERY_SCORE", error.code);
      return bad("The leaderboard is unavailable right now. Your streak is still saved on this phone.", 503);
    }
    return NextResponse.json({ ok: true, points }, { headers });
  } catch (e) {
    console.error("PNA_MYSTERY_SCORE_EXCEPTION", e instanceof Error ? e.message : "unknown");
    return bad("The leaderboard is unavailable right now. Your streak is still saved on this phone.", 503);
  }
}
