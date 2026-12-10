"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { ArrowRight, Home, LogIn } from "lucide-react";
import { hasStudentSession, SESSION_EVENT } from "@/lib/student/outbox";
import { useLang } from "@/lib/lang";

/**
 * Soft gate (PNA Teacher at /learn is open to everyone): these sections need a free My PNA account. The page itself is still sent to the browser and to search engines
 * (so it stays findable); a signed-out visitor sees a sign-in card over it. Not gated on purpose: Home, Appointment, Home Visit,
 * the account pages, certificate verification, contact, legal pages and the RehabVerse patient side (patients sign in there separately).
 */
const GATED = [
  "/academia", "/virtual-patient", "/skills", "/anatomy-explorer", "/manual-therapy", "/conditions",
  "/daily-challenge", "/courses", "/clinical-visual-atlas", "/msk-special-tests", "/leagues", "/health-calculators/posture/scan",
];
export const isGatedPath = (path: string) => GATED.some((p) => path === p || path.startsWith(`${p}/`));

export function LoginGate() {
  const path = usePathname() ?? "";
  const [lang] = useLang();
  const ur = lang === "ur";
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    const read = () => setSignedIn(hasStudentSession());
    read();
    window.addEventListener(SESSION_EVENT, read);
    return () => window.removeEventListener(SESSION_EVENT, read);
  }, []);
  const locked = signedIn === false && isGatedPath(path);
  useEffect(() => {
    if (!locked) return;
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    return () => { html.style.overflow = before; };
  }, [locked]);
  if (!locked || typeof document === "undefined") return null;
  const next = encodeURIComponent(path);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="login-gate-title" data-login-gate="v1"
      style={{ position: "fixed", inset: 0, zIndex: 90, background: "rgba(3,10,23,.82)", backdropFilter: "blur(6px)", display: "grid", placeItems: "center", padding: 16, overflowY: "auto" }}>
      <div style={{ maxWidth: 460, width: "100%", borderRadius: 20, background: "#0b1b33", color: "#e8f1f8", border: "1px solid rgba(94,234,212,.35)", padding: 24, textAlign: "center", boxShadow: "0 20px 60px rgba(0,0,0,.5)" }}>
        <p style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".14em", textTransform: "uppercase", color: "#5eead4" }}>{ur ? "Free My PNA account" : "Free My PNA account"}</p>
        <h2 id="login-gate-title" style={{ fontSize: 24, fontWeight: 800, margin: "8px 0", lineHeight: 1.25 }}>{ur ? "Aage barhne ke liye login karein" : "Sign in to continue"}</h2>
        <p style={{ fontSize: 15, lineHeight: 1.55, color: "#b8cde0" }}>
          {ur
            ? "Yeh hissa sirf My PNA account walon ke liye hai. Account free hai, aap ki progress aur certificates mehfooz rakhta hai."
            : "This part of PNA is for members. The account is free and keeps your progress and certificates safe."}
        </p>
        <p style={{ display: "grid", gap: 10, marginTop: 18 }}>
          <Link href={`/account?m=login&next=${next}`} className="nx-btn nx-btn-primary" style={{ justifyContent: "center", minHeight: 48 }}><LogIn className="h-4 w-4" aria-hidden="true" /> {ur ? "Sign in" : "Sign in"}</Link>
          <Link href={`/account?m=register&next=${next}`} className="nx-btn nx-btn-ghost" style={{ justifyContent: "center", minHeight: 48 }}>{ur ? "Free account banayein" : "Create a free account"} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          <Link href="/" style={{ color: "#8fb3d1", fontSize: 14, display: "inline-flex", gap: 6, justifyContent: "center", alignItems: "center", minHeight: 44 }}><Home className="h-4 w-4" aria-hidden="true" /> {ur ? "Home par wapas" : "Back to home"}</Link>
        </p>
      </div>
    </div>,
    document.body,
  );
}
