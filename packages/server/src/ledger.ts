import { CONFIG_VERSION_FULL, DURABILITY, DROP, FIRST_WIN } from "../../shared/src/content/index.ts";
import { Pcg32 } from "../../shared/src/rng/pcg32.ts";
import { createStreams } from "../../shared/src/rng/streams.ts";
import { adjudicationToken, assertAdjudicationSecret, runTraceDigest, verifyAdjudication } from "./adjudication.ts";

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
  claimId?: string;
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
  traceDigest: string;
}

export interface ArenaRunDto {
  id: string;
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
  id: string;
  characterId: string;
  requestId: string;
  contentHash: string;
  result: unknown;
  revision: number;
}

export interface LedgerEntryState {
  characterId: string;
  asset: string;
  delta: number;
  source: string;
  sink: string;
  refOperationId?: string;
  revision: number;
}

export interface RpcResult<T> {
  ok: boolean;
  result?: T;
  error?: string;
  replayed?: boolean;
  reloadRequired?: boolean;
  revision?: number;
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

export interface ClaimInput {
  characterId: string;
  sessionId: string;
  generation: number;
  sourceKey: string;
  requestId: string;
  expectedRevision: number;
  configVersion: string;
}

export interface ClaimResult {
  claimId: string;
  coins: number;
  placed: number;
  pending: number;
}

export interface ArenaRpcInput {
  characterId: string;
  sessionId: string;
  generation: number;
  requestId: string;
  contentHash: string;
  expectedRevision: number;
  configVersion: string;
  mode: RunMode;
}

export interface DropResult {
  hit: boolean;
  itemId?: string;
  itemSlot: string;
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
  readonly entries: LedgerEntryState[] = [];
  private sequence = 0;
  private lootRng: Pcg32;
  private currentOperationId: string | undefined;
  private currentTick = 0;
  private readonly onError?: (error: unknown) => void;
  private readonly adjudicationSecret: string;

  constructor(lootSeed: string, onError: ((error: unknown) => void) | undefined, adjudicationSecret: string) {
    assertAdjudicationSecret(adjudicationSecret);
    this.lootRng = createStreams(lootSeed).loot;
    this.onError = onError;
    this.adjudicationSecret = adjudicationSecret;
  }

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
    for (const [currency, value] of Object.entries(character.balances)) {
      if (value !== 0) {
        this.recordEntry({
          characterId: id,
          asset: currency,
          delta: value,
          source: "initial",
          sink: "grant",
          revision: 0,
        });
      }
    }
    return character;
  }

  addItem(input: Omit<ItemState, "id" | "locked" | "durability"> & Partial<Pick<ItemState, "id" | "locked" | "durability">>): ItemState {
    if (input.location === "bag" || input.location === "equip") {
      const existing = [...this.items.values()].find(
        (item) => item.ownerId === input.ownerId && item.location === input.location && item.slot === input.slot,
      );
      if (existing) throw new Error("SLOT_OCCUPIED");
    }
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

  login(characterId: string, sessionId: string): { generation: number; owner: string } {
    const character = this.requireCharacter(characterId);
    if (character.sessionOwner !== sessionId) {
      character.leaseGeneration += 1;
    }
    character.sessionOwner = sessionId;
    character.leaseUntilTick = this.currentTick + LEASE_TICKS;
    return { generation: character.leaseGeneration, owner: sessionId };
  }

  logout(characterId: string, sessionId: string, generation: number): boolean {
    const character = this.requireCharacter(characterId);
    if (character.sessionOwner !== sessionId || character.leaseGeneration !== generation) return false;
    character.sessionOwner = null;
    character.leaseUntilTick = 0;
    return true;
  }

  applyRpc<T>(input: RpcInput<T>): RpcResult<T> {
    const sessionError = this.sessionError(input.characterId, input.sessionId, input.generation);
    if (sessionError) {
      return { ok: false, error: sessionError, reloadRequired: true, revision: this.characters.get(input.characterId)?.revision };
    }

    const operationKey = `${input.characterId}:${input.requestId}`;
    const existing = this.operations.get(operationKey);
    if (existing) {
      if (existing.contentHash !== input.contentHash) {
        return { ok: false, error: "REQUEST_CONFLICT" };
      }
      return { ok: true, result: existing.result as T, replayed: true };
    }

    const character = this.requireCharacter(input.characterId);
    if (input.configVersion !== CONFIG_VERSION_FULL) {
      return { ok: false, error: "CONFIG_MISMATCH", reloadRequired: true, revision: character.revision };
    }
    if (character.revision !== input.expectedRevision) {
      return { ok: false, error: "REVISION_MISMATCH", reloadRequired: true, revision: character.revision };
    }

    const snapshot = this.snapshotState();
    let result: T;
    this.currentOperationId = this.nextOperationId();
    try {
      result = input.apply(character);
    } catch (error) {
      this.restoreState(snapshot);
      this.currentOperationId = undefined;
      const message = error instanceof Error ? error.message : "APPLY_FAILED";
      const known = ["RUN_ALREADY_RUNNING", "RUN_NOT_RUNNING", "RUN_NOT_OWNED", "RUN_NOT_FOUND", "ITEM_NOT_PENDING", "ITEM_LOCKED_BY_CLAIM", "SLOT_OCCUPIED"];
      if (!known.includes(message)) this.onError?.(error);
      return { ok: false, error: known.includes(message) ? message : "INTERNAL_ERROR" };
    }
    const operationId = this.currentOperationId;
    this.currentOperationId = undefined;
    character.revision += 1;
    this.operations.set(operationKey, {
      id: operationId,
      characterId: input.characterId,
      requestId: input.requestId,
      contentHash: input.contentHash,
      result,
      revision: character.revision,
    });
    return { ok: true, result, revision: character.revision };
  }

  startArena(characterId: string, mode: RunMode): ArenaRunState {
    this.requireCharacter(characterId);
    if (this.getRunning(characterId)) throw new Error("RUN_ALREADY_RUNNING");
    const id = this.nextId("run");
    const run: ArenaRunState = {
      id,
      characterId,
      mode,
      state: "RUNNING",
      traceDigest: runTraceDigest(this.adjudicationSecret, id, this.sequence),
    };
    this.runs.set(run.id, run);
    return run;
  }

  startArenaRpc(input: ArenaRpcInput): RpcResult<ArenaRunDto> {
    return this.applyRpc<ArenaRunDto>({
      characterId: input.characterId,
      sessionId: input.sessionId,
      generation: input.generation,
      requestId: input.requestId,
      contentHash: input.contentHash,
      expectedRevision: input.expectedRevision,
      configVersion: input.configVersion,
      apply: () => {
        const run = this.startArena(input.characterId, input.mode);
        return { id: run.id, mode: run.mode, state: run.state };
      },
    });
  }

  finishArena(runId: string, outcome: Exclude<RunState, "RUNNING">, characterId?: string): ArenaRunState {
    const run = this.runs.get(runId);
    if (!run) throw new Error("RUN_NOT_FOUND");
    if (characterId !== undefined && run.characterId !== characterId) throw new Error("RUN_NOT_OWNED");
    if (run.state !== "RUNNING") throw new Error("RUN_NOT_RUNNING");
    run.state = outcome;
    if (run.mode === "reward" && outcome === "WON") {
      this.createRewardClaim(run);
    }
    return run;
  }

  finishArenaAdjudicated(
    runId: string,
    outcome: Exclude<RunState, "RUNNING">,
    token: string,
    traceHash: string,
  ): ArenaRunState {
    const run = this.runs.get(runId);
    if (!run) throw new Error("RUN_NOT_FOUND");
    if (run.traceDigest !== traceHash) throw new Error("INVALID_TRACE");
    if (!verifyAdjudication(this.adjudicationSecret, token, runId, outcome, traceHash)) {
      throw new Error("INVALID_TOKEN");
    }
    return this.finishArena(runId, outcome);
  }

  claimReward(input: ClaimInput): RpcResult<ClaimResult> {
    const sessionError = this.sessionError(input.characterId, input.sessionId, input.generation);
    if (sessionError) {
      return { ok: false, error: sessionError, reloadRequired: true, revision: this.characters.get(input.characterId)?.revision };
    }
    if (input.configVersion !== CONFIG_VERSION_FULL) {
      return {
        ok: false,
        error: "CONFIG_MISMATCH",
        reloadRequired: true,
        revision: this.characters.get(input.characterId)?.revision,
      };
    }
    const claim = this.findClaim(input.characterId, input.sourceKey);
    if (!claim) return { ok: false, error: "CLAIM_NOT_FOUND" };
    if (claim.status === "claimed") {
      return { ok: true, result: claim.result as ClaimResult, replayed: true };
    }
    return this.applyRpc({
      characterId: input.characterId,
      sessionId: input.sessionId,
      generation: input.generation,
      requestId: input.requestId,
      contentHash: `claim:${input.sourceKey}`,
      expectedRevision: input.expectedRevision,
      configVersion: input.configVersion,
      apply: (character) => this.applyClaim(character, claim),
    });
  }

  movePendingToBag(input: {
    characterId: string;
    sessionId: string;
    generation: number;
    itemId: string;
    requestId: string;
    expectedRevision: number;
    configVersion: string;
  }): RpcResult<{ placed: boolean; slot?: number }> {
    return this.applyRpc({
      characterId: input.characterId,
      sessionId: input.sessionId,
      generation: input.generation,
      requestId: input.requestId,
      contentHash: `move:${input.itemId}`,
      expectedRevision: input.expectedRevision,
      configVersion: input.configVersion,
      apply: (character) => {
        const item = this.items.get(input.itemId);
        if (!item || item.ownerId !== character.id || item.location !== "pending") {
          throw new Error("ITEM_NOT_PENDING");
        }
        if (item.claimId) {
          const claim = this.claims.get(item.claimId);
          if (!claim || claim.status !== "claimed") throw new Error("ITEM_LOCKED_BY_CLAIM");
        }
        const slot = this.firstFreeBagSlot(character.id);
        if (slot === null) return { placed: false };
        item.location = "bag";
        item.slot = slot;
        return { placed: true, slot };
      },
    });
  }

  recordPity(characterId: string, itemSlot: string, hit: boolean): PityState {
    const key = `${characterId}:${itemSlot}`;
    const current = this.pity.get(key) ?? { characterId, itemSlot, misses: 0, guaranteedNext: false };
    if (hit) {
      current.misses = 0;
      current.guaranteedNext = false;
    } else {
      current.misses = Math.min(DROP.guaranteeAfterMisses, current.misses + 1);
      current.guaranteedNext = current.misses >= DROP.guaranteeAfterMisses;
    }
    this.pity.set(key, current);
    return current;
  }

  rollDrop(characterId: string, itemSlot: string): DropResult {
    const pity = this.getPity(characterId, itemSlot);
    const guaranteed = pity?.guaranteedNext ?? false;
    const hit = guaranteed || this.lootRng.nextFloat() < DROP.pDropPerAttempt;
    if (!hit) {
      this.recordPity(characterId, itemSlot, false);
      return { hit: false, itemSlot };
    }
    const item = this.addItem({
      ownerId: characterId,
      location: "pending",
      slot: 0,
      templateId: `tier1_${itemSlot}`,
    });
    this.recordPity(characterId, itemSlot, true);
    return { hit: true, itemId: item.id, itemSlot };
  }

  pickRewardSlot(): string {
    const slots = Object.entries(DROP.slotWeights);
    const roll = this.lootRng.nextFloat();
    let cumulative = 0;
    for (const [slot, weight] of slots) {
      cumulative += weight;
      if (roll < cumulative) return slot;
    }
    return slots[slots.length - 1][0];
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

  recordEntry(input: Omit<LedgerEntryState, "revision" | "refOperationId"> & { revision?: number; refOperationId?: string }): void {
    this.entries.push({
      ...input,
      refOperationId: input.refOperationId ?? this.currentOperationId,
      revision: input.revision ?? 0,
    });
  }

  reconcile(characterId: string): {
    balances: Record<Currency, number>;
    ledger: Record<Currency, number>;
    balanced: boolean;
    bag: number;
    pending: number;
    claimed: number;
  } {
    const character = this.requireCharacter(characterId);
    const owned = [...this.items.values()].filter((item) => item.ownerId === characterId);
    const ledger: Record<Currency, number> = { coin_locked: 0, coin_open: 0, tp_locked: 0, tp_open: 0 };
    for (const entry of this.entries) {
      if (entry.characterId !== characterId) continue;
      if (entry.asset in ledger) ledger[entry.asset as Currency] += entry.delta;
    }
    const balanced = (Object.keys(character.balances) as Currency[]).every(
      (currency) => character.balances[currency] === ledger[currency],
    );
    return {
      balances: { ...character.balances },
      ledger,
      balanced,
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
    let itemIds: string[] = [];
    let coins = 0;
    if (isFirstWin) {
      const slot = this.pickRewardSlot();
      const item = this.addItem({
        ownerId: run.characterId,
        location: "pending",
        slot: 0,
        templateId: `tier1_${slot}`,
      });
      itemIds = [item.id];
      coins = FIRST_WIN.coin;
      character.firstArenaWin = true;
    } else {
      const slot = this.pickRewardSlot();
      const drop = this.rollDrop(run.characterId, slot);
      if (drop.itemId) itemIds = [drop.itemId];
    }
    const claim: RewardClaimState = {
      id: this.nextId("claim"),
      characterId: run.characterId,
      sourceKey: run.id,
      status: "pending",
      coins,
      itemIds,
      result: { coins, itemIds },
    };
    this.claims.set(claim.id, claim);
    for (const itemId of itemIds) {
      const item = this.items.get(itemId);
      if (item) item.claimId = claim.id;
    }
    return claim;
  }

  private applyClaim(character: CharacterState, claim: RewardClaimState): ClaimResult {
    if (claim.status === "claimed") return claim.result as ClaimResult;
    character.balances.coin_locked += claim.coins;
    if (claim.coins !== 0) {
      this.recordEntry({
        characterId: character.id,
        asset: "coin_locked",
        delta: claim.coins,
        source: "reward_claim",
        sink: "claim",
        revision: character.revision + 1,
      });
    }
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
        .filter((item) => item.ownerId === characterId && item.location === "bag")
        .map((item) => item.slot),
    );
    for (let slot = 0; slot < BAG_SIZE; slot += 1) {
      if (!used.has(slot)) return slot;
    }
    return null;
  }

  advanceTo(tick: number): void {
    if (!Number.isFinite(tick) || tick < this.currentTick) throw new Error("TICK_REGRESSION");
    this.currentTick = tick;
  }

  private sessionError(characterId: string, sessionId: string, generation: number): string | null {
    const character = this.characters.get(characterId);
    if (!character) return "CHARACTER_NOT_FOUND";
    if (character.sessionOwner !== sessionId || character.leaseGeneration !== generation) return "SESSION_INVALID";
    if (character.leaseUntilTick < this.currentTick) return "SESSION_INVALID";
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

  private nextOperationId(): string {
    this.sequence += 1;
    return `00000000-0000-4000-8000-${String(this.sequence).padStart(12, "0")}`;
  }

  private snapshotState() {
    return {
      characters: structuredClone(this.characters),
      items: structuredClone(this.items),
      claims: structuredClone(this.claims),
      runs: structuredClone(this.runs),
      pity: structuredClone(this.pity),
      entries: structuredClone(this.entries),
      operations: structuredClone(this.operations),
      sequence: this.sequence,
      lootRng: this.lootRng.snapshot(),
    };
  }

  private restoreState(snapshot: ReturnType<Ledger["snapshotState"]>): void {
    this.restoreMap(this.characters, snapshot.characters);
    this.restoreMap(this.items, snapshot.items);
    this.restoreMap(this.claims, snapshot.claims);
    this.restoreMap(this.runs, snapshot.runs);
    this.restoreMap(this.pity, snapshot.pity);
    this.restoreMap(this.operations, snapshot.operations);
    this.entries.length = 0;
    for (const entry of snapshot.entries) this.entries.push(entry);
    this.sequence = snapshot.sequence;
    this.lootRng.restore(snapshot.lootRng);
  }

  private deepAssign(target: Record<string, unknown>, source: Record<string, unknown>): void {
    for (const key of Object.keys(target)) {
      if (!(key in source)) delete target[key];
    }
    for (const [key, value] of Object.entries(source)) {
      const current = target[key];
      if (Array.isArray(value) && Array.isArray(current)) {
        current.length = 0;
        for (const item of value) current.push(structuredClone(item));
      } else if (value && typeof value === "object" && !Array.isArray(value) && current && typeof current === "object" && !Array.isArray(current)) {
        this.deepAssign(current as Record<string, unknown>, value as Record<string, unknown>);
      } else {
        target[key] = structuredClone(value);
      }
    }
  }

  private restoreMap<K, V extends object>(target: Map<K, V>, source: Map<K, V>): void {
    for (const key of [...target.keys()]) {
      if (!source.has(key)) target.delete(key);
    }
    for (const [key, value] of source) {
      const existing = target.get(key);
      if (existing && typeof existing === "object") this.deepAssign(existing as Record<string, unknown>, value as Record<string, unknown>);
      else target.set(key, value);
    }
  }
}
