"use client";

import dynamic from "next/dynamic";

const WomenIntake = dynamic(() => import("./WomenIntake"), {
  ssr: false,
  loading: () => <div className="mx-auto h-96 max-w-2xl animate-pulse rounded-3xl bg-white/70" aria-busy="true" aria-label="Loading" />,
});

export function WomenIntakeLoader({ assistant, ageYears }: { assistant: boolean; ageYears?: number }) {
  return <WomenIntake assistant={assistant} ageYears={ageYears} />;
}
