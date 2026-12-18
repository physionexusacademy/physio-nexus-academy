import type { Bi } from "./data";

/** Pelvic floor games a physiotherapist can prescribe. They guide timing and breathing only (a camera cannot see the pelvic floor); nothing is measured or saved. */
export type PelvicGame = { slug: string; name: string; emoji: string; what: Bi; trains: string[] };
export const PELVIC_GAMES: PelvicGame[] = [
  { slug: "kegel-elevator", name: "Kegel Elevator", emoji: "🛗", what: { en: "Squeeze and lift as the lift rises, let go as it comes down (5 s hold, 5 s rest, 8 rounds).", ru: "Lift ke saath dabayein aur upar khinchein, neeche aate waqt chhor dein (5 s hold, 5 s aaram, 8 round)." }, trains: ["kegel-hold-and-count", "kegel-side-lying", "kegel-standing", "pelvic-floor-bridge"] },
  { slug: "flick-beat", name: "Flick Beat", emoji: "💓", what: { en: "Quick squeeze and let go on every beat (16 beats).", ru: "Har beat par tezi se dabayein aur chhor dein (16 beats)." }, trains: ["kegel-quick-flicks", "the-knack"] },
];
export const gameForExercise = (id: string) => PELVIC_GAMES.find((g) => g.trains.includes(id));
