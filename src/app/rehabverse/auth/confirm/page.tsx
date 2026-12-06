import type { Metadata } from "next";
import { ConfirmReset } from "./ConfirmReset";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** The page the password-reset e-mail links to. The token is spent only when the person presses the button (so mail scanners that open links cannot use it up). */
export default async function ConfirmPage({ searchParams }: { searchParams: Promise<{ token_hash?: string; for?: string }> }) {
  const q = await searchParams;
  return (
    <div className="rv-root">
      <div className="container-content py-10 sm:py-14">
        <ConfirmReset tokenHash={q.token_hash ?? ""} audience={q.for === "student" ? "student" : "patient"} />
      </div>
    </div>
  );
}
