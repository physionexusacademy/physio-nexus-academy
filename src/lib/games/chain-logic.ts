import { rng, shuffle } from "./common.ts";
import { CHAINS, REGIONS, type Chain, type ChainQ, type Region, type TestKind } from "./chain-data.ts";

export const CASES_PER_RUN = 10;
export const BUDGET = 6;
export const makeRun = (seed: number): ChainQ[] => {
  const r = rng(seed);
  return shuffle(CHAINS, r).slice(0, CASES_PER_RUN).map((chain) => {
    const wrong = shuffle(CHAINS.filter((c) => c.id !== chain.id && c.mech !== chain.mech), r).slice(0, 3).map((c) => c.mech);
    const mechOptions = shuffle([chain.mech, ...wrong], r);
    return { chain, mechOptions, mechAnswer: mechOptions.indexOf(chain.mech) };
  });
};
export const finding = (c: Chain, region: Region, test: TestKind) => c.abn[`${region}.${test}`] ?? null;
/** 150 for the right root joint, 100 for the right mechanism, 20 for each unused test. */
export const caseScore = (rootOk: boolean, mechOk: boolean, used: number) => (rootOk ? 150 + (mechOk ? 100 : 0) + Math.max(0, BUDGET - Math.max(2, used)) * 20 : 0);
export const MAX_CHAIN_SCORE = CASES_PER_RUN * (250 + (BUDGET - 2) * 20);
export const regionName = (id: Region) => REGIONS.find((x) => x.id === id)!.name;
