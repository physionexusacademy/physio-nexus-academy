import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanNickname, dayNumber } from "@/lib/mystery-score";
import { MAX_SCORE, isGameId } from "@/lib/games/common";

export const dynamic = "force-dynamic";
export const revalidate = 0;
const headers = { "Cache-Control": "no-store, max-age=0" };
const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status, headers });

/** Saves a finished game run. The best score of the day per device is kept. Only a nickname is stored. */
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return bad("Invalid request origin.", 403);
  if (!request.headers.get("content-type")?.includes("application/json")) return bad("Expected a JSON request.", 415);
  if (Number(request.headers.get("content-length") || 0) > 2048) return bad("Request too large.", 413);
  let body: unknown;
  try { body = await request.json(); } catch { return bad("Invalid request format."); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return bad("Invalid score.");
  const d = body as Record<string, unknown>;
  if (!isGameId(d.game)) return bad("Unknown game.");
  const nickname = cleanNickname(d.nickname);
  if (!nickname) return bad("Please choose a nickname of 2 to 24 letters or numbers, without bad words.");
  const deviceId = typeof d.deviceId === "string" && /^[A-Za-z0-9-]{16,64}$/.test(d.deviceId) ? d.deviceId : null;
  const score = Number(d.score);
  if (!deviceId || !Number.isInteger(score) || score < 1 || score > MAX_SCORE[d.game]) return bad("Invalid score.");
  try {
    const { data, error } = await createAdminClient().rpc("pna_game_submit", { p_game: d.game, p_day: dayNumber(), p_device: deviceId, p_nick: nickname, p_score: score });
    if (error) { console.error("PNA_GAME_SCORE", error.code); return bad("The leaderboard is unavailable right now. Your best score is still saved on this phone.", 503); }
    return NextResponse.json({ ok: true, best: Number(data) }, { headers });
  } catch (e) {
    console.error("PNA_GAME_SCORE_EXCEPTION", e instanceof Error ? e.message : "unknown");
    return bad("The leaderboard is unavailable right now. Your best score is still saved on this phone.", 503);
  }
}
