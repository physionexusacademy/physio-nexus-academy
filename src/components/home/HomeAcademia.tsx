import { dptYear } from "@/lib/university/year-label";
import { ArrowRight } from "lucide-react";
import { Ur } from "@/components/Ur";
import { loadCurriculum, yearStats } from "@/lib/university/load";
import { roman } from "@/lib/university/types";
import "./home-academia.css";

/** Homepage: PNA Academia as five glowing "halls", one per DPT year, each opening that year's courses. Read from the curriculum at build time. */
export async function HomeAcademia() {
  const data = await loadCurriculum();
  const years = data.years.map((y) => ({ y, s: yearStats(y) }));
  const totals = years.reduce((a, { s }) => ({ courses: a.courses + s.courses, topics: a.topics + s.topics }), { courses: 0, topics: 0 });
  return (
    <section className="ha" aria-labelledby="ha-title" data-pna-home-academia="v1">
      <div className="container-content">
        <div className="ha-head">
          <div>
            <p className="nx-kicker nx-kicker-light"><Ur en="PNA Academia · Free" ur="PNA Academia · Free" /></p>
            <h2 id="ha-title" className="ha-title"><Ur en="Five years. One path." ur="Paanch saal. Aik raasta." /> <span className="ha-grad"><Ur en="Pick your year." ur="Apna saal chunein." /></span></h2>
            <p className="ha-sub"><Ur en={`${totals.courses} core courses and ${totals.topics} topics of the DPT, each taught lecture by lecture.`} ur={`DPT ke ${totals.courses} core courses aur ${totals.topics} topics, har aik lecture by lecture.`} /></p>
          </div>
          <a href="/academia" className="ha-all"><Ur en="Open PNA Academia" ur="PNA Academia kholein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></a>
        </div>
        <ol className="ha-halls" aria-label="DPT years">
          {years.map(({ y, s }) => (
            <li key={y.n} style={{ ["--hall" as string]: y.colour }}>
              <a href={`/academia/year/${y.n}`} className="ha-hall">
                <span className="ha-arch" aria-hidden="true"><b>{roman(y.n)}</b></span>
                <span className="ha-year">{y.name}</span>
                <strong className="ha-name">{dptYear(y.n)}</strong>
                <span className="ha-tag">{y.tagline}</span>
                <span className="ha-meta">{s.courses} courses · {s.topics} topics</span>
                <span className="ha-enter"><Ur en="Enter" ur="Andar jayein" /> <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></span>
              </a>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
