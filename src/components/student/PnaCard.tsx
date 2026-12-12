"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Share2 } from "lucide-react";
import { CARD_H, CARD_W, cardShareText, drawCard, type NameMode } from "@/lib/student/card";
import type { StudentSummary } from "@/lib/student/insights";

const MODES: { id: NameMode; label: string }[] = [
  { id: "full", label: "Full name" },
  { id: "first", label: "First name" },
  { id: "hidden", label: "Private" },
];

/** My PNA Card: a shareable picture of the student's level, XP and streak, drawn in the browser from their own record. Nothing is uploaded. */
export function PnaCard({ summary }: { summary: StudentSummary }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<NameMode>("first");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (ref.current) void drawCard(ref.current, summary, mode);
  }, [summary, mode]);

  const blob = () => new Promise<Blob | null>((resolve) => ref.current?.toBlob((b) => resolve(b), "image/png") ?? resolve(null));

  async function download() {
    const b = await blob();
    if (!b) return;
    const url = URL.createObjectURL(b);
    const a = document.createElement("a");
    a.href = url;
    a.download = "my-pna-card.png";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    setNote("Saved. Share it anywhere you like.");
  }

  async function share() {
    const b = await blob();
    if (!b) return;
    const file = new File([b], "my-pna-card.png", { type: "image/png" });
    const text = cardShareText(summary, mode);
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text, title: "My PNA Card" });
        return;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    setNote("Your browser cannot share the picture directly, so the text opened in WhatsApp. Use Save picture to attach the card.");
  }

  return (
    <section className="mp-card-share" aria-labelledby="mp-card-h" style={{ margin: "20px 0" }}>
      <h2 id="mp-card-h" style={{ margin: "0 0 4px" }}>My PNA Card</h2>
      <p className="mp-muted" style={{ margin: "0 0 12px", opacity: 0.75 }}>Your level, XP and streak on one card. Choose how your name appears, then save or share it.</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }} role="group" aria-label="Name on the card">
        {MODES.map((m) => (
          <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => setMode(m.id)} style={{ minHeight: 44, padding: "0 16px", borderRadius: 999, border: "1px solid rgba(255,255,255,.25)", background: mode === m.id ? "#14b8a6" : "transparent", color: mode === m.id ? "#04141f" : "inherit", fontWeight: 700, cursor: "pointer" }}>{m.label}</button>
        ))}
      </div>
      <canvas ref={ref} width={CARD_W} height={CARD_H} role="img" aria-label="Your PNA student card" style={{ width: "100%", maxWidth: 380, height: "auto", aspectRatio: `${CARD_W} / ${CARD_H}`, borderRadius: 20, boxShadow: "0 18px 50px rgba(0,0,0,.45)", display: "block" }} />
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
        <button type="button" onClick={share} style={{ display: "inline-flex", alignItems: "center", gap: 8, minHeight: 46, padding: "0 20px", borderRadius: 12, border: 0, background: "#14b8a6", color: "#04141f", fontWeight: 800, cursor: "pointer" }}><Share2 className="h-4 w-4" aria-hidden="true" /> Share</button>
        <button type="button" onClick={download} style={{ display: "inline-flex", alignItems: "center", gap: 8, minHeight: 46, padding: "0 20px", borderRadius: 12, border: "1px solid rgba(255,255,255,.3)", background: "transparent", color: "inherit", fontWeight: 800, cursor: "pointer" }}><Download className="h-4 w-4" aria-hidden="true" /> Save picture</button>
      </div>
      {note && <p role="status" style={{ marginTop: 10, fontSize: ".88rem", opacity: 0.8 }}>{note}</p>}
    </section>
  );
}
