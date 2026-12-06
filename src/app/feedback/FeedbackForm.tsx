"use client";

import { useState } from "react";
import { Ur } from "@/components/Ur";
import { submitFeedback } from "./actions";

const ROLES = ["Physiotherapy student", "Physiotherapist", "Patient", "Workshop participant", "Other"];

export function FeedbackForm() {
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const r = await submitFeedback({
        name: String(f.get("name") ?? ""),
        role: String(f.get("role") ?? ""),
        message: String(f.get("message") ?? ""),
        allowShow: f.get("allow") === "on",
        website: String(f.get("website") ?? ""),
      });
      if (r.ok) setDone(true);
      else setError(r.error);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <p role="status" className="rounded-2xl border border-teal-200 bg-teal-50 p-5 text-teal-900">
        <strong><Ur en="Thank you!" ur="Shukriya!" /></strong>{" "}
        <Ur en="Your words reached the clinic. We read every one, and we show it on the website only after we have checked it." ur="Aap ki baat clinic tak pohanch gayi. Hum har feedback parhte hain aur check karne ke baad hi website par dikhate hain." />
      </p>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="hidden" aria-hidden="true"><label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <div>
        <label htmlFor="fb-name" className="label"><Ur en="Your name" ur="Aap ka naam" /></label>
        <input id="fb-name" name="name" required maxLength={80} className="input" autoComplete="name" />
      </div>
      <div>
        <label htmlFor="fb-role" className="label"><Ur en="You are a…" ur="Aap hain…" /></label>
        <select id="fb-role" name="role" className="input" defaultValue="Physiotherapy student">
          {ROLES.map((r) => <option key={r}>{r}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="fb-msg" className="label"><Ur en="What was it like? What helped, and what could be better?" ur="Tajurba kaisa raha? Kya madadgar tha, aur kya behtar ho sakta hai?" /></label>
        <textarea id="fb-msg" name="message" required rows={5} minLength={20} maxLength={1200} className="input" />
      </div>
      <label className="flex items-start gap-2 text-sm text-slate-700">
        <input type="checkbox" name="allow" className="mt-1" />
        <span><Ur en="You may show my name, role and these words on the PNA website." ur="Aap mera naam, role aur ye alfaz PNA website par dikha sakte hain." /></span>
      </label>
      {error ? <p role="alert" className="text-sm font-semibold text-red-700">{error}</p> : null}
      <button type="submit" disabled={busy} className="nx-btn nx-btn-primary">{busy ? "…" : <Ur en="Send my feedback" ur="Feedback bhejein" />}</button>
      <p className="text-xs text-slate-500"><Ur en="Honest feedback is welcome, including what did not work. Please do not write medical details about yourself or anyone else." ur="Sachi feedback ka khair-maqdam hai, jis mein ye bhi shamil hai ke kya kaam nahi aaya. Barah-e-karam apni ya kisi aur ki medical tafseelat na likhein." /></p>
    </form>
  );
}
