"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { hasStudentSession } from "@/lib/student/outbox";

type C = { certificate_id: string; course_slug: string; course_title: string; issued_at: string };

/** The signed-in student's own course certificates; empty for everyone else. */
export function MyCertificates() {
  const [list, setList] = useState<C[]>([]);
  useEffect(() => {
    if (!hasStudentSession()) return;
    fetch("/api/courses/mine", { cache: "no-store" }).then((r) => r.json()).then((j: { certificates?: C[] }) => setList(j.certificates ?? [])).catch(() => {});
  }, []);
  if (list.length === 0) return null;
  return (
    <section className="cc-rules" aria-label="My certificates">
      <b>My certificates</b>
      {list.map((c) => (
        <span key={c.certificate_id}>
          🎓 <Link href={`/courses/${c.course_slug}#exam`}>{c.course_title}</Link> · {c.certificate_id} · <Link href={`/verify?id=${c.certificate_id}`}>verify</Link>
        </span>
      ))}
    </section>
  );
}
