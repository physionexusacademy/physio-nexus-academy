/**
 * A small PDF writer for the posture report: A4 pages, the standard Helvetica fonts (every viewer has them, nothing to embed), text, lines, boxes and JPEG pictures.
 * No library and no browser code, so it adds nothing to the Cloudflare Worker (it is loaded in the browser only when someone downloads the report) and it is tested
 * in node (scripts/validate-posture-scan.ts). Coordinates are in points (1/72 inch) from the TOP-LEFT of the page, as on screen.
 *
 * Text is written in WinAnsi (the standard Latin set): English and Roman Urdu are plain Latin letters, and the few signs the report uses (degrees, plus-or-minus,
 * dashes, quotes, bullets) are mapped. Anything else becomes "?" rather than breaking the file.
 */
export type Rgb = [number, number, number];
export type JpegImage = { bytes: Uint8Array; w: number; h: number };

export const A4 = { w: 595.28, h: 841.89 };

// Helvetica and Helvetica-Bold advance widths (1/1000 em) for the characters 32..126 (Adobe's font metrics)
const HELV = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const HELV_B = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

/** Unicode characters outside ASCII that the report uses, with their WinAnsi byte and advance width (regular, bold). */
const EXTRA: Record<string, [number, number, number]> = {
  "°": [0xb0, 400, 400], "±": [0xb1, 584, 584], "·": [0xb7, 278, 278], "—": [0x97, 1000, 1000], "–": [0x96, 556, 556], "’": [0x92, 222, 278], "‘": [0x91, 222, 278],
  "“": [0x93, 333, 500], "”": [0x94, 333, 500], "•": [0x95, 350, 350], "…": [0x85, 1000, 1000], "é": [0xe9, 556, 556], "É": [0xc9, 667, 667], "×": [0xd7, 584, 584],
};

function glyph(ch: string): [number, number, number] {
  const code = ch.charCodeAt(0);
  if (code >= 32 && code <= 126) return [code, HELV[code - 32], HELV_B[code - 32]];
  return EXTRA[ch] ?? [0x3f, HELV[63 - 32], HELV_B[63 - 32]]; // "?"
}

export const textWidth = (s: string, size: number, bold = false) => {
  let w = 0;
  for (const ch of s) { const g = glyph(ch); w += bold ? g[2] : g[1]; }
  return (w * size) / 1000;
};

/** Breaks text into lines no wider than maxW (words are never split unless one alone is wider than the line). */
export function wrap(s: string, maxW: number, size: number, bold = false): string[] {
  const out: string[] = [];
  for (const para of s.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? line + " " + word : word;
      if (textWidth(next, size, bold) <= maxW || !line) {
        if (textWidth(next, size, bold) > maxW && !line) {
          // one very long word: cut it
          let part = "";
          for (const ch of word) { if (textWidth(part + ch, size, bold) > maxW) { out.push(part); part = ch; } else part += ch; }
          line = part;
        } else line = next;
      } else { out.push(line); line = word; }
    }
    out.push(line);
  }
  return out;
}

const enc = (s: string) => {
  let out = "";
  for (const ch of s) {
    const [byte] = glyph(ch);
    const c = String.fromCharCode(byte);
    out += c === "\\" || c === "(" || c === ")" ? "\\" + c : c;
  }
  return out;
};
const num = (n: number) => (Math.round(n * 100) / 100).toString();
const rgb = (c: Rgb) => `${num(c[0])} ${num(c[1])} ${num(c[2])}`;

const latin1 = (s: string) => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 0xff; return b; };

type Placed = { name: string; img: JpegImage };

export class PdfDoc {
  readonly w = A4.w;
  readonly h = A4.h;
  private pages: string[][] = [];
  private images: Placed[] = [];
  private info: { title: string; author: string; subject: string };

  constructor(info: { title: string; author: string; subject?: string }) {
    this.info = { title: info.title, author: info.author, subject: info.subject ?? "" };
  }

  get pageCount() { return this.pages.length; }
  addPage() { this.pages.push([]); return this.pages.length; }
  private target = -1;
  private cur() { if (!this.pages.length) this.addPage(); return this.target >= 0 ? this.pages[this.target] : this.pages[this.pages.length - 1]; }
  private y(top: number) { return this.h - top; }

  /** The baseline of the text is at `y` (from the top). align: left (default), right or center, around x. */
  text(s: string, x: number, y: number, o: { size?: number; bold?: boolean; color?: Rgb; align?: "left" | "right" | "center" } = {}) {
    const size = o.size ?? 10, bold = !!o.bold;
    const w = textWidth(s, size, bold);
    const px = o.align === "right" ? x - w : o.align === "center" ? x - w / 2 : x;
    this.cur().push(`BT /${bold ? "F2" : "F1"} ${num(size)} Tf ${rgb(o.color ?? [0.1, 0.13, 0.2])} rg ${num(px)} ${num(this.y(y))} Td (${enc(s)}) Tj ET`);
  }

  rect(x: number, y: number, w: number, h: number, o: { fill?: Rgb; stroke?: Rgb; width?: number; radius?: number } = {}) {
    const r = Math.min(o.radius ?? 0, w / 2, h / 2);
    const top = this.y(y), bottom = this.y(y + h);
    let path: string;
    if (r > 0) {
      const k = r * 0.5523;
      const x2 = x + w;
      path = `${num(x + r)} ${num(bottom)} m ${num(x2 - r)} ${num(bottom)} l ${num(x2 - r + k)} ${num(bottom)} ${num(x2)} ${num(bottom + r - k)} ${num(x2)} ${num(bottom + r)} c ` +
        `${num(x2)} ${num(top - r)} l ${num(x2)} ${num(top - r + k)} ${num(x2 - r + k)} ${num(top)} ${num(x2 - r)} ${num(top)} c ${num(x + r)} ${num(top)} l ` +
        `${num(x + r - k)} ${num(top)} ${num(x)} ${num(top - r + k)} ${num(x)} ${num(top - r)} c ${num(x)} ${num(bottom + r)} l ` +
        `${num(x)} ${num(bottom + r - k)} ${num(x + r - k)} ${num(bottom)} ${num(x + r)} ${num(bottom)} c h`;
    } else path = `${num(x)} ${num(bottom)} ${num(w)} ${num(h)} re`;
    const ops: string[] = [];
    if (o.fill) ops.push(`${rgb(o.fill)} rg`);
    if (o.stroke) ops.push(`${rgb(o.stroke)} RG ${num(o.width ?? 0.8)} w`);
    ops.push(path, o.fill && o.stroke ? "B" : o.fill ? "f" : "S");
    this.cur().push(ops.join(" "));
  }

  line(x1: number, y1: number, x2: number, y2: number, o: { color?: Rgb; width?: number } = {}) {
    this.cur().push(`${rgb(o.color ?? [0.8, 0.84, 0.9])} RG ${num(o.width ?? 0.6)} w ${num(x1)} ${num(this.y(y1))} m ${num(x2)} ${num(this.y(y2))} l S`);
  }

  /** A JPEG picture fitted into the box (x, y, w, h), keeping its shape and centred. Returns the size it was drawn at. */
  image(img: JpegImage, x: number, y: number, w: number, h: number) {
    let placed = this.images.find((p) => p.img === img);
    if (!placed) { placed = { name: `Im${this.images.length + 1}`, img }; this.images.push(placed); }
    const scale = Math.min(w / img.w, h / img.h);
    const dw = img.w * scale, dh = img.h * scale;
    const dx = x + (w - dw) / 2, dy = y + (h - dh) / 2;
    this.cur().push(`q ${num(dw)} 0 0 ${num(dh)} ${num(dx)} ${num(this.y(dy + dh))} cm /${placed.name} Do Q`);
    return { w: dw, h: dh };
  }

  /** A footer line on every page, written once the page count is known: left text, right text, with a rule above. */
  footerOnAll(make: (page: number) => { y: number; left: string; right: string }) {
    for (let i = 0; i < this.pages.length; i++) {
      this.target = i;
      const f = make(i + 1);
      this.line(40, f.y - 14, this.w - 40, f.y - 14, { color: [0.82, 0.87, 0.92] });
      this.text(f.left, 40, f.y, { size: 8, color: [0.4, 0.45, 0.53] });
      this.text(f.right, this.w - 40, f.y, { size: 8, bold: true, color: [0.4, 0.45, 0.53], align: "right" });
    }
    this.target = -1;
  }

  /** The finished file. */
  bytes(): Uint8Array {
    const chunks: Uint8Array[] = [];
    const offsets: number[] = [];
    let length = 0;
    const push = (b: Uint8Array) => { chunks.push(b); length += b.length; };
    const str = (s: string) => push(latin1(s));
    const object = (id: number, body: () => void) => { offsets[id] = length; str(`${id} 0 obj\n`); body(); str("\nendobj\n"); };

    str("%PDF-1.4\n"); push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
    // object ids: 1 catalog, 2 pages, 3 info, 4 font regular, 5 font bold, then one per image, then page + content per page
    const imageBase = 6;
    const pageBase = imageBase + this.images.length;
    const total = pageBase + this.pages.length * 2;
    object(1, () => str("<< /Type /Catalog /Pages 2 0 R >>"));
    const xobjects = this.images.map((p, i) => `/${p.name} ${imageBase + i} 0 R`).join(" ");
    const kids = this.pages.map((_, i) => `${pageBase + i * 2} 0 R`).join(" ");
    object(2, () => str(`<< /Type /Pages /Count ${this.pages.length} /Kids [${kids}] /MediaBox [0 0 ${num(this.w)} ${num(this.h)}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> /XObject << ${xobjects} >> >> >>`));
    object(3, () => str(`<< /Title (${enc(this.info.title)}) /Author (${enc(this.info.author)}) /Subject (${enc(this.info.subject)}) /Creator (Physio Nexus Academy) /Producer (Physio Nexus Academy) >>`));
    object(4, () => str("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"));
    object(5, () => str("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"));
    this.images.forEach((p, i) => object(imageBase + i, () => {
      str(`<< /Type /XObject /Subtype /Image /Width ${p.img.w} /Height ${p.img.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.img.bytes.length} >>\nstream\n`);
      push(p.img.bytes);
      str("\nendstream");
    }));
    this.pages.forEach((ops, i) => {
      const content = latin1(ops.join("\n"));
      object(pageBase + i * 2, () => str(`<< /Type /Page /Parent 2 0 R /Contents ${pageBase + i * 2 + 1} 0 R >>`));
      object(pageBase + i * 2 + 1, () => { str(`<< /Length ${content.length} >>\nstream\n`); push(content); str("\nendstream"); });
    });
    const xref = length;
    str(`xref\n0 ${total}\n0000000000 65535 f \n`);
    for (let id = 1; id < total; id++) str(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
    str(`trailer\n<< /Size ${total} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    const out = new Uint8Array(length);
    let at = 0;
    for (const c of chunks) { out.set(c, at); at += c.length; }
    return out;
  }
}
