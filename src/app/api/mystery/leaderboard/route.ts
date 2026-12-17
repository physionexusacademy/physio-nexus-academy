import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { dayNumber } from "@/lib/mystery-score";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  const period = request.nextUrl.searchParams.get("period") || "today";
  if (!["today", "week", "all"].includes(period)) return NextResponse.json({ error: "Invalid period." }, { status: 400 });
  try {
    const { data, error } = await createAdminClient().rpc("pna_mystery_leaderboard", { p_period: period, p_day: dayNumber(), p_limit: 25 });
    if (error) { console.error("PNA_MYSTERY_BOARD", error.code); return NextResponse.json({ error: "Leaderboard temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
    const rows = (data || []).map((r: { place: number; display_name: string; points: number; solved: number; played: number }) => ({ place: Number(r.place), name: String(r.display_name), points: Number(r.points), solved: Number(r.solved), played: Number(r.played) }));
    return NextResponse.json({ period, rows }, { headers: { "Cache-Control": "public, max-age=30, s-maxage=30" } });
  } catch (e) {
    console.error("PNA_MYSTERY_BOARD_EXCEPTION", e instanceof Error ? e.message : "unknown");
    return NextResponse.json({ error: "Leaderboard temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
