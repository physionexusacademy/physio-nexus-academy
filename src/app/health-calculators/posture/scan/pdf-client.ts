import type { JpegImage } from "@/lib/posture/pdf-writer";

/** Browser helpers for the PDF report: pictures to JPEG bytes, and handing the finished file to the person. Nothing here sends anything anywhere. */

const fromBase64 = (b64: string) => {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

/** A picture (a data URL) as JPEG bytes no larger than maxSide on its long side, on a white ground (a JPEG has no see-through parts). */
export async function toJpeg(url: string, maxSide = 900, quality = 0.86): Promise<JpegImage | null> {
  try {
    const img = new Image();
    img.src = url;
    // decode() is missing or fails on some phones, so fall back to the load event
    await new Promise<void>((ok, no) => {
      if (img.complete && img.naturalWidth) { ok(); return; }
      img.onload = () => ok();
      img.onerror = () => no(new Error("picture"));
      if (typeof img.decode === "function") img.decode().then(ok, () => { /* wait for onload */ });
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    if (!g) return null;
    g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
    g.drawImage(img, 0, 0, w, h);
    const data = c.toDataURL("image/jpeg", quality);
    const b64 = data.split(",")[1];
    return b64 ? { bytes: fromBase64(b64), w, h } : null;
  } catch { return null; }
}

export function pdfFileName(name: string, when = new Date()) {
  const day = when.toISOString().slice(0, 10);
  const who = name.trim().replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);
  return `PNA-Posture-Scan${who ? "-" + who : ""}-${day}.pdf`;
}

export function downloadPdf(bytes: Uint8Array, filename: string) {
  const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Whether this browser can hand the file to another app (WhatsApp, e-mail ...). */
export function canSharePdf(bytes: Uint8Array, filename: string) {
  try {
    const file = new File([bytes as BlobPart], filename, { type: "application/pdf" });
    return typeof navigator !== "undefined" && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  } catch { return false; }
}

export async function sharePdf(bytes: Uint8Array, filename: string, title: string) {
  const file = new File([bytes as BlobPart], filename, { type: "application/pdf" });
  await navigator.share({ files: [file], title });
}
