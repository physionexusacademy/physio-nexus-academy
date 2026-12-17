import { readStaticJson } from "@/lib/static-json";

type L = { en: string; ur?: string };
type Beat = {
  type: string;
  text?: L;
  question?: L;
  answer?: L;
  options?: { text: L; feedback: L; correct?: boolean }[];
};
type LessonBody = { beats: Beat[]; summary?: L[]; flashcards?: { front: L; back: L }[] };

const LABEL: Record<string, string> = {
  analogy: "Think of it this way",
  memory: "Remember",
  mistake: "Common mistake",
  clinic: "In the clinic",
  safety: "Safety",
  evidence: "What the evidence says",
};

function bold(text: string) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));
}
function plain(text: string) {
  return text.replace(/\*\*/g, "").replace(/^"|"$/g, "");
}

/** The lesson's English text, written into the page itself so that readers, screen readers and search engines can read it without the interactive player. */
export async function loadLessonBody(slug: string) {
  return readStaticJson<LessonBody>(`/teacher-data/lessons/${encodeURIComponent(slug)}.json`);
}

export function lessonFaq(body: LessonBody | null) {
  if (!body) return [];
  const items: { q: string; a: string }[] = [];
  for (const b of body.beats) {
    if (b.type === "check" && b.question && b.options) {
      const ok = b.options.find((o) => o.correct);
      if (ok) items.push({ q: plain(b.question.en), a: `${plain(ok.text.en)}. ${plain(ok.feedback.en)}` });
    } else if (b.type === "reveal" && b.question && b.answer) {
      items.push({ q: plain(b.question.en), a: plain(b.answer.en) });
    }
  }
  return items.slice(0, 8);
}

export function LessonReadableText({ body }: { body: LessonBody | null }) {
  if (!body) return null;
  const faq = lessonFaq(body);
  return (
    <section className="mx-auto mt-10 max-w-3xl text-slate-700" aria-labelledby="lesson-text-title">
      <h2 id="lesson-text-title" className="text-2xl font-bold text-navy-800">Lesson notes</h2>
      <div className="mt-3 space-y-3 leading-7">
        {body.beats.map((b, i) => {
          if (!b.text?.en) return null;
          if (b.type === "say") return <p key={i}>{bold(b.text.en)}</p>;
          const label = LABEL[b.type];
          if (!label) return null;
          return (
            <p key={i}>
              <strong>{label}: </strong>
              {bold(b.text.en)}
            </p>
          );
        })}
      </div>
      {body.summary?.length ? (
        <>
          <h3 className="mt-6 text-lg font-bold text-navy-800">Key points</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {body.summary.map((s, i) => (
              <li key={i}>{plain(s.en)}</li>
            ))}
          </ul>
        </>
      ) : null}
      {faq.length ? (
        <>
          <h3 className="mt-6 text-lg font-bold text-navy-800">Questions and answers</h3>
          <dl className="mt-2 space-y-3">
            {faq.map((f, i) => (
              <div key={i}>
                <dt className="font-semibold text-navy-800">{f.q}</dt>
                <dd>{f.a}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : null}
      <p className="mt-6 text-xs text-slate-500">Educational information for students and clinicians. It does not replace an assessment by a qualified physiotherapist or doctor.</p>
    </section>
  );
}
