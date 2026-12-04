"use client";

import { useEffect, useState, useTransition } from "react";
import { KeyRound } from "lucide-react";
import { keyholdersAction, setKeyholderAction, therapistSusAction, type KeyholderRow } from "@/app/admin/(dashboard)/rehabverse/research-room/actions";
import { SUS_ITEMS } from "@/lib/rehabverse/study-text";

/** Study roles: who holds the group key (a person outside the clinic), and the therapist's own usability scale, answered once at the end of the study. */
export function RolesPanel() {
  const [rows, setRows] = useState<KeyholderRow[]>([]);
  const [email, setEmail] = useState("");
  const [sus, setSus] = useState<(number | null)[]>(Array.from({ length: 10 }, () => null));
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const load = () => keyholdersAction().then((r) => { if (r.ok) setRows(r.rows); });
  useEffect(() => { void load(); }, []);
  const set = (e: string, active: boolean) => start(async () => { const r = await setKeyholderAction(e, active); setMsg(r.ok ? (active ? "Key holder added." : "Key holder removed.") : r.error); if (r.ok) { setEmail(""); await load(); } });
  return (
    <section className="rv-glass p-5" aria-labelledby="roles-h">
      <h2 id="roles-h" className="flex items-center gap-2 font-heading text-lg font-bold text-navy-800"><KeyRound className="h-5 w-5 text-teal-600" aria-hidden="true" /> Study roles</h2>
      <p className="mt-1 text-[13.5px] text-slate-600">The key holder is a person outside the clinic (not clinic staff, not a patient, not the assessor). Only they can download the coded files. They sign in at <code>/rehabverse/keyholder</code>.</p>
      <ul className="mt-2 space-y-1 text-[14px]">
        {rows.length === 0 ? <li className="text-slate-500">No key holder named yet.</li> : rows.map((k) => (
          <li key={k.user_id} className="flex flex-wrap items-center gap-2"><span>{k.email}</span><span className="text-[12px] text-slate-500">{k.active ? "active" : "removed"}</span>{k.active ? <button type="button" className="rv-btn rv-btn-ghost !min-h-[32px] !text-[12px]" disabled={pending} onClick={() => set(k.email, false)}>Remove</button> : null}</li>
        ))}
      </ul>
      <div className="mt-2 flex flex-wrap gap-2">
        <input className="rv-input max-w-xs" type="email" placeholder="e-mail of an existing account" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Key holder e-mail" />
        <button type="button" className="rv-btn rv-btn-primary" disabled={pending || !email.includes("@")} onClick={() => set(email, true)}>Name key holder</button>
      </div>
      <details className="mt-4">
        <summary className="cursor-pointer text-[14px] font-bold text-navy-800">My usability scale (once, at the end of the study)</summary>
        <ol className="mt-2 space-y-2">
          {SUS_ITEMS.map((t, i) => (
            <li key={i} className="text-[13.5px]"><span className="block text-slate-700">{i + 1}. {t}</span>
              <span className="mt-1 flex gap-1" role="radiogroup" aria-label={`Statement ${i + 1}`}>{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={sus[i] === n} className={"rv-pill !min-h-[36px] !min-w-[36px] " + (sus[i] === n ? "rv-pill-on" : "")} onClick={() => setSus((a) => a.map((v, k) => (k === i ? n : v)))}>{n}</button>)}</span></li>
          ))}
        </ol>
        <button type="button" className="rv-btn rv-btn-primary mt-2" disabled={pending || sus.some((v) => v === null)} onClick={() => start(async () => { const r = await therapistSusAction(sus as number[], "en"); setMsg(r.ok ? (r.saved ? "Saved." : "You have already answered.") : r.error); })}>Send</button>
      </details>
      {msg ? <p className="mt-2 text-[13px] text-slate-700" role="status">{msg}</p> : null}
    </section>
  );
}
