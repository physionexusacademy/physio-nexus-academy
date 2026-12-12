import { levelFor, levels } from "./levels";
import { mainSources, sourceInfo, type StudentSummary } from "./insights";

export const CARD_W = 1080;
export const CARD_H = 1350;
export type NameMode = "full" | "first" | "hidden";

const STAGES: Record<string, string> = { "year1-2": "DPT year 1–2", "year3-4": "DPT year 3–4", "final-intern": "Final year / intern", graduate: "Practising physiotherapist", other: "Learner" };
const TIERS = [
  ["#7dd3fc", "#38bdf8"],
  ["#5eead4", "#14b8a6"],
  ["#c4b5fd", "#8b5cf6"],
  ["#fcd34d", "#f59e0b"],
  ["#fda4af", "#f43f5e"],
];
const FONT = '"Inter","Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif';

export function cardName(summary: StudentSummary, mode: NameMode) {
  const full = (summary.profile?.display_name ?? "PNA Student").trim() || "PNA Student";
  if (mode === "hidden") return "PNA Student";
  return mode === "first" ? full.split(/\s+/)[0] : full;
}

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function fit(c: CanvasRenderingContext2D, text: string, weight: number, max: number, start: number, min: number) {
  let size = start;
  c.font = `${weight} ${size}px ${FONT}`;
  while (c.measureText(text).width > max && size > min) {
    size -= 2;
    c.font = `${weight} ${size}px ${FONT}`;
  }
  return size;
}

function loadLogo(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = "/images/pna-logo.png";
  });
}

/** Draws the student's card on a 1080×1350 canvas. Everything comes from the student's own summary. */
export async function drawCard(canvas: HTMLCanvasElement, summary: StudentSummary, mode: NameMode) {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const c = canvas.getContext("2d");
  if (!c) return;
  try { await document.fonts?.ready; } catch {}
  const logo = await loadLogo();

  const xp = summary.totals?.xp ?? 0;
  const lv = levelFor(xp);
  const [t1, t2] = TIERS[Math.min(lv.index, TIERS.length - 1)];
  const streak = summary.streak ?? { current: 0, best: 0 };
  const profile = summary.profile;

  // background
  const bg = c.createLinearGradient(0, 0, CARD_W, CARD_H);
  bg.addColorStop(0, "#061426");
  bg.addColorStop(0.55, "#0a2342");
  bg.addColorStop(1, "#071a33");
  c.fillStyle = bg;
  c.fillRect(0, 0, CARD_W, CARD_H);
  const glow = c.createRadialGradient(880, 160, 20, 880, 160, 620);
  glow.addColorStop(0, "rgba(45,212,191,.34)");
  glow.addColorStop(1, "rgba(45,212,191,0)");
  c.fillStyle = glow;
  c.fillRect(0, 0, CARD_W, CARD_H);
  const glow2 = c.createRadialGradient(120, 1250, 20, 120, 1250, 560);
  glow2.addColorStop(0, "rgba(139,92,246,.30)");
  glow2.addColorStop(1, "rgba(139,92,246,0)");
  c.fillStyle = glow2;
  c.fillRect(0, 0, CARD_W, CARD_H);
  c.fillStyle = "rgba(255,255,255,.05)";
  for (let y = 40; y < CARD_H; y += 54) for (let x = 40; x < CARD_W; x += 54) { c.beginPath(); c.arc(x, y, 1.6, 0, Math.PI * 2); c.fill(); }

  // frame
  const frame = c.createLinearGradient(0, 0, CARD_W, CARD_H);
  frame.addColorStop(0, t1);
  frame.addColorStop(1, "rgba(255,255,255,.1)");
  c.lineWidth = 3;
  c.strokeStyle = frame;
  rr(c, 28, 28, CARD_W - 56, CARD_H - 56, 44);
  c.stroke();

  // header
  if (logo) {
    c.save();
    rr(c, 76, 76, 96, 96, 22);
    c.clip();
    c.fillStyle = "#fff";
    c.fillRect(76, 76, 96, 96);
    c.drawImage(logo, 82, 82, 84, 84);
    c.restore();
  }
  c.fillStyle = "#f2f8ff";
  c.font = `800 34px ${FONT}`;
  c.textBaseline = "alphabetic";
  c.textAlign = "left";
  c.fillText("PHYSIO NEXUS ACADEMY", 196, 118);
  c.fillStyle = t1;
  c.font = `700 24px ${FONT}`;
  c.fillText("STUDENT CARD", 196, 156);

  // name
  const name = cardName(summary, mode);
  c.fillStyle = "#ffffff";
  const size = fit(c, name, 800, CARD_W - 152, 92, 44);
  c.font = `800 ${size}px ${FONT}`;
  c.fillText(name, 76, 290);
  const sub = [profile?.stage ? STAGES[profile.stage] ?? "" : "", mode === "hidden" ? "" : [profile?.university, profile?.city].filter(Boolean).join(", ")].filter(Boolean).join("  ·  ");
  if (sub) {
    c.fillStyle = "rgba(220,235,255,.72)";
    fit(c, sub, 500, CARD_W - 152, 30, 20);
    c.fillText(sub, 76, 340);
  }

  // level pill
  const pill = lv.current.name.toUpperCase();
  c.font = `800 28px ${FONT}`;
  const pw = c.measureText(pill).width + 64;
  const pg = c.createLinearGradient(76, 0, 76 + pw, 0);
  pg.addColorStop(0, t1);
  pg.addColorStop(1, t2);
  c.fillStyle = pg;
  rr(c, 76, 380, pw, 64, 32);
  c.fill();
  c.fillStyle = "#04141f";
  c.fillText(pill, 108, 422);

  // xp ring
  const cx = CARD_W / 2, cy = 700, R = 170;
  c.lineWidth = 26;
  c.lineCap = "round";
  c.strokeStyle = "rgba(255,255,255,.1)";
  c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();
  const rg = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  rg.addColorStop(0, t1);
  rg.addColorStop(1, t2);
  c.strokeStyle = rg;
  c.shadowColor = t2;
  c.shadowBlur = 28;
  c.beginPath(); c.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + (Math.max(3, lv.percent) / 100) * Math.PI * 2); c.stroke();
  c.shadowBlur = 0;
  c.textAlign = "center";
  c.fillStyle = "#fff";
  c.font = `800 104px ${FONT}`;
  c.fillText(String(xp), cx, cy + 28);
  c.fillStyle = "rgba(220,235,255,.75)";
  c.font = `700 30px ${FONT}`;
  c.fillText("TOTAL XP", cx, cy + 78);
  c.font = `600 28px ${FONT}`;
  c.fillStyle = "rgba(220,235,255,.8)";
  c.fillText(lv.next ? `${lv.toNext} XP to ${lv.next.name}` : "Top level reached", cx, cy + R + 66);

  // stat boxes
  const stats: [string, string][] = [
    [String(streak.current), "DAY STREAK"],
    [String(summary.totals?.active_days ?? 0), "ACTIVE DAYS"],
    [String(summary.totals?.events ?? 0), "ACTIVITIES"],
  ];
  const bw = 292, gap = 24, bx = (CARD_W - (bw * 3 + gap * 2)) / 2;
  stats.forEach(([v, l], i) => {
    const x = bx + i * (bw + gap);
    c.fillStyle = "rgba(255,255,255,.07)";
    rr(c, x, 1010 - 0, bw, 124, 26);
    c.fill();
    c.strokeStyle = "rgba(255,255,255,.14)";
    c.lineWidth = 2;
    rr(c, x, 1010, bw, 124, 26);
    c.stroke();
    c.textAlign = "center";
    c.fillStyle = "#fff";
    c.font = `800 52px ${FONT}`;
    c.fillText(v, x + bw / 2, 1070);
    c.fillStyle = "rgba(220,235,255,.7)";
    c.font = `700 22px ${FONT}`;
    c.fillText(l, x + bw / 2, 1108);
  });

  // skills bars
  const per = mainSources.map((s) => ({ s, xp: (summary.by_source ?? []).find((x) => x.source === s)?.xp ?? 0 }));
  const max = Math.max(1, ...per.map((p) => p.xp));
  c.textAlign = "left";
  const barW = (CARD_W - 152 - 3 * 18) / 4;
  per.forEach((p, i) => {
    const x = 76 + i * (barW + 18);
    c.fillStyle = "rgba(255,255,255,.1)";
    rr(c, x, 1166, barW, 10, 5);
    c.fill();
    c.fillStyle = t1;
    rr(c, x, 1166, Math.max(10, (p.xp / max) * barW), 10, 5);
    c.fill();
    c.fillStyle = "rgba(220,235,255,.82)";
    c.font = `700 20px ${FONT}`;
    c.fillText(sourceInfo[p.s].short, x, 1204);
  });

  // footer
  c.fillStyle = "rgba(220,235,255,.6)";
  c.font = `600 24px ${FONT}`;
  c.textAlign = "left";
  const since = summary.totals?.first_day ?? profile?.created_at?.slice(0, 10);
  c.fillText(since ? `Learning with PNA since ${since.slice(0, 7)}` : "Learning with PNA", 76, 1274);
  c.textAlign = "right";
  c.fillStyle = t1;
  c.font = `800 26px ${FONT}`;
  c.fillText("physionexusacademy.com", CARD_W - 76, 1274);
}

export function cardShareText(summary: StudentSummary, mode: NameMode) {
  const xp = summary.totals?.xp ?? 0;
  const lv = levelFor(xp).current.name;
  const streak = summary.streak?.current ?? 0;
  const who = mode === "hidden" ? "I" : cardName(summary, mode);
  return `${who} reached ${lv} on Physio Nexus Academy: ${xp} XP, ${streak}-day streak. Learn physiotherapy free: https://physionexusacademy.com`;
}

export const CARD_LEVELS = levels.length;
