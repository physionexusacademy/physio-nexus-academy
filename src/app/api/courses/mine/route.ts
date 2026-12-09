import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

/** The signed-in student's own course certificates (never anyone else's). */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ certificates: [] }, { headers: NO_STORE });
  const { data } = await createAdminClient()
    .from("course_certificates")
    .select("certificate_id, participant_name, issued_at, course_slug, course_title")
    .eq("user_id", user.id)
    .order("issued_at", { ascending: false });
  return NextResponse.json({ certificates: data ?? [] }, { headers: NO_STORE });
}
