import { Pcg32 } from "./pcg32.ts";

export interface RngStreams {
  loot: Pcg32;
  combat: Pcg32;
  ai: Pcg32;
}

export function createStreams(seed: string): RngStreams {
  return {
    loot: new Pcg32(seed, 1n),
    combat: new Pcg32(seed, 2n),
    ai: new Pcg32(seed, 3n),
  };
}
