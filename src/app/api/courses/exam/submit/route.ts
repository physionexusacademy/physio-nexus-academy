import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { courseBySlug } from "@/lib/courses/catalog";
import { loadExam } from "@/lib/courses/exam-server";
import { readTicket } from "@/lib/courses/token";

const NO_STORE = { "Cache-Control": "no-store" };
const GRACE_MS = 20_000;

/** Grades the exam on the server (answers never reach the browser before this), checks the total time limit, and issues the certificate at the pass mark. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { slug?: unknown; ticket?: unknown; answers?: unknown; name?: unknown };
  const slug = String(body.slug ?? "");
  const course = await courseBySlug(slug);
  const exam = course ? await loadExam(slug) : null;
  if (!course || !exam) return NextResponse.json({ error: "Course not found." }, { status: 404, headers: NO_STORE });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401, headers: NO_STORE });

  const startedAt = await readTicket(String(body.ticket ?? ""), user.id, slug);
  if (startedAt === null) return NextResponse.json({ error: "This exam attempt is not valid. Please start again." }, { status: 400, headers: NO_STORE });
  const limitMs = exam.length * course.secondsPerQuestion * 1000 + GRACE_MS;
  if (Date.now() - startedAt > limitMs) return NextResponse.json({ error: "Time is over for this attempt. Please start again." }, { status: 400, headers: NO_STORE });

  const answers = Array.isArray(body.answers) ? body.answers : [];
  let correct = 0;
  const review = exam.map((e, i) => {
    const given = answers[i];
    const ok = given === e.answer;
    if (ok) correct += 1;
    return { correct: ok, right: e.answer, why: e.why };
  });
  const percent = Math.round((correct / exam.length) * 100);
  const passed = percent >= course.passPercent;
  const result = { correct, total: exam.length, percent, passed, passPercent: course.passPercent, review };
  if (!passed) return NextResponse.json(result, { headers: NO_STORE });

  // The certificate carries the name on the student's own account. A typed name is used only for an older account that has none.
  const accountName = String((user.user_metadata as { display_name?: unknown } | null)?.display_name ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  const name = accountName.length >= 2 ? accountName : String(body.name ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  if (name.length < 2) return NextResponse.json({ ...result, needName: true }, { headers: NO_STORE });

  const admin = createAdminClient();
  const existing = await admin.from("course_certificates").select("certificate_id, participant_name, issued_at").eq("user_id", user.id).eq("course_slug", slug).maybeSingle();
  if (existing.data) return NextResponse.json({ ...result, certificate: { ...existing.data, course_title: course.title } }, { headers: NO_STORE });

  const inserted = await admin
    .from("course_certificates")
    .insert({ user_id: user.id, participant_name: name, course_slug: slug, course_title: course.title, score_percent: percent })
    .select("certificate_id, participant_name, issued_at")
    .single();
  if (inserted.error) {
    console.error("Course certificate failed:", inserted.error.message);
    return NextResponse.json({ ...result, error: "You passed, but the certificate could not be saved. Please try again." }, { status: 500, headers: NO_STORE });
  }
  return NextResponse.json({ ...result, certificate: { ...inserted.data, course_title: course.title } }, { headers: NO_STORE });
}
