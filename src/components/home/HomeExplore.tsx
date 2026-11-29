import { ArrowUpRight, BookOpen, Calculator, Hand, Layers, Ruler, Stethoscope, Swords, UserRound, Award, Library, ScanSearch, type LucideIcon } from "lucide-react";
import { Ur } from "@/components/Ur";
import "./home-explore.css";

/**
 * Homepage: everything beyond the three flagships (PNA Teacher, RehabVerse, the Daily Clinical Challenge), arranged as one tidy bento
 * instead of a long run of separate sections. Groups: Practise, Compete and revise, Look up, Grow. Plain server markup and CSS only.
 */
type Tile = { href: string; icon: LucideIcon; title: [string, string]; line: [string, string]; wide?: boolean; hue: string };
type Group = { id: string; label: [string, string]; tiles: Tile[] };

const GROUPS: Group[] = [
  {
    id: "practise",
    label: ["Practise like a clinician", "Clinician ki tarah practice karein"],
    tiles: [
      { href: "/skills", icon: Ruler, title: ["Clinical Skills Lab", "Clinical Skills Lab"], line: ["Muscle testing, goniometry, neuro exam and OSCE stations.", "Muscle testing, goniometry, neuro exam aur OSCE stations."], wide: true, hue: "143 124 255" },
      { href: "/virtual-patient", icon: UserRound, title: ["Virtual Patient", "Virtual Patient"], line: ["A 3D patient with a hidden diagnosis.", "Chhupi diagnosis wala 3D patient."], hue: "60 200 255" },
      { href: "/manual-therapy", icon: Hand, title: ["Manual Therapy", "Manual Therapy"], line: ["Technique lessons with 3D demonstrations.", "3D demonstrations ke saath technique lessons."], hue: "255 198 92" },
    ],
  },
  {
    id: "compete",
    label: ["Compete and revise", "Muqabla aur revision"],
    tiles: [
      { href: "/leagues", icon: Swords, title: ["Weekly Leagues", "Weekly Leagues"], line: ["Earn XP and climb seven tiers, Bronze to Diamond.", "XP kamayein aur Bronze se Diamond tak seven tiers chadhein."], wide: true, hue: "201 139 255" },
      { href: "/learn/review", icon: Layers, title: ["Flashcards", "Flashcards"], line: ["Revise just before you would forget.", "Bhoolne se pehle revise karein."], hue: "46 230 214" },
    ],
  },
  {
    id: "lookup",
    label: ["Look it up", "Dhoondein"],
    tiles: [
      { href: "/conditions", icon: ScanSearch, title: ["Conditions Guide", "Conditions Guide"], line: ["Plain-language guides with red flags and stage-based plans.", "Red flags aur stage-based plans ke saath saaf guides."], wide: true, hue: "111 231 255" },
      { href: "/symptom-checker", icon: Stethoscope, title: ["Symptom Checker", "Symptom Checker"], line: ["Not sure what is wrong? Find your next step.", "Pata nahin kya masla hai? Agla qadam dhoondein."], hue: "255 160 92" },
      { href: "/health-calculators", icon: Calculator, title: ["Health Calculators", "Health Calculators"], line: ["BMI, heart rate zones, clinical scores.", "BMI, heart rate zones, clinical scores."], hue: "59 229 157" },
    ],
  },
  {
    id: "grow",
    label: ["Grow your career", "Apna career barhayein"],
    tiles: [
      { href: "/workshops", icon: Award, title: ["Workshops and CPD", "Workshops aur CPD"], line: ["Hands-on courses with certificates.", "Certificates ke saath hands-on courses."], hue: "255 198 92" },
      { href: "/resources", icon: Library, title: ["Books and Resources", "Books aur Resources"], line: ["Study packs, guides and patient handouts.", "Study packs, guides aur patient handouts."], hue: "143 124 255" },
      { href: "/research", icon: BookOpen, title: ["Research Room", "Research Room"], line: ["Learn to read, plan and write research.", "Research parhna, plan karna aur likhna seekhein."], hue: "60 200 255" },
    ],
  },
];

export function HomeExplore() {
  return (
    <section className="hx2" aria-labelledby="hx2-title" data-pna-home-explore="v1">
      <div className="container-content">
        <p className="nx-kicker nx-kicker-light"><Ur en="Explore more" ur="Aur dekhein" /></p>
        <h2 id="hx2-title" className="nx-title mt-2 text-3xl sm:text-4xl"><Ur en="Everything else at PNA" ur="PNA mein aur kya kya hai" /></h2>
        <nav className="hx2-jump" aria-label="Jump to a group">
          {GROUPS.map((g) => <a key={g.id} href={`#hx2-${g.id}`}><Ur en={g.label[0]} ur={g.label[1]} /></a>)}
        </nav>
        <div className="hx2-groups">
          {GROUPS.map((g) => (
            <div key={g.id} id={`hx2-${g.id}`} className="hx2-group">
              <h3 className="hx2-label"><Ur en={g.label[0]} ur={g.label[1]} /></h3>
              <ul className="hx2-grid">
                {g.tiles.map(({ href, icon: Icon, title, line, wide, hue }, i) => (
                  <li key={g.id + i} className={wide ? "hx2-tile is-wide" : "hx2-tile"} style={{ ["--h" as string]: hue }}>
                    <a href={href}>
                      <span className="hx2-ic" aria-hidden="true"><Icon className="h-5 w-5" /></span>
                      <strong><Ur en={title[0]} ur={title[1]} /></strong>
                      <span className="hx2-line"><Ur en={line[0]} ur={line[1]} /></span>
                      <ArrowUpRight className="hx2-go h-4 w-4" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
