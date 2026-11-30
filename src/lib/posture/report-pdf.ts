/**
 * The Full Posture Scan as a PDF the person (or the clinic) can keep or hand to a patient: the 3D skeleton views, the four pictures with the lines the numbers were
 * read from, the status of each body region, every number with its margin of error, and the advice. Built in the browser from what is already on the screen:
 * nothing is sent anywhere, and the code is loaded only when someone presses "Download PDF" (it is not in the Worker). All wording is resolved by the caller (English
 * or Roman Urdu), so this file only lays it out. Pure TypeScript with no browser code, so it is tested in node (scripts/validate-posture-scan.ts).
 */
import { A4, PdfDoc, textWidth, wrap, type JpegImage, type Rgb } from "./pdf-writer.ts";

export type Band = "typical" | "within_error" | "mild" | "marked";
export type ReportPdfInput = {
  title: string;
  subtitle: string;
  brand: string;
  patientLabel: string;
  patientName: string;
  dateLabel: string;
  dateText: string;
  glanceTitle: string;
  glance: string[];
  skeletonTitle: string;
  skeleton: { label: string; jpeg: JpegImage }[];
  skeletonNote: string;
  legend: [string, string, string];
  regionsTitle: string;
  regions: { label: string; sev: 0 | 1 | 2 | null; chip: string; says: string }[];
  photosTitle: string;
  photos: { label: string; jpeg: JpegImage }[];
  photosNote: string;
  numbersTitle: string;
  metrics: { label: string; value: string; margin: string; band: Band; chip: string; line: string; direction?: string; note?: string; what: string; whatLabel: string }[];
  bendTitle: string;
  bend: { label: string; value: string; margin: string; what: string }[];
  bendNotes: string[];
  factorsTitle: string;
  factors: { label: string; note: string }[];
  nextTitle: string;
  next: string[];
  safeTitle: string;
  safe: string;
  limitsTitle: string;
  limits: string[];
  footer: string;
  pageWord: string;
};

const NAVY: Rgb = [0.04, 0.12, 0.24];
const TEAL: Rgb = [0.05, 0.62, 0.6];
const INK: Rgb = [0.09, 0.13, 0.2];
const GREY: Rgb = [0.4, 0.45, 0.53];
const PALE: Rgb = [0.95, 0.97, 0.99];
const RULE: Rgb = [0.82, 0.87, 0.92];
const GREEN: Rgb = [0.1, 0.55, 0.36];
const AMBER: Rgb = [0.96, 0.66, 0.1];
const RED: Rgb = [0.8, 0.25, 0.13];
const NONE: Rgb = [0.55, 0.6, 0.66];
const WHITE: Rgb = [1, 1, 1];

const bandColour = (b: Band): Rgb => (b === "mild" ? AMBER : b === "marked" ? RED : GREEN);
const sevColour = (s: 0 | 1 | 2 | null): Rgb => (s === null ? NONE : s === 0 ? GREEN : s === 1 ? AMBER : RED);
const onChip = (c: Rgb): Rgb => (c === AMBER ? [0.2, 0.12, 0] : WHITE);

const M = 40;
const CW = A4.w - M * 2;
const TOP = 52;
const BOTTOM = A4.h - 46;

export function buildReportPdf(input: ReportPdfInput): Uint8Array {
  const doc = new PdfDoc({ title: input.title, author: input.brand, subject: input.subtitle });
  let y = 0;
  let pageNo = 0;

  const chrome = () => {
    pageNo++;
    doc.addPage();
    if (pageNo === 1) {
      doc.rect(0, 0, A4.w, 78, { fill: NAVY });
      doc.rect(0, 74, A4.w, 4, { fill: TEAL });
      doc.text(input.brand, M, 30, { size: 11, bold: true, color: [0.55, 0.9, 0.86] });
      doc.text(input.title, M, 56, { size: 22, bold: true, color: WHITE });
      y = 100;
    } else {
      doc.rect(0, 0, A4.w, 6, { fill: NAVY });
      doc.text(`${input.brand} · ${input.title}`, M, 28, { size: 8.5, bold: true, color: GREY });
      doc.line(M, 36, A4.w - M, 36, { color: RULE });
      y = TOP;
    }
  };
  const ensure = (h: number) => { if (y + h > BOTTOM) chrome(); };
  /** `keepWith` is the room the first block under the heading needs: a heading is never left alone at the bottom of a page. */
  const heading = (s: string, keepWith = 90) => {
    ensure(44 + keepWith);
    y += 6;
    doc.text(s, M, y + 12, { size: 13.5, bold: true, color: NAVY });
    doc.rect(M, y + 18, 28, 2.4, { fill: TEAL });
    y += 32;
  };
  const para = (s: string, o: { size?: number; color?: Rgb; bold?: boolean; indent?: number; gap?: number } = {}) => {
    const size = o.size ?? 10;
    const lh = size * 1.38;
    const lines = wrap(s, CW - (o.indent ?? 0), size, !!o.bold);
    for (const line of lines) { ensure(lh); doc.text(line, M + (o.indent ?? 0), y + size, { size, color: o.color ?? INK, bold: o.bold }); y += lh; }
    y += o.gap ?? 4;
  };
  const chip = (s: string, rightX: number, top: number, fill: Rgb) => {
    const w = textWidth(s, 8, true) + 14;
    doc.rect(rightX - w, top, w, 15, { fill, radius: 7.5 });
    doc.text(s, rightX - w / 2, top + 10.6, { size: 8, bold: true, color: onChip(fill), align: "center" });
  };

  chrome();

  // who and when
  const meta = [input.patientName ? `${input.patientLabel}: ${input.patientName}` : "", `${input.dateLabel}: ${input.dateText}`].filter(Boolean).join("   ·   ");
  doc.text(meta, M, y + 8, { size: 10.5, bold: true, color: INK });
  y += 22;
  para(input.subtitle, { size: 9, color: GREY, gap: 8 });

  // at a glance
  if (input.glance.length) {
    const lines = input.glance.flatMap((g) => wrap(g, CW - 30, 10.5));
    const h = 34 + lines.length * 14.5;
    ensure(h + 8);
    doc.rect(M, y, CW, h, { fill: PALE, stroke: RULE, radius: 8 });
    doc.rect(M, y, 5, h, { fill: TEAL });
    doc.text(input.glanceTitle, M + 18, y + 20, { size: 11.5, bold: true, color: NAVY });
    let ly = y + 38;
    for (const g of input.glance) { for (const l of wrap(g, CW - 30, 10.5)) { doc.text(l, M + 18, ly, { size: 10.5, color: INK }); ly += 14.5; } }
    y += h + 12;
  }

  // the 3D skeleton
  if (input.skeleton.length) {
    heading(input.skeletonTitle, 270);
    const n = input.skeleton.length;
    const gap = 10;
    const cellW = (CW - gap * (n - 1)) / n;
    const aspect = Math.max(...input.skeleton.map((s) => s.jpeg.h / s.jpeg.w));
    const cellH = Math.min(cellW * aspect, 250);
    ensure(cellH + 40);
    input.skeleton.forEach((s, i) => {
      const x = M + i * (cellW + gap);
      doc.rect(x, y, cellW, cellH, { fill: [0.04, 0.14, 0.27], radius: 8 });
      doc.image(s.jpeg, x + 2, y + 2, cellW - 4, cellH - 4);
      doc.text(s.label, x + cellW / 2, y + cellH + 13, { size: 9.5, bold: true, color: INK, align: "center" });
    });
    y += cellH + 24;
    // legend
    let lx = M;
    ([GREEN, AMBER, RED] as Rgb[]).forEach((c, i) => {
      doc.rect(lx, y - 8, 9, 9, { fill: c, radius: 2 });
      doc.text(input.legend[i], lx + 13, y, { size: 9, color: INK });
      lx += 13 + textWidth(input.legend[i], 9) + 18;
    });
    y += 10;
    para(input.skeletonNote, { size: 8.5, color: GREY, gap: 6 });
  }

  // regions
  if (input.regions.length) {
    heading(input.regionsTitle);
    const gap = 10;
    const cellW = (CW - gap) / 2;
    for (let i = 0; i < input.regions.length; i += 2) {
      const row = input.regions.slice(i, i + 2);
      const hs = row.map((r) => 34 + wrap(r.says, cellW - 24, 9.5).length * 13);
      const h = Math.max(...hs);
      ensure(h + 8);
      row.forEach((r, k) => {
        const x = M + k * (cellW + gap);
        const c = sevColour(r.sev);
        doc.rect(x, y, cellW, h, { fill: WHITE, stroke: RULE, radius: 8 });
        doc.rect(x, y + 6, 4, h - 12, { fill: c, radius: 2 });
        doc.text(r.label, x + 14, y + 19, { size: 10.5, bold: true, color: INK });
        chip(r.chip, x + cellW - 10, y + 8, c);
        let ty = y + 36;
        for (const l of wrap(r.says, cellW - 24, 9.5)) { doc.text(l, x + 14, ty, { size: 9.5, color: GREY }); ty += 13; }
      });
      y += h + 8;
    }
  }

  // the four pictures
  if (input.photos.length) {
    heading(input.photosTitle, 300);
    const gap = 12;
    const cellW = (CW - gap) / 2;
    const cellH = 285;
    for (let i = 0; i < input.photos.length; i += 2) {
      ensure(cellH + 30);
      input.photos.slice(i, i + 2).forEach((p, k) => {
        const x = M + k * (cellW + gap);
        doc.rect(x, y, cellW, cellH, { fill: [0.94, 0.95, 0.97], radius: 8 });
        doc.image(p.jpeg, x + 3, y + 3, cellW - 6, cellH - 6);
        doc.text(p.label, x + cellW / 2, y + cellH + 13, { size: 9.5, bold: true, color: INK, align: "center" });
      });
      y += cellH + 24;
    }
    para(input.photosNote, { size: 8.5, color: GREY, gap: 6 });
  }

  // the numbers
  if (input.metrics.length) {
    heading(input.numbersTitle, 140);
    for (const m of input.metrics) {
      const lineLines = wrap(m.line, CW - 30, 9.5);
      const dirLines = m.direction ? wrap(m.direction, CW - 30, 9.5, true) : [];
      const noteLines = m.note ? wrap(m.note, CW - 30, 8.5) : [];
      const whatLines = wrap(`${m.whatLabel}: ${m.what}`, CW - 30, 8.5);
      const h = 52 + (lineLines.length + dirLines.length) * 13 + (noteLines.length + whatLines.length) * 11.5 + 6;
      ensure(h + 8);
      const c = bandColour(m.band);
      doc.rect(M, y, CW, h, { fill: WHITE, stroke: RULE, radius: 8 });
      doc.rect(M, y + 6, 4, h - 12, { fill: c, radius: 2 });
      doc.text(m.label, M + 16, y + 19, { size: 11, bold: true, color: INK });
      chip(m.chip, M + CW - 12, y + 8, c);
      doc.text(m.value, M + 16, y + 42, { size: 19, bold: true, color: NAVY });
      doc.text(m.margin, M + 16 + textWidth(m.value, 19, true) + 6, y + 42, { size: 10, color: GREY });
      let ty = y + 58;
      for (const l of lineLines) { doc.text(l, M + 16, ty, { size: 9.5, color: INK }); ty += 13; }
      for (const l of dirLines) { doc.text(l, M + 16, ty, { size: 9.5, bold: true, color: TEAL }); ty += 13; }
      ty += 2;
      for (const l of noteLines) { doc.text(l, M + 16, ty, { size: 8.5, color: GREY }); ty += 11.5; }
      for (const l of whatLines) { doc.text(l, M + 16, ty, { size: 8.5, color: GREY }); ty += 11.5; }
      y += h + 8;
    }
  }

  // forward bend
  if (input.bend.length) {
    heading(input.bendTitle, 90);
    for (const b of input.bend) {
      const whatLines = wrap(b.what, CW - 30, 8.5);
      const h = 46 + whatLines.length * 11.5;
      ensure(h + 8);
      doc.rect(M, y, CW, h, { fill: WHITE, stroke: RULE, radius: 8 });
      doc.rect(M, y + 6, 4, h - 12, { fill: TEAL, radius: 2 });
      doc.text(b.label, M + 16, y + 19, { size: 11, bold: true, color: INK });
      doc.text(b.value, M + 16, y + 38, { size: 15, bold: true, color: NAVY });
      doc.text(b.margin, M + 16 + textWidth(b.value, 15, true) + 6, y + 38, { size: 10, color: GREY });
      let ty = y + 52;
      for (const l of whatLines) { doc.text(l, M + 16, ty, { size: 8.5, color: GREY }); ty += 11.5; }
      y += h + 8;
    }
    for (const n of input.bendNotes) para(n, { size: 9, color: GREY, gap: 3 });
  }

  // everyday factors
  if (input.factors.length) {
    heading(input.factorsTitle);
    for (const f of input.factors) {
      const lines = wrap(f.note, CW - 22, 9.5);
      ensure(16 + lines.length * 13);
      doc.rect(M, y + 4, 5, 5, { fill: TEAL, radius: 2.5 });
      doc.text(f.label, M + 14, y + 10, { size: 10.5, bold: true, color: INK });
      y += 15;
      for (const l of lines) { doc.text(l, M + 14, y + 8, { size: 9.5, color: GREY }); y += 13; }
      y += 3;
    }
  }

  // what next, safety, limits
  if (input.next.length) {
    heading(input.nextTitle);
    for (const n of input.next) para("• " + n, { size: 10, gap: 2 });
    y += 4;
  }
  {
    const lines = wrap(input.safe, CW - 32, 10);
    const h = 34 + lines.length * 14;
    ensure(h + 8);
    doc.rect(M, y, CW, h, { fill: [1, 0.96, 0.88], stroke: [0.95, 0.78, 0.4], radius: 8 });
    doc.text(input.safeTitle, M + 16, y + 20, { size: 10.5, bold: true, color: [0.55, 0.3, 0] });
    let ty = y + 38;
    for (const l of lines) { doc.text(l, M + 16, ty, { size: 10, color: [0.3, 0.2, 0.05] }); ty += 14; }
    y += h + 12;
  }
  if (input.limits.length) {
    heading(input.limitsTitle);
    for (const l of input.limits) para("• " + l, { size: 9, color: GREY, gap: 2 });
  }

  // footers (the page count is known only now)
  const total = doc.pageCount;
  doc.footerOnAll((i) => ({ y: A4.h - 26, left: input.footer, right: `${input.pageWord} ${i} / ${total}` }));
  return doc.bytes();
}
