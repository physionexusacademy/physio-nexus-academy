"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight, BookOpen, BrainCircuit, CalendarDays, ChevronRight,
  Calculator, ClipboardList, Eye, FileBadge2, FileText, FlaskConical, GraduationCap, Hand, HeartPulse,
  Home, Landmark, Layers, LibraryBig, MapPin, PersonStanding, Ruler, ScanLine, ShieldCheck, Smile, Sparkles, Star, Stethoscope, TestTube2, Trophy, Users } from "lucide-react";
import { PnaPathwayArtwork } from "./PnaPathwayArtwork";
import { motionReduced } from "@/lib/motion";
import { useLang } from "@/lib/lang";
import { GROUP_UR, LINK_UR, UI_UR } from "./pathway-ur";

const icons = {
  library: LibraryBig, eye: Eye, hand: Hand, clipboard: ClipboardList,
  book: BookOpen, brain: BrainCircuit, trophy: Trophy, calendar: CalendarDays,
  research: FlaskConical, people: Users, care: HeartPulse, shield: ShieldCheck,
  symptoms: Stethoscope, home: Home, certificate: FileBadge2, teacher: GraduationCap, skills: Ruler, patient: PersonStanding,
  cards: Layers, tests: TestTube2, laugh: Smile, calculator: Calculator, handout: FileText, scan: ScanLine, pin: MapPin,
  star: Star, rehab: Sparkles, university: Landmark,
} as const;

type IconKey = keyof typeof icons;
type GroupId = "learn" | "practice" | "professional" | "care";

// Supplied 754 × 498 WebPs: preserve the original optimized image bytes.
const pathwayBackgrounds: Record<GroupId, string> = {
  learn: "student",
  practice: "physiotherapist",
  professional: "workshops",
  care: "patient-care",
};

// Approved WebP banners are already optimized; serve their original bytes.
// All images are 192px high. Keep each native width to avoid distortion.
const featureVisuals: Record<string, { file: string; width: number }> = {
  // pictures of the features themselves: the PNA Teacher, and the live 3D clinic, patient and guide (384 x 192 like the others)
  "/academia": { file: "pna-academia", width: 384 },
  "/learn": { file: "pna-teacher", width: 384 },
  "/skills": { file: "skills-lab", width: 384 },
  "/virtual-patient": { file: "virtual-patient", width: 384 },
  "/rehabverse": { file: "rehabverse", width: 384 },
  "/handouts": { file: "handouts", width: 384 },
  "/clinical-visual-atlas": { file: "clinical-visual-atlas", width: 384 },
  "/manual-therapy": { file: "manual-therapy", width: 384 },
  "/conditions": { file: "treatment-plans", width: 384 },
  "/resources": { file: "books-resources", width: 384 },
  "/daily-challenge": { file: "daily-challenge", width: 384 },
  "/workshops": { file: "workshops-cpd", width: 384 },
  "/training": { file: "training-archive", width: 384 },
  "/research": { file: "research-support", width: 384 },
  "/verify": { file: "verify-certificate", width: 285 },
  "/courses": { file: "verify-certificate", width: 285 },
  "/symptom-checker": { file: "msk-symptom-checker", width: 295 },
  "/patient-services": { file: "appointment", width: 330 },
  "/appointment": { file: "appointment", width: 330 },
  "/home-visit": { file: "home-visit", width: 276 },
};
type PortalLink = {
  title: string;
  description: string;
  href: string;
  icon: IconKey;
  featured?: boolean;
};

type Group = {
  id: GroupId;
  number: string;
  kicker: string;
  title: string;
  headline: string;
  description: string;
  links: PortalLink[];
};

const groups: Group[] = [
  {
    id: "learn", number: "01", kicker: "Build strong foundations",
    title: "I’m a Student",
    headline: "Turn theory into clinical confidence.",
    description: "Structured learning, real cases, quizzes and practical skills — designed for physiotherapy students.",
    links: [
      { title: "PNA Academia", description: "DPT Year 1 to 5: every core course with its outline, textbooks and lectures.", href: "/academia", icon: "university", featured: true },
      { title: "PNA Teacher", description: "Hard concepts explained step by step — with checks, visuals and Roman Urdu.", href: "/learn", icon: "teacher" },
      { title: "Clinical Skills Lab", description: "MMT, goniometry, neuro exam and more — expert-depth lessons, 3D demos and OSCE practice.", href: "/skills", icon: "skills" },
      { title: "Virtual Patient", description: "Examine a realistic 3D patient, make the diagnosis and get an OSCE score.", href: "/virtual-patient", icon: "patient" },
      { title: "3D Body Explorer", description: "Turn a whole 3D body, peel bones, muscles and nerves, tap a part and take the quiz.", href: "/anatomy-explorer", icon: "eye" },
      { title: "Clinical Visual Atlas", description: "See clinical anatomy, pathology and rehabilitation visuals.", href: "/clinical-visual-atlas", icon: "eye" },
      { title: "Manual Therapy Mastery", description: "Approaches, hand placement, dosage, safety and reasoning.", href: "/manual-therapy", icon: "hand" },
      { title: "Conditions & Treatment", description: "Find a condition, choose your depth, follow a staged plan.", href: "/conditions", icon: "clipboard" },
      { title: "MSK Special Tests", description: "How to perform and interpret every key special test.", href: "/msk-special-tests", icon: "tests" },
      { title: "Flashcard Review", description: "Spaced repetition for every lesson, so it stays in memory.", href: "/learn/review", icon: "cards" },
      { title: "Licensing Exam Prep", description: "DHA, SCFHS and Gulf practice: question bank, timed mocks and a lesson for every weak concept.", href: "/exam-prep", icon: "trophy" },
      { title: "Daily Clinical Challenge", description: "Practice with five clinical questions every day.", href: "/daily-challenge", icon: "trophy" },
      { title: "Mystery Patient", description: "A new case every day: read the clues, guess the diagnosis, keep your streak and climb the board.", href: "/mystery", icon: "patient" },
      { title: "PNA Games", description: "Nerve Runner, Neuro Exam, Muscle Snap, Special Test Master, Clinic Tycoon, Chain Reaction and Disease Boss Battle: learn nerves, reflexes and treatment choices by playing, with leaderboards.", href: "/games", icon: "trophy" },
      { title: "Body Lab", description: "Use your phone camera to measure gait, squats and joint range, and practise special tests with live feedback.", href: "/body-lab", icon: "scan" },
      { title: "Full Posture Scan (3D)", description: "Four phone views on a 3D skeleton: learn to read posture and what the numbers mean.", href: "/health-calculators/posture/scan", icon: "scan" },
      { title: "RehabVerse", description: "See how a 3D-guided home exercise programme works and practise it with the camera form check.", href: "/rehabverse", icon: "rehab" },
      { title: "Weekly Leagues", description: "Earn XP from lessons and challenges and climb from Bronze to Diamond.", href: "/leagues", icon: "star" },
      { title: "Certified Courses", description: "Finish a course, pass the timed exam and earn a PNA certificate.", href: "/courses", icon: "certificate" },
      { title: "Books & Resources", description: "Practical physiotherapy books, PDFs and study materials.", href: "/resources", icon: "book" },
    ],
  },
  {
    id: "practice", number: "02", kicker: "Sharpen clinical thinking",
    title: "I’m a Physiotherapist",
    headline: "Strengthen the decisions you make every day.",
    description: "Advanced techniques, case-based reasoning and continuous clinical growth for practicing physiotherapists.",
    links: [
      { title: "Manual Therapy Mastery", description: "Explore techniques, application, dosage and safety.", href: "/manual-therapy", icon: "hand", featured: true },
      { title: "Conditions & Treatment", description: "Assessment, staged rehab plans and when to progress.", href: "/conditions", icon: "clipboard" },
      { title: "Clinical Skills Lab", description: "Sharpen assessment skills — MMT, ROM, neuro exam, balance and outcome measures.", href: "/skills", icon: "skills" },
      { title: "Virtual Patient", description: "Work up 3D patients with hidden diagnoses — red flags included.", href: "/virtual-patient", icon: "patient" },
      { title: "Clinical Calculators", description: "Heart-rate zones, BMI, waist-hip, one-rep max, daily energy and outcome change (MCID), all in one place.", href: "/health-calculators", icon: "calculator" },
      { title: "Body Lab", description: "Phone-camera gait, squat, range-of-motion and special-test coaching, with a PDF of only the results you pick.", href: "/body-lab", icon: "scan" },
      { title: "Full Posture Scan (3D)", description: "Four phone views on a 3D skeleton: screen a client's posture and show them the numbers.", href: "/health-calculators/posture/scan", icon: "scan" },
      { title: "Daily Clinical Challenge", description: "Five questions daily, points and public leaderboards.", href: "/daily-challenge", icon: "trophy" },
      { title: "Mystery Patient", description: "A daily clinical-reasoning puzzle: clues, a diagnosis, a streak and a leaderboard.", href: "/mystery", icon: "patient" },
      { title: "PNA Games", description: "Reflex grading, treatment-choice boss fights and a nerve-supply runner, built on clinical content, with leaderboards.", href: "/games", icon: "trophy" },
      { title: "3D Body Explorer", description: "Peel bones, muscles and nerves on a 3D body and show a patient exactly where the problem is.", href: "/anatomy-explorer", icon: "eye" },
      { title: "RehabVerse for Your Patients", description: "Approve a home programme your patients follow with a 3D guide.", href: "/rehabverse", icon: "rehab" },
      { title: "RehabVerse for Women (AI demo)", description: "Pelvic floor, postnatal and pregnancy rehab at home: the therapist leads, an AI assistant only helps.", href: "/healthacon", icon: "rehab" },
      { title: "Patient Handouts", description: "Printable exercise and warning-sign sheets in English and Roman Urdu.", href: "/handouts", icon: "handout" },
      { title: "MSK Special Tests", description: "Technique, interpretation and accuracy for each test.", href: "/msk-special-tests", icon: "tests" },
      { title: "Research & Evidence Lessons", description: "Appraise papers, statistics and study designs in short lessons.", href: "/learn/subjects/research", icon: "research" },
    ],
  },
  {
    id: "professional", number: "03", kicker: "Grow with purpose",
    title: "Workshops & Professional Growth",
    headline: "Hands-on skills that transfer to the clinic.",
    description: "Practical workshops, CPD opportunities, research support and professional development.",
    links: [
      { title: "Workshops & CPD", description: "Explore upcoming practical training opportunities.", href: "/workshops", icon: "calendar", featured: true },
      { title: "Training Archive", description: "Revisit previous workshops and learning activities.", href: "/training", icon: "book" },
      { title: "Research Support", description: "Study research methods and evidence-informed practice.", href: "/research", icon: "research" },
      { title: "Verify Certificate", description: "Verify your PNA workshop or training certificate.", href: "/verify", icon: "certificate" },
      { title: "About PNA", description: "Our mission, approach and approved CPD status.", href: "/about", icon: "shield" },
    ],
  },
  {
    id: "care", number: "04", kicker: "Clear next steps",
    title: "I Need Physiotherapy",
    headline: "Understand your condition. Get the right care.",
    description: "Simple guidance, symptom checker and easy ways to book physiotherapy services.",
    links: [
      { title: "MSK Symptom Checker", description: "Screen possible patterns and identify safety warnings.", href: "/symptom-checker", icon: "symptoms", featured: true },
      { title: "Patient Care", description: "Explore physiotherapy services and appointment options.", href: "/patient-services", icon: "care" },
      { title: "Book an Appointment", description: "Request a physiotherapy consultation.", href: "/appointment", icon: "calendar" },
      { title: "Request a Home Visit", description: "Ask about physiotherapy where service is available.", href: "/home-visit", icon: "home" },
      { title: "RehabVerse Home Rehab", description: "A physiotherapist-approved programme with a 3D guide, day by day.", href: "/rehabverse", icon: "rehab" },
      { title: "Patient Handouts", description: "Free printable exercises and warning signs, English and Roman Urdu.", href: "/handouts", icon: "handout" },
      { title: "Health Calculators", description: "BMI, heart rate zones, posture screen and more.", href: "/health-calculators", icon: "calculator" },
      { title: "Home-Visit Cities", description: "See the 34 cities where you can ask for a home visit.", href: "/locations", icon: "pin" },
    ],
  },
];

export function PremiumPathwayBrowser({ showAtlas = true }: { showAtlas?: boolean }) {
  const [lang] = useLang();
  const ur = lang === "ur";
  const T = (en: string, key: keyof typeof UI_UR) => (ur ? UI_UR[key] : en);
  const gx = (g: Group) => (ur && GROUP_UR[g.id] ? { ...g, ...GROUP_UR[g.id] } : g);
  const lx = (g: Group, l: PortalLink) => (ur && LINK_UR[g.id + "|" + l.title]) || l.description;
  // Closed by default — open only when the visitor picks a pathway.
  const [selected, setSelected] = useState<GroupId | null>(null);
  const active0 = selected ? groups.find(group => group.id === selected) ?? null : null;
  const active = active0 ? gx(active0) : null;

  useEffect(() => {
    const fragment = window.location.hash.replace("#pna-zone-", "");
    if (groups.some(group => group.id === fragment)) setSelected(fragment as GroupId);
  }, []);

  const choose = (id: GroupId) => {
    // Clicking the same card again collapses the panel.
    if (selected === id) {
      setSelected(null);
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      return;
    }
    setSelected(id);
    window.history.replaceState(null, "", "#pna-zone-" + id);
    // Let React render the selected panel before bringing it into view.
    window.requestAnimationFrame(() => {
      const target = document.getElementById("pna-pathway-details");
      if (!target) return;
      target.scrollIntoView({
        block: "start",
        behavior: motionReduced() ? "auto" : "smooth",
      });
    });
  };

  return (
    <section id="explore-pna" data-pna-home-signature="v2" data-pna-feature-images="realistic-webp-v1" className="pna-sig-explore" aria-labelledby="pna-sig-heading">
      <div className="container-content">
        <div className="pna-sig-header">
          <div>
            <span className="pna-sig-overline"><span className="nx-live" /> {T("Four entrances · one academy","overline")}</span>
            <h2 id="pna-sig-heading">{T("Choose your entrance.","heading")}</h2>
            <p>{T("Pick who you are today — we’ll open the doors that matter most for you.","sub")}</p>
          </div>
          <span className="pna-sig-header-aside"><ShieldCheck size={17} aria-hidden="true"/> {T("Learn · Practice · Grow · Care","aside")}</span>
        </div>

        <div className="pna-vision-pathways" role="group" aria-label="Choose a PNA pathway">
          {groups.map(g0 => { const group = gx(g0); return (
            <button
              type="button"
              key={group.id}
              className={"pna-vision-pathway " + group.id + (selected === group.id ? " is-selected" : "")}
              onClick={() => choose(group.id)}
              aria-pressed={selected === group.id}
              aria-controls={selected ? "pna-pathway-details" : undefined}
            >
              <span className="pna-vision-pathway-num">{group.number}</span>
              <strong>{group.title}</strong>
              <span>{group.description}</span>
              <img
                className="pna-vision-pathway-photo"
                src={`/images/pathway-backgrounds/${pathwayBackgrounds[group.id]}.webp`}
                alt=""
                aria-hidden="true"
                width={754}
                height={498}
                loading="lazy"
                decoding="async"
              />
              <span className="pna-vision-pathway-state" aria-hidden="true">{selected === group.id ? T("Selected","selected") : T("Explore","explore")}</span>
              <span className="pna-vision-pathway-arrow"><ChevronRight size={18} aria-hidden="true"/></span>
            </button>
          ); })}
        </div>

        {active ? (
        <section id="pna-pathway-details" className={"pna-sig-detail pna-sig-detail-" + active.id}
          aria-labelledby="pna-sig-active-heading" aria-live="polite">
          <div className="pna-sig-detail-meta" aria-hidden="true"><span><span className="pna-sig-detail-meta-dot"/> {T("SELECTED PATHWAY","pathway")}</span><strong>{active.number} / 04</strong></div>
          <div className="pna-sig-detail-head">
            <div className="pna-sig-detail-head-main">
              <span className="pna-sig-overline">{active.kicker}</span>
              <h3 id="pna-sig-active-heading">{active.title}</h3>
              <p className="pna-sig-detail-lead">{active.headline}</p>
              <p className="pna-sig-detail-description">{active.description}</p>
            </div>
            <PnaPathwayArtwork kind={active.id} className="pna-sig-detail-art" />
          </div>
          <div className="pna-tile-grid">
            {active.links.filter(link => showAtlas || link.href !== "/clinical-visual-atlas").map(link => {
              const Icon = icons[link.icon];
              const visual = featureVisuals[link.href];
              return (
                <a key={link.href} className={"pna-sig-link pna-tile" + (link.featured ? " is-featured" : "")} href={link.href}>
                  <span className="pna-tile-media" aria-hidden="true">
                    {visual ? (
                      <img
                        className="pna-sig-feature-image"
                        src={`/images/pathway-features/${visual.file}.webp`}
                        alt=""
                        width={visual.width}
                        height={192}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <span className="pna-tile-glyph"><Icon size={34} /></span>
                    )}
                    {link.featured && <em className="pna-tile-ribbon">{T("Featured","featured")}</em>}
                  </span>
                  <span className="pna-tile-body">
                    <span className="pna-tile-icon" aria-hidden="true"><Icon size={18} /></span>
                    <strong className="pna-tile-title">{link.title}<ArrowRight className="pna-tile-arrow" size={15} aria-hidden="true" /></strong>
                    <span className="pna-tile-desc">{lx(active0 as Group, link)}</span>
                  </span>
                </a>
              );
            })}
          </div>
          <p className="pna-sig-access-note">{T("Looking for something else? Select another pathway above or use the search bar.","more")}</p>
        </section>
        ) : (
          <p className="pna-sig-access-note" style={{marginTop: "1.25rem", textAlign: "center"}}>
            {T("Tap a pathway above to open its menu.","tap")}
          </p>
        )}
      </div>
    </section>
  );
}
