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

export class DurabilityTracker {
  durability: number;
  landedHits = 0;
  takenHits = 0;

  constructor(durability = DURABILITY.max) {
    this.durability = durability;
  }

  landed(count = 1): void {
    for (let index = 0; index < count; index += 1) {
      this.landedHits += 1;
      if (this.landedHits % DURABILITY.hitsPerPoint === 0) {
        this.durability = Math.max(0, this.durability - 1);
      }
    }
  }

  taken(count = 1): void {
    for (let index = 0; index < count; index += 1) {
      this.takenHits += 1;
      if (this.takenHits % DURABILITY.hitsPerPoint === 0) {
        this.durability = Math.max(0, this.durability - 1);
      }
    }
  }

  killingBlow(): void {
    this.taken();
  }

  repair(to = DURABILITY.max): void {
    this.durability = to;
    this.landedHits = 0;
    this.takenHits = 0;
  }

  swap(): void {
    return;
  }
}
