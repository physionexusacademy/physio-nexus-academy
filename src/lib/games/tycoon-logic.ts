import { rng, shuffle } from "./common.ts";
import { rate, dealHand, type Boss, type BossData, type Rating } from "./boss-logic.ts";

export const DAYS = 14;
export const START_CASH = 15000;
export const START_REP = 40;
export const RENT = 2500;
export type UpgradeId = "reception" | "exercise" | "cpd" | "assess" | "poster" | "room";
export type Upgrade = { id: UpgradeId; emoji: string; cost: number; en: string; ur: string; ten: string; tur: string };
export const UPGRADES: Upgrade[] = [
  { id: "assess", emoji: "🚩", cost: 9000, en: "Assessment kit", ur: "Assessment kit", ten: "Flags patients who show red-flag signs, so you refer them urgently.", tur: "Red-flag nishaniyon wale mareez par nishan lagata hai taake aap unhe fori refer karein." },
  { id: "cpd", emoji: "🎓", cost: 10000, en: "CPD course", ur: "CPD course", ten: "Marks treatment cards that are harmful for the patient in front of you.", tur: "Un treatment cards par nishan lagata hai jo is mareez ke liye nuksan deh hain." },
  { id: "reception", emoji: "🛎️", cost: 8000, en: "Receptionist", ur: "Receptionist", ten: "One more patient books every day.", tur: "Roz aik aur mareez book hota hai." },
  { id: "exercise", emoji: "🏋️", cost: 12000, en: "Exercise corner", ur: "Exercise corner", ten: "Patients with a strong plan pay 20% more (they come back and refer friends).", tur: "Mazboot plan wale mareez 20% zyada dete hain (wapas aate hain, dost bhejte hain)." },
  { id: "poster", emoji: "🖼️", cost: 5000, en: "Education poster", ur: "Education poster", ten: "Reputation grows by 1 every day.", tur: "Reputation roz 1 barhti hai." },
  { id: "room", emoji: "🛋️", cost: 15000, en: "Second treatment room", ur: "Doosra treatment room", ten: "Plan up to 3 treatments per patient (more help, more risk).", tur: "Har mareez ke liye 3 tak treatments (zyada faida, zyada khatra)." },
];
export type Event = { id: string; emoji: string; en: string; ur: string; patients?: number; cash?: number; rep?: number };
export const EVENTS: Event[] = [
  { id: "team", emoji: "⚽", en: "A local football team visits: 2 extra patients.", ur: "Local football team aayi: 2 extra mareez.", patients: 2 },
  { id: "fault", emoji: "🔧", en: "Equipment fault: repairs cost Rs 1,500.", ur: "Machine kharab: marammat Rs 1,500.", cash: -1500 },
  { id: "doctor", emoji: "👨‍⚕️", en: "A doctor refers a patient to you: 1 extra patient and +1 reputation.", ur: "Doctor ne aik mareez bheja: 1 extra mareez aur +1 reputation.", patients: 1, rep: 1 },
  { id: "rain", emoji: "🌧️", en: "Heavy rain: one patient cancels.", ur: "Tez barish: aik mareez cancel.", patients: -1 },
];
export type Owned = Partial<Record<UpgradeId, boolean>>;
export type Outcome = "great" | "good" | "fair" | "poor" | "harm" | "referred" | "missed";
export type Treated = { outcome: Outcome; fee: number; rep: number; cash: number; points: number; ratings: Rating[] };

export const slots = (o: Owned) => (o.room ? 3 : 2);
export function patientsForDay(rep: number, o: Owned, extra = 0) { return Math.max(2, 3 + (rep >= 40 ? 1 : 0) + (rep >= 70 ? 1 : 0) + (o.reception ? 1 : 0) + extra); }
/** Up to one red-flag patient a day (12% chance). */
export function dayQueue(data: BossData, n: number, r: () => number): Boss[] {
  const normal = shuffle(data.bosses.filter((b) => !b.red), r), reds = shuffle(data.bosses.filter((b) => b.red), r);
  const q = normal.slice(0, n);
  if (reds.length && r() < 0.12) q[Math.floor(r() * q.length)] = reds[0];
  return q;
}
export const handFor = (b: Boss, data: BossData, r: () => number) => dealHand(b, data.cards, r);
const POINTS: Record<Rating, number> = { strong: 4, ok: 2, weak: 0, harmful: -5, redflag: -5 };
/** The result of one consultation with the chosen treatment cards. */
export function treat(b: Boss, cards: string[], o: Owned): Treated {
  const ratings = cards.map((c) => rate(b, c));
  if (b.red) {
    return cards.includes("refer") ? { outcome: "referred", fee: 800, rep: 6, cash: 0, points: 0, ratings } : { outcome: "missed", fee: 0, rep: -12, cash: -4000, points: -10, ratings };
  }
  const points = ratings.reduce((s, x) => s + POINTS[x], 0);
  const strong = ratings.filter((x) => x === "strong").length >= 2;
  const bonus = o.exercise && strong ? 1.2 : 1;
  if (points >= 7) return { outcome: "great", fee: Math.round(3000 * bonus), rep: 4, cash: 0, points, ratings };
  if (points >= 4) return { outcome: "good", fee: Math.round(2500 * bonus), rep: 2, cash: 0, points, ratings };
  if (points >= 2) return { outcome: "fair", fee: 1800, rep: 1, cash: 0, points, ratings };
  if (points >= 0) return { outcome: "poor", fee: 1200, rep: -1, cash: 0, points, ratings };
  return { outcome: "harm", fee: 0, rep: -6, cash: -1000, points, ratings };
}
export type Totals = { cash: number; rep: number; helped: number; treated: number };
/** Final score: profit counts, but reputation and patients helped count most. */
export const tycoonScore = (t: Totals) => Math.max(1, Math.round(Math.max(0, t.cash) / 20 + Math.max(0, Math.min(100, t.rep)) * 40 + t.helped * 15));
export const MAX_TYCOON_SCORE = 20000;

/** Simulation helper for the validator: plays a whole run with a policy. */
export function simulate(data: BossData, seed: number, skill: "random" | "best"): Totals & { score: number } {
  const r = rng(seed);
  let cash = START_CASH, rep = START_REP, helped = 0, treated = 0; const o: Owned = {};
  const buy: UpgradeId[] = ["assess", "exercise", "reception", "poster", "cpd"];
  for (let day = 1; day <= DAYS; day++) {
    const ev = r() < 0.25 ? EVENTS[Math.floor(r() * EVENTS.length)] : null;
    if (ev?.cash) cash += ev.cash; if (ev?.rep) rep += ev.rep;
    for (const b of dayQueue(data, patientsForDay(rep, o, ev?.patients ?? 0), r)) {
      const hand = handFor(b, data, r);
      let pick: string[];
      if (skill === "best") { pick = b.red ? ["refer"] : hand.map((c) => ({ c, v: POINTS[rate(b, c)] })).sort((a, z) => z.v - a.v).slice(0, slots(o)).map((x) => x.c); }
      else pick = shuffle(hand, r).slice(0, slots(o));
      const res = treat(b, pick, o); cash += res.fee + res.cash; rep = Math.max(0, Math.min(100, rep + res.rep)); treated++; if (res.outcome === "great" || res.outcome === "good" || res.outcome === "referred") helped++;
    }
    cash -= RENT; if (o.poster) rep = Math.min(100, rep + 1);
    if (skill === "best") for (const id of buy) { const u = UPGRADES.find((x) => x.id === id)!; if (!o[id] && cash > u.cost + RENT * 3) { o[id] = true; cash -= u.cost; } }
    if (rep <= 0) break;
  }
  return { cash, rep, helped, treated, score: tycoonScore({ cash, rep, helped, treated }) };
}
