"use client";

import dynamic from "next/dynamic";

/** Game engines load only in the browser, so they never add to the Worker bundle. */
const Loading = () => <p className="gm-fine" style={{ padding: 16 }}>Loading game…</p>;
export const NerveRunnerLoader = dynamic(() => import("./NerveRunner"), { ssr: false, loading: Loading });
export const BossBattleLoader = dynamic(() => import("./BossBattle"), { ssr: false, loading: Loading });
export const NeuroClinicLoader = dynamic(() => import("./NeuroClinic"), { ssr: false, loading: Loading });

export const MuscleSnapLoader = dynamic(() => import("./MuscleSnap"), { ssr: false, loading: Loading });

export const SpecialTestMasterLoader = dynamic(() => import("./SpecialTestMaster"), { ssr: false, loading: Loading });

export const ClinicTycoonLoader = dynamic(() => import("./ClinicTycoon"), { ssr: false, loading: Loading });

export const ChainReactionLoader = dynamic(() => import("./ChainReaction"), { ssr: false, loading: Loading });
