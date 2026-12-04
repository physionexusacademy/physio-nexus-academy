"use client";

import { useEffect, useState, useTransition } from "react";
import { Bot } from "lucide-react";
import { aiConfigAction, registerAiConfigAction, type AiConfigHistory, type AiGateRow } from "@/app/admin/(dashboard)/rehabverse/research-room/actions";

export type CodeConfigView = { version: number; provider: string; modelId: string; hash: string; problems: string[] };

/**
 * The frozen AI configuration: what the code runs, which versions were registered (and why), and every refusal of the AI gate (participant code, endpoint, time: never message text).
 * Only the reason is typed here; the configuration itself always comes from the code.
 */
export function AiConfigPanel({ code }: { code: CodeConfigView }) {
  const [history, setHistory] = useState<AiConfigHistory[] | null>(null);
  const [log, setLog] = useState<AiGateRow[]>([]);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const load = () => aiConfigAction().then((r) => { if (r.ok) { setHistory(r.history); setLog(r.log); } else setHistory([]); });
  useEffect(() => { void load(); }, []);
  const latest = history?.[0];
  const registered = latest && latest.version === code.version;
  return (
    <section className="rv-glass p-5" aria-labelledby="rr-ai-h">
      <h2 id="rr-ai-h" className="flex items-center gap-2 font-heading text-lg font-bold text-navy-800"><Bot className="h-5 w-5 text-teal-600" aria-hidden="true" /> AI configuration (frozen)</h2>
      <p className="mt-1 text-[13.5px] leading-6 text-slate-600">The study AI runs only on the exact model and settings below. If the model id is missing, a placeholder or an alias, or this version is not registered, every study AI feature is switched off and the clinic carries on without it.</p>
      <dl className="mt-3 grid gap-x-4 gap-y-1 text-[13.5px] sm:grid-cols-[10rem_1fr]">
        <dt className="font-bold text-slate-700">Version in the code</dt><dd>{code.version}</dd>
        <dt className="font-bold text-slate-700">Provider</dt><dd>{code.provider}</dd>
        <dt className="font-bold text-slate-700">Exact model id</dt><dd className="break-all">{code.modelId}</dd>
        <dt className="font-bold text-slate-700">Configuration hash</dt><dd className="break-all font-mono text-[12px]">{code.hash}</dd>
        <dt className="font-bold text-slate-700">Status</dt>
        <dd className={code.problems.length ? "font-bold text-red-700" : registered ? "font-bold text-emerald-700" : "font-bold text-amber-700"}>
          {code.problems.length ? `Cannot run: ${code.problems.join(", ")}` : registered ? "Valid and registered: the AI can run" : "Valid but not registered yet: the AI stays off"}
        </dd>
      </dl>
      {!code.problems.length && !registered ? (
        <form className="mt-3 space-y-2" onSubmit={(event) => {
          event.preventDefault(); setError(null);
          start(async () => { const r = await registerAiConfigAction(reason); if (!r.ok) return setError(r.error); setReason(""); await load(); });
        }}>
          <label className="block text-[13px] font-bold text-slate-700" htmlFor="ai-reason">Reason for registering version {code.version} (at least 10 characters; kept permanently)</label>
          <input id="ai-reason" value={reason} onChange={(event) => setReason(event.target.value)} className="rv-input w-full" minLength={10} maxLength={500} required />
          <button type="submit" className="rv-btn rv-btn-primary" disabled={pending}>Register version {code.version}</button>
        </form>
      ) : null}
      {error ? <p className="rv-error mt-2" role="alert">{error}</p> : null}
      <h3 className="mt-4 text-[13.5px] font-bold text-slate-800">Registered versions</h3>
      <ul className="mt-1 space-y-1 text-[13px]">
        {history === null ? <li className="text-slate-500">Loading…</li> : null}
        {history?.length === 0 ? <li className="text-slate-500">None yet. A study cannot start recruiting until one is registered.</li> : null}
        {history?.map((h) => <li key={h.version}><b>v{h.version}</b> · {h.model_id} · {new Date(h.created_at).toLocaleString()} · {h.reason}</li>)}
      </ul>
      <h3 className="mt-4 text-[13.5px] font-bold text-slate-800">Refused or failed AI calls (latest 100, no message text)</h3>
      <div className="mt-1 max-h-60 overflow-auto rounded-lg border border-slate-200">
        <table className="w-full text-left text-[12.5px]">
          <thead className="bg-slate-50 text-slate-600"><tr><th className="p-1.5">Time</th><th className="p-1.5">Participant</th><th className="p-1.5">Feature</th><th className="p-1.5">Endpoint</th><th className="p-1.5">Kind</th><th className="p-1.5">Reason</th></tr></thead>
          <tbody>
            {log.length === 0 ? <tr><td colSpan={6} className="p-2 text-slate-500">Nothing refused yet.</td></tr> : log.map((l) => (
              <tr key={l.id} className="border-t border-slate-100"><td className="p-1.5">{new Date(l.created_at).toLocaleString()}</td><td className="p-1.5">{l.participant_code ?? "-"}</td><td className="p-1.5">{l.feature}</td><td className="p-1.5">{l.endpoint}</td><td className="p-1.5">{l.kind}</td><td className="p-1.5">{l.reason}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
