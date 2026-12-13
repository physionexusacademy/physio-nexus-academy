"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen } from "lucide-react";

type Link2 = [string, string] | 0;
type Entry = { c: string; ct: string; y: number; u: number; ut: string; s: string; p: number; n: number; pv: Link2; nx: Link2 };
const BUCKETS = 40;
const bucket = (slug: string) => [...slug].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % BUCKETS;
const cache = new Map<string, Promise<Entry | null>>();
function load(slug: string): Promise<Entry | null> {
  let p = cache.get(slug);
  if (!p) {
    p = fetch(`/university-data/trail/${bucket(slug)}.json`).then((r) => (r.ok ? r.json() : {})).then((j: Record<string, Entry>) => j[slug] ?? null).catch(() => null);
    cache.set(slug, p);
  }
  return p;
}

/** A light book touch on a PNA Teacher lecture: where this lecture sits in its Academia course (top), and page-turning links (bottom). The lesson chat itself is untouched. */
export function BookTrail({ slug, where }: { slug: string; where: "top" | "bottom" }) {
  const [e, setE] = useState<Entry | null>(null);
  useEffect(() => { let live = true; load(slug).then((x) => { if (live) setE(x); }); return () => { live = false; }; }, [slug]);
  const back = e ? `/academia/year/${e.y}#${e.c.toLowerCase()}` : "#";
  if (where === "top") {
    return (
      <div className="book-trail-slot" data-book-trail="top">
        {e ? (
          <Link href={back} className="book-trail">
            <BookOpen size={15} aria-hidden="true" />
            <span><b>{e.c}</b> {e.ct} <i>· Chapter {e.u} · Section {e.s} · p. {e.p} of {e.n}</i></span>
          </Link>
        ) : null}
      </div>
    );
  }
  if (!e || (!e.pv && !e.nx)) return null;
  return (
    <nav className="book-turn" aria-label="Turn the page" data-book-trail="bottom">
      <p className="book-turn-pos">{e.ct} · Chapter {e.u}: {e.ut} · p. {e.p} of {e.n}</p>
      <div className="book-turn-row">
        {e.pv ? <Link href={e.pv[0]} className="book-turn-a"><ArrowLeft size={16} aria-hidden="true" /><span><small>Previous page</small>{e.pv[1]}</span></Link> : <span />}
        {e.nx ? <Link href={e.nx[0]} className="book-turn-a is-next"><span><small>Next page</small>{e.nx[1]}</span><ArrowRight size={16} aria-hidden="true" /></Link> : <span />}
      </div>
      <Link href={back} className="book-turn-toc">Back to contents</Link>
    </nav>
  );
}
