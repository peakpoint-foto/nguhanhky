import { DROP } from "../content/index.ts";

export interface DropRng {
  nextFloat(): number;
}

export interface DropState {
  characterId: string;
  itemSlot: string;
  misses: number;
  attempts: number;
  guaranteedNext: boolean;
}

export interface DropRoll {
  hit: boolean;
  guaranteed: boolean;
  itemSlot: string;
  attempt: number;
  misses: number;
  guaranteedNext: boolean;
}

export class DropSystem {
  readonly rng: DropRng;
  readonly pity = new Map<string, DropState>();

  constructor(rng: DropRng) {
    this.rng = rng;
  }

  get(characterId: string, itemSlot: string): DropState | undefined {
    return this.pity.get(`${characterId}:${itemSlot}`);
  }

  record(characterId: string, itemSlot: string, hit: boolean): DropState {
    const state = this.ensure(characterId, itemSlot);
    if (hit) {
      state.misses = 0;
      state.guaranteedNext = false;
      state.attempts = 0;
    } else {
      state.misses = Math.min(DROP.guaranteeAfterMisses, state.misses + 1);
      state.guaranteedNext = state.misses >= DROP.guaranteeAfterMisses;
    }
    this.pity.set(`${characterId}:${itemSlot}`, state);
    return state;
  }

  roll(characterId: string, itemSlot: string): DropRoll {
    const state = this.ensure(characterId, itemSlot);
    if (state.attempts >= DROP.maxAttemptsPerItem) throw new Error("ITEM_ATTEMPTS_EXHAUSTED");
    state.attempts += 1;
    const attempt = state.attempts;
    const guaranteed = state.guaranteedNext;
    const hit = guaranteed || this.rng.nextFloat() < DROP.pDropPerAttempt;
    if (hit) {
      state.misses = 0;
      state.guaranteedNext = false;
      state.attempts = 0;
    } else {
      state.misses = Math.min(DROP.guaranteeAfterMisses, state.misses + 1);
      state.guaranteedNext = state.misses >= DROP.guaranteeAfterMisses;
    }
    this.pity.set(`${characterId}:${itemSlot}`, state);
    return {
      hit,
      guaranteed,
      itemSlot,
      attempt,
      misses: state.misses,
      guaranteedNext: state.guaranteedNext,
    };
  }

  snapshot(): Record<string, DropState> {
    return Object.fromEntries([...this.pity.entries()].map(([key, value]) => [key, { ...value }]));
  }

  restore(snapshot: Record<string, DropState>): void {
    this.pity.clear();
    for (const [key, value] of Object.entries(snapshot)) this.pity.set(key, { ...value });
  }

  private ensure(characterId: string, itemSlot: string): DropState {
    const key = `${characterId}:${itemSlot}`;
    const existing = this.pity.get(key);
    if (existing) return existing;
    const state: DropState = { characterId, itemSlot, misses: 0, attempts: 0, guaranteedNext: false };
    this.pity.set(key, state);
    return state;
  }
}
