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
export const SideKickLoader = dynamic(() => import("./MoveGame").then((m) => m.SideKick), { ssr: false, loading: Loading });
export const MarchParadeLoader = dynamic(() => import("./MoveGame").then((m) => m.MarchParade), { ssr: false, loading: Loading });
export const PianoPinchLoader = dynamic(() => import("./MoveGame").then((m) => m.PianoPinch), { ssr: false, loading: Loading });
export const FistFireworksLoader = dynamic(() => import("./MoveGame").then((m) => m.FistFireworks), { ssr: false, loading: Loading });

export const KegelElevatorLoader = dynamic(() => import("./PelvicGames").then((m) => m.KegelElevator), { ssr: false, loading: Loading });
export const FlickBeatLoader = dynamic(() => import("./PelvicGames").then((m) => m.FlickBeat), { ssr: false, loading: Loading });
