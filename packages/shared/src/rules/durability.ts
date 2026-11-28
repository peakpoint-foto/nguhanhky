import { DURABILITY } from "../content/index.ts";

export function durabilityAfterHits(current: number, hits: number, hitsPerPoint = DURABILITY.hitsPerPoint): number {
  return Math.max(0, current - Math.floor(hits / hitsPerPoint));
}

export function isDurabilityFunctional(durability: number): boolean {
  return durability > 0;
}

export function repairCostCoin(points: number, free = false): number {
  if (free) return 0;
  return points * DURABILITY.repairCoinPerPoint;
}
