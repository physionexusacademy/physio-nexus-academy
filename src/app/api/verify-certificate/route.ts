import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const CERTIFICATE_ID_PATTERN = /^PNA-\d{2}-[A-F0-9]{16}$/;

export async function POST(request: Request) {
  let body: { certificateId?: unknown };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const certificateId = String(body.certificateId ?? "").trim().toUpperCase();

  if (!CERTIFICATE_ID_PATTERN.test(certificateId)) {
    return NextResponse.json(
      { error: "Enter a valid PNA Certificate ID." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("verify_certificate", {
    p_certificate_id: certificateId,
  });

  if (error) {
    console.error("Certificate verification failed:", error.message);
    return NextResponse.json(
      { error: "Verification service is temporarily unavailable." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }

  let certificate = Array.isArray(data) ? data[0] : null;

  if (!certificate) {
    // Not a workshop certificate: try the online-course certificates (same ID format).
    const course = await supabase.rpc("verify_course_certificate", { p_certificate_id: certificateId });
    const c = Array.isArray(course.data) ? course.data[0] : null;
    if (c) {
      certificate = {
        certificate_id: c.certificate_id,
        participant_name: c.participant_name,
        workshop_title: `${c.course_title} (PNA online course, exam score ${c.score_percent}%)`,
        start_date: String(c.issued_at).slice(0, 10),
        end_date: null,
        contact_hours: null,
        status: c.status,
      };
    }
  }

  if (!certificate) {
    return NextResponse.json(
      { error: "Certificate not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    { certificate },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
