import { createHash } from "node:crypto";
import { ARENA_PRESETS } from "../../shared/src/content/index.ts";
import { attackCycleTicks } from "../../shared/src/rules/attack.ts";
import type { Ledger, RewardClaimState } from "./ledger.ts";

export const ARENA_STAGE = {
  playerHp: 145,
  manaMax: 100,
  staminaMax: 1000,
  enemyHp: 600,
  hiddenPct: 10,
  eliteCycleTicks: 60,
  telegraphOffsetTicks: 20,
  impactOffsetTicks: 30,
} as const;

export type ArenaMode = "reward" | "control";
export type ArenaOutcome = "player_alive_enemy_dead" | "player_dead_enemy_alive" | "both_dead_same_tick";

export interface ArenaPreset {
  id: string;
  attackSpeedPct: number;
  cycleTicks: number;
  baseDamage: number;
  hiddenPct: number;
  damageAfterHidden: number;
  playerHp: number;
  mana: number;
}

export interface ArenaStageOptions {
  presetId: string;
  enemyHp?: number;
  playerHp?: number;
  counterDamage?: number;
  elite?: boolean;
  potionHp?: number;
  potionBuffActive?: boolean;
}

export interface ArenaStageWindow {
  windowIndex: number;
  hitTick: number;
  telegraphStartTick: number;
  impactTick: number;
  damage: number;
  playerHpAfter: number;
}

export interface ArenaStageResult {
  presetId: string;
  hits: number;
  enemyHp: number;
  playerHp: number;
  outcome: ArenaOutcome;
  runState: "WON" | "LOST";
  windows: ArenaStageWindow[];
  eliteTelegraphTicks: number[];
  hash: string;
}

export function hiddenDamage(baseDamage: number, hiddenPct = ARENA_STAGE.hiddenPct): number {
  if (!Number.isInteger(baseDamage) || baseDamage < 0) throw new Error("INVALID_BASE_DAMAGE");
  if (!Number.isInteger(hiddenPct) || hiddenPct < 0) throw new Error("INVALID_HIDDEN_PCT");
  return Math.round((baseDamage * (100 + hiddenPct)) / 100);
}

export function resolveArenaPreset(presetId: string, hiddenPct = ARENA_STAGE.hiddenPct): ArenaPreset {
  const preset = ARENA_PRESETS.find((candidate) => candidate.id === presetId);
  if (!preset) throw new Error(`UNKNOWN_PRESET:${presetId}`);
  return {
    id: preset.id,
    attackSpeedPct: preset.attackSpeedPct,
    cycleTicks: attackCycleTicks(preset.attackSpeedPct),
    baseDamage: preset.baseDamage,
    hiddenPct,
    damageAfterHidden: hiddenDamage(preset.baseDamage, hiddenPct),
    playerHp: ARENA_STAGE.playerHp,
    mana: ARENA_STAGE.manaMax,
  };
}

export function outcomeState(outcome: ArenaOutcome): "WON" | "LOST" {
  return outcome === "player_alive_enemy_dead" ? "WON" : "LOST";
}

export class ArenaStage {
  readonly preset: ArenaPreset;
  readonly enemyHpMax: number;
  readonly counterDamage: number;
  readonly elite: boolean;
  readonly potionUseAllowed = false;
  readonly buffs = new Set<string>();
  playerHp: number;
  enemyHp: number;
  tick = 0;

  constructor(options: ArenaStageOptions) {
    this.preset = resolveArenaPreset(options.presetId);
    this.enemyHpMax = options.enemyHp ?? ARENA_STAGE.enemyHp;
    this.enemyHp = this.enemyHpMax;
    this.playerHp = options.playerHp ?? this.preset.playerHp;
    this.counterDamage = options.counterDamage ?? 10;
    this.elite = options.elite ?? false;
  }

  get hitsToKill(): number {
    return Math.ceil(this.enemyHpMax / this.preset.damageAfterHidden);
  }

  eliteTelegraphTicks(): number[] {
    if (!this.elite) return [];
    const ticks: number[] = [];
    for (let tick = ARENA_STAGE.eliteCycleTicks; tick < this.hitsToKill * this.preset.cycleTicks; tick += ARENA_STAGE.eliteCycleTicks) {
      ticks.push(tick);
    }
    return ticks;
  }

  simulate(): ArenaStageResult {
    const windows: ArenaStageWindow[] = [];
    let playerHp = this.playerHp;
    let enemyHp = this.enemyHp;
    for (let index = 0; index < this.hitsToKill; index += 1) {
      const hitTick = index * this.preset.cycleTicks;
      enemyHp = Math.max(0, enemyHp - this.preset.damageAfterHidden);
      playerHp = Math.max(0, playerHp - this.counterDamage);
      windows.push({
        windowIndex: index + 1,
        hitTick,
        telegraphStartTick: hitTick + ARENA_STAGE.telegraphOffsetTicks,
        impactTick: hitTick + ARENA_STAGE.impactOffsetTicks,
        damage: this.counterDamage,
        playerHpAfter: playerHp,
      });
      if (playerHp === 0) break;
      if (enemyHp === 0) break;
    }
    const outcome: ArenaOutcome = enemyHp === 0 && playerHp === 0
      ? "both_dead_same_tick"
      : enemyHp === 0
        ? "player_alive_enemy_dead"
        : "player_dead_enemy_alive";
    this.playerHp = playerHp;
    this.enemyHp = enemyHp;
    const body = {
      presetId: this.preset.id,
      hits: windows.length,
      enemyHp,
      playerHp,
      outcome,
      runState: outcomeState(outcome),
      windows,
      eliteTelegraphTicks: this.eliteTelegraphTicks(),
    };
    return { ...body, hash: hashBody(body) };
  }
}

export interface ArenaSystemOptions {
  ledger: Ledger;
  hiddenPct?: number;
}

export class ArenaSystem {
  readonly ledger: Ledger;
  readonly hiddenPct: number;
  private readonly presets = new Map<string, string>();

  constructor(options: ArenaSystemOptions) {
    this.ledger = options.ledger;
    this.hiddenPct = options.hiddenPct ?? ARENA_STAGE.hiddenPct;
  }

  startRun(input: { characterId: string; mode: ArenaMode; presetId: string }): { runId: string; preset: ArenaPreset; stage: ArenaStage } {
    const preset = resolveArenaPreset(input.presetId, this.hiddenPct);
    const run = this.ledger.startArena(input.characterId, input.mode);
    this.presets.set(run.id, input.presetId);
    return {
      runId: run.id,
      preset,
      stage: new ArenaStage({
        presetId: input.presetId,
        playerHp: preset.playerHp,
        counterDamage: 10,
      }),
    };
  }

  presetOf(runId: string): ArenaPreset {
    const presetId = this.presets.get(runId);
    if (!presetId) throw new Error("PRESET_NOT_BOUND");
    return resolveArenaPreset(presetId, this.hiddenPct);
  }

  finishRun(runId: string, outcome: ArenaOutcome): {
    runState: "WON" | "LOST";
    claim?: RewardClaimState;
  } {
    const run = this.ledger.runs.get(runId);
    if (!run) throw new Error("RUN_NOT_FOUND");
    const runState = outcomeState(outcome);
    this.ledger.finishArena(runId, runState);
    const claim = run.mode === "reward" && runState === "WON"
      ? this.ledger.findClaim(run.characterId, runId)
      : undefined;
    return { runState, claim };
  }

  simulatePreset(input: { presetId: string; elite?: boolean; counterDamage?: number; playerHp?: number }): ArenaStageResult {
    return new ArenaStage({
      presetId: input.presetId,
      elite: input.elite,
      counterDamage: input.counterDamage,
      playerHp: input.playerHp,
    }).simulate();
  }
}

function hashBody(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
