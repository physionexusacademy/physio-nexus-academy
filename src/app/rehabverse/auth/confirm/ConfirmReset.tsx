"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { KeyRound } from "lucide-react";
import { confirmRecoveryAction } from "@/app/rehabverse/actions";

export function ConfirmReset({ tokenHash, audience }: { tokenHash: string; audience: "patient" | "student" }) {
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(!tokenHash);
  const go = () => start(async () => {
    const r = await confirmRecoveryAction(tokenHash, audience);
    if (r.ok) window.location.assign(r.next); else setFailed(true);
  });
  return (
    <div className="rv-glass mx-auto w-full max-w-md space-y-4 p-6 text-center">
      {failed ? (
        <>
          <h1 className="font-heading text-xl font-bold text-navy-800">This reset link is no longer valid</h1>
          <p className="text-sm text-slate-600">It may have expired or been used already. Please ask for a new one. / Ye link ab kaam nahi karti, nayi link mangwayein.</p>
          <Link href={audience === "student" ? "/account?m=forgot" : "/rehabverse/forgot"} className="rv-btn rv-btn-primary">Ask for a new link</Link>
        </>
      ) : (
        <>
          <KeyRound className="mx-auto h-8 w-8 text-teal-600" aria-hidden="true" />
          <h1 className="font-heading text-2xl font-bold text-navy-800">Choose a new password</h1>
          <p className="text-sm text-slate-600">Press the button to continue and set your new password. / Aage barhne ke liye button dabayein aur naya password chunein.</p>
          <button type="button" className="rv-btn rv-btn-primary w-full" disabled={pending} onClick={go}>{pending ? "Please wait…" : "Continue / Aage barhein"}</button>
        </>
      )}
    </div>
  );
}
