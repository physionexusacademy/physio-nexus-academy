"use client";

import { dptYear } from "@/lib/university/year-label";
import { useEffect, useState } from "react";
import { ArrowRight, GraduationCap, Pencil } from "lucide-react";
import { Crest } from "./Crest";

const KEY = "pna-university-v1";
type Card = { name: string; year: number; no: string };

/** A student number that stays the same for the same name (only kept on this device). */
const studentNo = (name: string) => {
  let h = 2166136261;
  for (const ch of name.trim().toLowerCase()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return `PNA-${new Date().getFullYear()}-${String(Math.abs(h) % 100000).padStart(5, "0")}`;
};

/** Enrolment: the student's name and year, kept in this browser only, shown as a student card that leads to their year. */
export function Admission({ years }: { years: { n: number; name: string }[] }) {
  const [card, setCard] = useState<Card | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [year, setYear] = useState(1);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Card | null;
      if (saved?.name && saved.year) setCard(saved);
    } catch {
      /* storage blocked: the form stays */
    }
  }, []);
  const save = () => {
    const c = { name: name.trim().slice(0, 60), year, no: studentNo(name) };
    if (!c.name) return;
    setCard(c);
    setEditing(false);
    try {
      localStorage.setItem(KEY, JSON.stringify(c));
    } catch {
      /* kept for this visit */
    }
  };
  if (card && !editing) {
    const y = years.find((x) => x.n === card.year);
    return (
      <div className="uni-idcard" data-uni-idcard>
        <div className="uni-idcard-top">
          <Crest size={46} />
          <div>
            <p className="uni-idcard-school">PNA Academia</p>
            <p className="uni-idcard-sub">DPT learning programme · Study card</p>
          </div>
        </div>
        <p className="uni-idcard-name">{card.name}</p>
        <p className="uni-idcard-line">Doctor of Physical Therapy · {dptYear(card.year)}{y ? ` · ${y.name}` : ""}</p>
        <p className="uni-idcard-no">{card.no}</p>
        <div className="uni-idcard-actions">
          <a className="uni-btn uni-btn-gold" href={`/academia/year/${card.year}`}>Enter your year <ArrowRight size={16} aria-hidden="true" /></a>
          <button type="button" className="uni-btn uni-btn-ghost" onClick={() => { setName(card.name); setYear(card.year); setEditing(true); }}>
            <Pencil size={14} aria-hidden="true" /> Change
          </button>
        </div>
      </div>
    );
  }
  return (
    <form className="uni-admit" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <p className="uni-admit-kicker"><GraduationCap size={16} aria-hidden="true" /> Admission</p>
      <p className="uni-admit-title">Enrol in seconds, free</p>
      <label className="uni-field">Your name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Ayesha Khan" autoComplete="name" /></label>
      <label className="uni-field">Your year<select value={year} onChange={(e) => setYear(Number(e.target.value))}>{years.map((y) => <option key={y.n} value={y.n}>{dptYear(y.n)} · {y.name}</option>)}</select></label>
      <button type="submit" className="uni-btn uni-btn-gold" disabled={!name.trim()}>Get my student card <ArrowRight size={16} aria-hidden="true" /></button>
      <p className="uni-admit-note">Kept on this device only.</p>
    </form>
  );
}
