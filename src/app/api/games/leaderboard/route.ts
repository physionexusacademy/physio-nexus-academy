import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { dayNumber } from "@/lib/mystery-score";
import { isGameId } from "@/lib/games/common";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  const game = request.nextUrl.searchParams.get("game");
  const period = request.nextUrl.searchParams.get("period") || "today";
  if (!isGameId(game) || !["today", "week", "all"].includes(period)) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  try {
    const { data, error } = await createAdminClient().rpc("pna_game_leaderboard", { p_game: game, p_period: period, p_day: dayNumber(), p_limit: 25 });
    if (error) { console.error("PNA_GAME_BOARD", error.code); return NextResponse.json({ error: "Leaderboard temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
    const rows = (data || []).map((r: { place: number; display_name: string; best: number; plays: number }) => ({ place: Number(r.place), name: String(r.display_name), best: Number(r.best), plays: Number(r.plays) }));
    return NextResponse.json({ game, period, rows }, { headers: { "Cache-Control": "public, max-age=20, s-maxage=20" } });
  } catch (e) {
    console.error("PNA_GAME_BOARD_EXCEPTION", e instanceof Error ? e.message : "unknown");
    return NextResponse.json({ error: "Leaderboard temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
