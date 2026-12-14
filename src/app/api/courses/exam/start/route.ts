import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { courseBySlug } from "@/lib/courses/catalog";
import { loadExam } from "@/lib/courses/exam-server";
import { makeTicket } from "@/lib/courses/token";

const NO_STORE = { "Cache-Control": "no-store" };

/** Starts a timed exam: needs a signed-in student; returns the questions WITHOUT answers and a signed start ticket. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { slug?: unknown };
  const slug = String(body.slug ?? "");
  const course = await courseBySlug(slug);
  const exam = course ? await loadExam(slug) : null;
  if (!course || !exam) return NextResponse.json({ error: "Course not found." }, { status: 404, headers: NO_STORE });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in to take the exam." }, { status: 401, headers: NO_STORE });

  const startedAt = Date.now();
  return NextResponse.json(
    {
      ticket: await makeTicket(user.id, slug, startedAt),
      secondsPerQuestion: course.secondsPerQuestion,
      passPercent: course.passPercent,
      questions: exam.map((e) => ({ q: e.q, options: e.options })),
    },
    { headers: NO_STORE },
  );
}
