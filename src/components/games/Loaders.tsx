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

export const DermatomeDashLoader = dynamic(() => import("./GateRunner").then((m) => m.DermatomeDash), { ssr: false, loading: Loading });
export const FractureLaneLoader = dynamic(() => import("./GateRunner").then((m) => m.FractureLane), { ssr: false, loading: Loading });
export const RedFlagRushLoader = dynamic(() => import("./GateRunner").then((m) => m.RedFlagRush), { ssr: false, loading: Loading });
export const StarCatcherLoader = dynamic(() => import("./MoveGame").then((m) => m.StarCatcher), { ssr: false, loading: Loading });
export const BalloonNeckLoader = dynamic(() => import("./MoveGame").then((m) => m.BalloonNeck), { ssr: false, loading: Loading });
export const SurfLeanLoader = dynamic(() => import("./MoveGame").then((m) => m.SurfLean), { ssr: false, loading: Loading });
export const BeamDuckerLoader = dynamic(() => import("./MoveGame").then((m) => m.BeamDucker), { ssr: false, loading: Loading });
export const TightropeLoader = dynamic(() => import("./MoveGame").then((m) => m.Tightrope), { ssr: false, loading: Loading });
