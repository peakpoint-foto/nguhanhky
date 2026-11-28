import { CONFIG_VERSION, DURABILITY, FIRST_WIN } from "../../shared/src/content/index.ts";

export type Currency = "coin_locked" | "coin_open" | "tp_locked" | "tp_open";
export type ItemLocation = "bag" | "equip" | "pending";
export type RunMode = "control" | "reward";
export type RunState = "RUNNING" | "WON" | "LOST" | "ABANDONED";
export type ClaimStatus = "pending" | "claimed";

export interface CharacterState {
  id: string;
  revision: number;
  sessionOwner: string | null;
  leaseGeneration: number;
  leaseUntilTick: number;
  balances: Record<Currency, number>;
  rerollCount: number;
  firstArenaWin: boolean;
}

export interface ItemState {
  id: string;
  ownerId: string;
  location: ItemLocation;
  slot: number;
  templateId: string;
  locked: boolean;
  durability: number;
}

export interface RewardClaimState {
  id: string;
  characterId: string;
  sourceKey: string;
  status: ClaimStatus;
  coins: number;
  itemIds: string[];
  result: unknown;
}

export interface ArenaRunState {
  id: string;
  characterId: string;
  mode: RunMode;
  state: RunState;
}

export interface PityState {
  characterId: string;
  itemSlot: string;
  misses: number;
  guaranteedNext: boolean;
}

export interface OperationState {
  characterId: string;
  requestId: string;
  contentHash: string;
  result: unknown;
  revision: number;
}

export interface RpcResult<T> {
  ok: boolean;
  result?: T;
  error?: string;
  replayed?: boolean;
}

export interface RpcInput<T> {
  characterId: string;
  sessionId: string;
  generation: number;
  requestId: string;
  contentHash: string;
  expectedRevision: number;
  configVersion: string;
  apply: (character: CharacterState) => T;
}

export interface ClaimResult {
  claimId: string;
  coins: number;
  placed: number;
  pending: number;
}

const BAG_SIZE = 24;
const LEASE_TICKS = 600;

export class Ledger {
  readonly characters = new Map<string, CharacterState>();
  readonly items = new Map<string, ItemState>();
  readonly claims = new Map<string, RewardClaimState>();
  readonly runs = new Map<string, ArenaRunState>();
  readonly pity = new Map<string, PityState>();
  readonly operations = new Map<string, OperationState>();
  private sequence = 0;

  createCharacter(id: string, balances: Partial<Record<Currency, number>> = {}): CharacterState {
    const character: CharacterState = {
      id,
      revision: 0,
      sessionOwner: null,
      leaseGeneration: 0,
      leaseUntilTick: 0,
      balances: {
        coin_locked: balances.coin_locked ?? 0,
        coin_open: balances.coin_open ?? 0,
        tp_locked: balances.tp_locked ?? 0,
        tp_open: balances.tp_open ?? 0,
      },
      rerollCount: 0,
      firstArenaWin: false,
    };
    this.characters.set(id, character);
    return character;
  }

  addItem(input: Omit<ItemState, "id" | "locked" | "durability"> & Partial<Pick<ItemState, "id" | "locked" | "durability">>): ItemState {
    const item: ItemState = {
      id: input.id ?? this.nextId("item"),
      ownerId: input.ownerId,
      location: input.location,
      slot: input.slot,
      templateId: input.templateId,
      locked: input.locked ?? false,
      durability: input.durability ?? DURABILITY.max,
    };
    this.items.set(item.id, item);
    return item;
  }

  login(characterId: string, sessionId: string, tick: number): { generation: number; owner: string } {
    const character = this.requireCharacter(characterId);
    if (character.sessionOwner !== sessionId) {
      character.leaseGeneration += 1;
    }
    character.sessionOwner = sessionId;
    character.leaseUntilTick = tick + LEASE_TICKS;
    return { generation: character.leaseGeneration, owner: sessionId };
  }

  applyRpc<T>(input: RpcInput<T>): RpcResult<T> {
    const operationKey = `${input.characterId}:${input.requestId}`;
    const existing = this.operations.get(operationKey);
    if (existing) {
      if (existing.contentHash !== input.contentHash) {
        return { ok: false, error: "REQUEST_CONFLICT" };
      }
      return { ok: true, result: existing.result as T, replayed: true };
    }

    const character = this.characters.get(input.characterId);
    if (!character) return { ok: false, error: "CHARACTER_NOT_FOUND" };
    if (character.sessionOwner !== input.sessionId || character.leaseGeneration !== input.generation) {
      return { ok: false, error: "SESSION_INVALID" };
    }
    if (input.configVersion !== CONFIG_VERSION) return { ok: false, error: "CONFIG_MISMATCH" };
    if (character.revision !== input.expectedRevision) return { ok: false, error: "REVISION_MISMATCH" };

    const result = input.apply(character);
    character.revision += 1;
    this.operations.set(operationKey, {
      characterId: input.characterId,
      requestId: input.requestId,
      contentHash: input.contentHash,
      result,
      revision: character.revision,
    });
    return { ok: true, result };
  }

  startArena(characterId: string, mode: RunMode): ArenaRunState {
    const character = this.requireCharacter(characterId);
    const running = [...this.runs.values()].find(
      (run) => run.characterId === characterId && run.state === "RUNNING",
    );
    if (running) throw new Error("RUN_ALREADY_RUNNING");
    const run: ArenaRunState = {
      id: this.nextId("run"),
      characterId,
      mode,
      state: "RUNNING",
    };
    this.runs.set(run.id, run);
    character.revision += 1;
    return run;
  }

  finishArena(runId: string, outcome: Exclude<RunState, "RUNNING">): ArenaRunState {
    const run = this.runs.get(runId);
    if (!run) throw new Error("RUN_NOT_FOUND");
    if (run.state !== "RUNNING") throw new Error("RUN_NOT_RUNNING");
    run.state = outcome;
    const character = this.requireCharacter(run.characterId);
    character.revision += 1;
    if (run.mode === "reward" && outcome === "WON") {
      this.createRewardClaim(run);
    }
    return run;
  }

  claimReward(input: {
    characterId: string;
    sessionId: string;
    generation: number;
    sourceKey: string;
    requestId: string;
    expectedRevision: number;
  }): RpcResult<ClaimResult> {
    const claim = this.findClaim(input.characterId, input.sourceKey);
    if (!claim) return { ok: false, error: "CLAIM_NOT_FOUND" };
    return this.applyRpc({
      characterId: input.characterId,
      sessionId: input.sessionId,
      generation: input.generation,
      requestId: input.requestId,
      contentHash: `claim:${input.sourceKey}`,
      expectedRevision: input.expectedRevision,
      configVersion: CONFIG_VERSION,
      apply: (character) => this.applyClaim(character, claim),
    });
  }

  recordPity(characterId: string, itemSlot: string, hit: boolean): PityState {
    const key = `${characterId}:${itemSlot}`;
    const current = this.pity.get(key) ?? { characterId, itemSlot, misses: 0, guaranteedNext: false };
    if (hit) {
      current.misses = 0;
      current.guaranteedNext = false;
    } else {
      current.misses += 1;
      current.guaranteedNext = current.misses >= 2;
    }
    this.pity.set(key, current);
    return current;
  }

  getPity(characterId: string, itemSlot: string): PityState | undefined {
    return this.pity.get(`${characterId}:${itemSlot}`);
  }

  findClaim(characterId: string, sourceKey: string): RewardClaimState | undefined {
    return [...this.claims.values()].find(
      (claim) => claim.characterId === characterId && claim.sourceKey === sourceKey,
    );
  }

  getRunning(characterId: string): ArenaRunState | undefined {
    return [...this.runs.values()].find(
      (run) => run.characterId === characterId && run.state === "RUNNING",
    );
  }

  reconcile(characterId: string): { balances: Record<Currency, number>; bag: number; pending: number; claimed: number } {
    const character = this.requireCharacter(characterId);
    const owned = [...this.items.values()].filter((item) => item.ownerId === characterId);
    return {
      balances: { ...character.balances },
      bag: owned.filter((item) => item.location === "bag" || item.location === "equip").length,
      pending: owned.filter((item) => item.location === "pending").length,
      claimed: [...this.claims.values()].filter(
        (claim) => claim.characterId === characterId && claim.status === "claimed",
      ).length,
    };
  }

  private createRewardClaim(run: ArenaRunState): RewardClaimState {
    const existing = this.findClaim(run.characterId, run.id);
    if (existing) return existing;
    const character = this.requireCharacter(run.characterId);
    const isFirstWin = !character.firstArenaWin;
    const item = isFirstWin
      ? this.addItem({
          ownerId: run.characterId,
          location: "pending",
          slot: 0,
          templateId: "tier1_weapon",
        })
      : null;
    const coins = isFirstWin ? FIRST_WIN.coin : 0;
    const itemIds = item ? [item.id] : [];
    const claim: RewardClaimState = {
      id: this.nextId("claim"),
      characterId: run.characterId,
      sourceKey: run.id,
      status: "pending",
      coins,
      itemIds,
      result: { coins, itemIds },
    };
    if (isFirstWin) character.firstArenaWin = true;
    this.claims.set(claim.id, claim);
    return claim;
  }

  private applyClaim(character: CharacterState, claim: RewardClaimState): ClaimResult {
    if (claim.status === "claimed") {
      return claim.result as ClaimResult;
    }
    character.balances.coin_locked += claim.coins;
    let placed = 0;
    let pending = 0;
    for (const itemId of claim.itemIds) {
      const item = this.items.get(itemId);
      if (!item) continue;
      const freeSlot = this.firstFreeBagSlot(character.id);
      if (freeSlot === null) {
        item.location = "pending";
        pending += 1;
      } else {
        item.location = "bag";
        item.slot = freeSlot;
        placed += 1;
      }
    }
    claim.status = "claimed";
    claim.result = { claimId: claim.id, coins: claim.coins, placed, pending };
    return claim.result as ClaimResult;
  }

  private firstFreeBagSlot(characterId: string): number | null {
    const used = new Set(
      [...this.items.values()]
        .filter((item) => item.ownerId === characterId && (item.location === "bag" || item.location === "equip"))
        .map((item) => (item.location === "bag" ? item.slot : -1)),
    );
    for (let slot = 0; slot < BAG_SIZE; slot += 1) {
      if (!used.has(slot)) return slot;
    }
    return null;
  }

  private requireCharacter(characterId: string): CharacterState {
    const character = this.characters.get(characterId);
    if (!character) throw new Error("CHARACTER_NOT_FOUND");
    return character;
  }

  private nextId(prefix: string): string {
    this.sequence += 1;
    return `${prefix}-${this.sequence}`;
  }
}
