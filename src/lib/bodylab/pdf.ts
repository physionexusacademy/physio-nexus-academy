/**
 * The Body Lab PDF: only the results the person ticked, one or many, in English or Roman Urdu. Pure TypeScript (no browser code), built from small text sections, so it
 * is tested in node and is loaded only when someone presses Download. Nothing is sent anywhere.
 */
import { A4, PdfDoc, textWidth, wrap, type Rgb } from "../posture/pdf-writer.ts";
import { TOOL_NAMES, type LabSection } from "./types.ts";

const NAVY: Rgb = [0.04, 0.12, 0.24];
const TEAL: Rgb = [0.05, 0.62, 0.6];
const INK: Rgb = [0.09, 0.13, 0.2];
const GREY: Rgb = [0.4, 0.45, 0.53];
const PALE: Rgb = [0.95, 0.97, 0.99];
const RULE: Rgb = [0.82, 0.87, 0.92];
const WHITE: Rgb = [1, 1, 1];
const M = 40, CW = A4.w - M * 2, TOP = 52, BOTTOM = A4.h - 46;

export const LAB_TEXT = {
  title: { en: "Body Lab report", ur: "Body Lab report" },
  subtitle: { en: "Movement and posture screening made on the person's own device. It is a learning and awareness aid, not a diagnosis.", ur: "Harkat aur posture ki screening jo shakhs ke apne device par bani. Yeh seekhne aur aagahi ka zariya hai, tashkhees nahi." },
  patient: { en: "Name", ur: "Naam" },
  date: { en: "Date", ur: "Tareekh" },
  possible: { en: "Possible contributing factors (an idea to check, not a finding)", ur: "Mumkina wajoohaat (check karne ka andaza, nateeja nahi)" },
  confirm: { en: "To confirm:", ur: "Tasdeeq ke liye:" },
  safe: { en: "See a physiotherapist or doctor if you have pain that does not settle, numbness or tingling, weakness, or any worry. A phone camera cannot see muscles, nerves, fascia or bones, so this report cannot say why a movement looks the way it does.", ur: "Dard jo na thame, sunn hona ya jhunjhunahat, kamzori, ya koi fikr ho to physiotherapist ya doctor ko dikhayein. Phone camera muscles, nerves, fascia ya haddiyan nahi dekh sakta, is liye yeh report nahi bata sakti ke harkat aisi kyun hai." },
  footer: { en: "Physio Nexus Academy · physionexusacademy.com · Screening aid, not a diagnosis", ur: "Physio Nexus Academy · physionexusacademy.com · Screening ka zariya, tashkhees nahi" },
  page: { en: "Page", ur: "Safha" },
  none: { en: "No results chosen.", ur: "Koi nateeja nahi chuna gaya." },
};

export function buildLabPdf(input: { sections: LabSection[]; name: string; lang: "en" | "ur"; dateText: string }): Uint8Array {
  const L = (b: { en: string; ur: string }) => (input.lang === "ur" ? b.ur : b.en);
  const doc = new PdfDoc({ title: L(LAB_TEXT.title), author: "Physio Nexus Academy", subject: L(LAB_TEXT.subtitle) });
  let y = 0, pageNo = 0;
  const chrome = () => {
    pageNo++; doc.addPage();
    if (pageNo === 1) {
      doc.rect(0, 0, A4.w, 78, { fill: NAVY }); doc.rect(0, 74, A4.w, 4, { fill: TEAL });
      doc.text("Physio Nexus Academy", M, 30, { size: 11, bold: true, color: [0.55, 0.9, 0.86] });
      doc.text(L(LAB_TEXT.title), M, 56, { size: 22, bold: true, color: WHITE });
      y = 100;
    } else {
      doc.rect(0, 0, A4.w, 6, { fill: NAVY });
      doc.text(`Physio Nexus Academy · ${L(LAB_TEXT.title)}`, M, 28, { size: 8.5, bold: true, color: GREY });
      doc.line(M, 36, A4.w - M, 36, { color: RULE });
      y = TOP;
    }
  };
  const ensure = (h: number) => { if (y + h > BOTTOM) chrome(); };
  const heading = (s: string, size = 13.5) => { ensure(60); y += 6; doc.text(s, M, y + 12, { size, bold: true, color: NAVY }); doc.rect(M, y + 18, 28, 2.4, { fill: TEAL }); y += 32; };
  const para = (s: string, o: { size?: number; color?: Rgb; bold?: boolean; indent?: number; gap?: number } = {}) => {
    const size = o.size ?? 10, lh = size * 1.38;
    for (const line of wrap(s, CW - (o.indent ?? 0), size, !!o.bold)) { ensure(lh); doc.text(line, M + (o.indent ?? 0), y + size, { size, color: o.color ?? INK, bold: o.bold }); y += lh; }
    y += o.gap ?? 4;
  };

  chrome();
  doc.text([input.name ? `${L(LAB_TEXT.patient)}: ${input.name}` : "", `${L(LAB_TEXT.date)}: ${input.dateText}`].filter(Boolean).join("   ·   "), M, y + 8, { size: 10.5, bold: true, color: INK });
  y += 22;
  para(L(LAB_TEXT.subtitle), { size: 9, color: GREY, gap: 8 });
  if (!input.sections.length) para(L(LAB_TEXT.none));

  for (const s of input.sections) {
    heading(`${L(TOOL_NAMES[s.tool])} — ${L(s.title)}`);
    if (s.summary.length) {
      const lines = s.summary.flatMap((g) => wrap(L(g), CW - 30, 10.5));
      const h = 16 + lines.length * 14.5;
      ensure(h + 8);
      doc.rect(M, y, CW, h, { fill: PALE, stroke: RULE, radius: 8 }); doc.rect(M, y, 5, h, { fill: TEAL });
      let ly = y + 22;
      for (const l of lines) { doc.text(l, M + 18, ly, { size: 10.5, color: INK }); ly += 14.5; }
      y += h + 10;
    }
    for (const m of s.metrics) {
      ensure(30);
      doc.line(M, y, A4.w - M, y, { color: RULE });
      doc.text(L(m.label), M, y + 16, { size: 10.5, bold: true, color: INK });
      doc.text(`${m.value}${m.margin ? "  " + m.margin : ""}`, A4.w - M, y + 16, { size: 10.5, bold: true, color: NAVY, align: "right" });
      y += 24;
      if (m.note) para(L(m.note), { size: 9, color: GREY, indent: 8, gap: 2 });
    }
    if (s.causes?.length) {
      heading(L(LAB_TEXT.possible), 11.5);
      for (const c of s.causes) {
        para(L(c.fault), { bold: true, gap: 2 });
        for (const p of c.possible) para(`• ${L(p)}`, { indent: 10, gap: 1 });
        para(`${L(LAB_TEXT.confirm)} ${L(c.confirm)}${c.lesson ? ` physionexusacademy.com${c.lesson}` : ""}`, { size: 9, color: GREY, indent: 10, gap: 6 });
      }
    }
    y += 6;
  }

  heading(L({ en: "Please remember", ur: "Yaad rakhein" }), 12);
  para(L(LAB_TEXT.safe), { size: 9.5 });
  doc.footerOnAll((p) => ({ y: A4.h - 24, left: L(LAB_TEXT.footer), right: `${L(LAB_TEXT.page)} ${p}` }));
  void textWidth;
  return doc.bytes();
}

export const labFileName = (name: string, sections: LabSection[], when = new Date()) => {
  const day = when.toISOString().slice(0, 10);
  const who = name.trim().replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);
  const tools = Array.from(new Set(sections.map((s) => s.tool)));
  const part = tools.length === 1 ? tools[0] : tools.length ? "multi" : "report";
  return `PNA-Body-Lab-${part}${who ? "-" + who : ""}-${day}.pdf`;
};
