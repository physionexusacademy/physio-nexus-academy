import { ArrowRight, ArrowUpRight, BookOpen, Calculator, Hand, Layers, Library, Stethoscope, Swords, Award, type LucideIcon } from "lucide-react";
import { Ur } from "@/components/Ur";
import "./home-explore.css";
import { Home3DSwap } from "./Home3DSwap";

/**
 * Homepage: everything beyond the flagships (PNA Teacher, RehabVerse, the Daily Clinical Challenge, PNA Academia).
 * Three large preview cards for the main practice tools, each with a small animated picture, then one tidy row of quick links.
 * Plain server markup and CSS only (no images, no script); only transform and opacity animate.
 */
const PREVIEWS = [
  {
    id: "skills", href: "/skills", hue: "143 124 255", badge: ["Practise · Free", "Practice · Free"], title: ["Clinical Skills Lab", "Clinical Skills Lab"],
    line: ["Measure, test and examine like a clinician.", "Clinician ki tarah naapein, test karein aur examine karein."], cta: ["Open the Skills Lab", "Skills Lab kholein"],
  },
  {
    id: "vp", href: "/virtual-patient", hue: "60 200 255", badge: ["Examine · Free", "Examine · Free"], title: ["Virtual Patient", "Virtual Patient"],
    line: ["A 3D patient. A hidden diagnosis. Your move.", "Ek 3D patient. Ek chhupi diagnosis. Ab aap ki baari."], cta: ["Meet a patient", "Ek patient se milein"],
  },
  {
    id: "cond", href: "/conditions", hue: "111 231 255", badge: ["Reference · Free", "Reference · Free"], title: ["Conditions Guide", "Conditions Guide"],
    line: ["Plain-language guides with red flags and stage-based plans.", "Red flags aur stage-based plans ke saath saaf guides."], cta: ["Browse conditions", "Conditions dekhein"],
  },
] as const;

const QUICK: { href: string; icon: LucideIcon; label: [string, string]; hue: string }[] = [
  { href: "/manual-therapy", icon: Hand, label: ["Manual Therapy", "Manual Therapy"], hue: "255 198 92" },
  { href: "/leagues", icon: Swords, label: ["Weekly Leagues", "Weekly Leagues"], hue: "201 139 255" },
  { href: "/learn/review", icon: Layers, label: ["Flashcards", "Flashcards"], hue: "46 230 214" },
  { href: "/symptom-checker", icon: Stethoscope, label: ["Symptom Checker", "Symptom Checker"], hue: "255 160 92" },
  { href: "/health-calculators", icon: Calculator, label: ["Health Calculators", "Health Calculators"], hue: "59 229 157" },
  { href: "/workshops", icon: Award, label: ["Workshops and CPD", "Workshops aur CPD"], hue: "255 198 92" },
  { href: "/resources", icon: Library, label: ["Books and Resources", "Books aur Resources"], hue: "143 124 255" },
  { href: "/research", icon: BookOpen, label: ["Research Room", "Research Room"], hue: "60 200 255" },
];

const TICKS = Array.from({ length: 13 }, (_, i) => {
  const a = (i * 15 * Math.PI) / 180;
  const r1 = 50, r2 = i % 2 ? 55 : 59;
  return { x1: 80 + r1 * Math.cos(a), y1: 84 - r1 * Math.sin(a), x2: 80 + r2 * Math.cos(a), y2: 84 - r2 * Math.sin(a) };
});

function Stage({ id }: { id: (typeof PREVIEWS)[number]["id"] }) {
  if (id === "skills")
    return (
      <div className="hx3-gonio">
      <svg viewBox="0 0 160 100" role="presentation" className="hx3-svg">
        <g className="hx3-ticks">{TICKS.map((t, i) => <line key={i} x1={t.x1.toFixed(1)} y1={t.y1.toFixed(1)} x2={t.x2.toFixed(1)} y2={t.y2.toFixed(1)} />)}</g>
        <line className="hx3-fixed" x1="80" y1="84" x2="146" y2="84" />
        <g className="hx3-arm"><line x1="80" y1="84" x2="146" y2="84" /><circle cx="146" cy="84" r="4" /></g>
        <circle className="hx3-pivot" cx="80" cy="84" r="5" />
      </svg>
      <span className="hx3-cap">Shoulder flexion</span>
      </div>
    );
  if (id === "vp")
    return (
      <div className="hx3-vp">
        <svg viewBox="0 0 120 150" role="presentation" className="hx3-svg">
          <g className="hx3-human"><circle cx="60" cy="18" r="11" /><path d="M44 38 Q60 30 76 38 L82 78 L74 80 L70 60 L70 104 L64 104 L60 82 L56 104 L50 104 L50 60 L46 80 L38 78 Z" /><path d="M50 104 L48 146 M70 104 L72 146" /></g>
          <circle className="hx3-hot" cx="44" cy="42" r="5" />
        </svg>
        <span className="hx3-scan" />
        <span className="hx3-chip hx3-c1">Pain 6/10</span>
        <span className="hx3-chip hx3-c2">Abduction 85°</span>
        <span className="hx3-chip hx3-c3">⚠ Red flag?</span>
      </div>
    );
  return (
    <div className="hx3-cond">
      {["Frozen shoulder", "ACL injury", "Tennis elbow", "Low back pain", "Plantar heel pain", "Stroke rehab"].map((t, i) => (
        <span key={t} style={{ ["--i" as string]: i }}>{t}</span>
      ))}
    </div>
  );
}

export function HomeExplore() {
  return (
    <section className="hx3" aria-labelledby="hx3-title" data-pna-home-explore="v2">
      <div className="container-content">
        <p className="nx-kicker nx-kicker-light"><Ur en="Practise and look up" ur="Practice aur dekhein" /></p>
        <h2 id="hx3-title" className="hx3-title"><Ur en="Tools you will use every week" ur="Woh tools jo har hafte kaam aayenge" /></h2>
        <ul className="hx3-cards">
          {PREVIEWS.map((p) => (
            <li key={p.id} style={{ ["--h" as string]: p.hue }}>
              <div className="hx3-card">
                {p.id === "skills" || p.id === "vp" ? (
                  <div className="hx3-stage hx3-stage-3d"><Home3DSwap kind={p.id === "skills" ? "skills" : "patient"}><div className="hx3-stage hx3-stage-pic" aria-hidden="true"><Stage id={p.id} /></div></Home3DSwap></div>
                ) : (
                  <div className="hx3-stage" aria-hidden="true"><Stage id={p.id} /></div>
                )}
                <a href={p.href} className="hx3-link" aria-label={p.title[0]}>
                <span className="hx3-badge"><Ur en={p.badge[0]} ur={p.badge[1]} /></span>
                <h3><Ur en={p.title[0]} ur={p.title[1]} /></h3>
                <p><Ur en={p.line[0]} ur={p.line[1]} /></p>
                <span className="hx3-cta"><Ur en={p.cta[0]} ur={p.cta[1]} /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span>
                </a>
              </div>
            </li>
          ))}
        </ul>
        <p className="hx3-more-label"><Ur en="And more" ur="Aur bhi" /></p>
        <ul className="hx3-quick">
          {QUICK.map(({ href, icon: Icon, label, hue }) => (
            <li key={href} style={{ ["--h" as string]: hue }}>
              <a href={href}><Icon className="h-4 w-4" aria-hidden="true" /> <span><Ur en={label[0]} ur={label[1]} /></span> <ArrowUpRight className="hx3-ar h-3.5 w-3.5" aria-hidden="true" /></a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
