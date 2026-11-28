import { POTION, REGEN } from "../../shared/src/content/index.ts";
import { regenAmount } from "../../shared/src/rules/regen.ts";

export type PotionType = "hp" | "mana";

export interface VitalsConfig {
  hpMax: number;
  manaMax: number;
  hp?: number;
  mana?: number;
  potionHp?: number;
  potionMana?: number;
  clockStartTick?: number;
}

export interface PotionBuff {
  type: PotionType;
  startTick: number;
  endTick: number;
}

export interface VitalsState {
  id: string;
  hp: number;
  hpMax: number;
  mana: number;
  manaMax: number;
  potionHp: number;
  potionMana: number;
  clockStartTick: number;
  lastCombatTick: number | null;
  potionBuffs: Map<PotionType, PotionBuff>;
  dead: boolean;
}

export interface PotionResult {
  ok: boolean;
  error?: "EMPTY" | "HITSTUN" | "DEAD" | "CONTROL_ARENA";
}

export class VitalsSystem {
  readonly states = new Map<string, VitalsState>();

  add(id: string, config: VitalsConfig): VitalsState {
    const state: VitalsState = {
      id,
      hp: config.hp ?? config.hpMax,
      hpMax: config.hpMax,
      mana: config.mana ?? config.manaMax,
      manaMax: config.manaMax,
      potionHp: config.potionHp ?? POTION.startCount,
      potionMana: config.potionMana ?? POTION.startCount,
      clockStartTick: config.clockStartTick ?? 0,
      lastCombatTick: null,
      potionBuffs: new Map(),
      dead: false,
    };
    this.states.set(id, state);
    return state;
  }

  markCombat(id: string, tick: number): void {
    const state = this.require(id);
    state.lastCombatTick = tick;
  }

  markClockStart(id: string, tick: number): void {
    const state = this.require(id);
    state.clockStartTick = tick;
    state.lastCombatTick = null;
  }

  usePotion(id: string, type: PotionType, tick: number, flags: { hitstun?: boolean; controlArena?: boolean } = {}): PotionResult {
    const state = this.require(id);
    if (state.dead) return { ok: false, error: "DEAD" };
    if (flags.hitstun) return { ok: false, error: "HITSTUN" };
    if (flags.controlArena) return { ok: false, error: "CONTROL_ARENA" };
    if (type === "hp" && state.potionHp <= 0) return { ok: false, error: "EMPTY" };
    if (type === "mana" && state.potionMana <= 0) return { ok: false, error: "EMPTY" };
    if (type === "hp") state.potionHp -= 1;
    else state.potionMana -= 1;
    state.potionBuffs.set(type, {
      type,
      startTick: tick + 1,
      endTick: tick + POTION.refreshWindowTicks,
    });
    return { ok: true };
  }

  kill(id: string): void {
    const state = this.require(id);
    state.dead = true;
    state.hp = 0;
    state.potionBuffs.clear();
  }

  respawn(id: string, tick: number): void {
    const state = this.require(id);
    state.dead = false;
    state.hp = state.hpMax;
    state.mana = state.manaMax;
    state.potionBuffs.clear();
    state.clockStartTick = tick;
    state.lastCombatTick = null;
  }

  tick(tick: number, safeZone = false): void {
    for (const state of this.states.values()) {
      if (state.dead) continue;
      if (safeZone) {
        state.hp = state.hpMax;
        state.mana = state.manaMax;
        state.potionHp = POTION.safeZoneRefill;
        state.potionMana = POTION.safeZoneRefill;
        state.lastCombatTick = null;
        state.potionBuffs.clear();
        continue;
      }
      const first = state.lastCombatTick !== null
        ? state.lastCombatTick + REGEN.firstRegenOffsetTicks
        : state.clockStartTick + REGEN.freshSpawnOffsetTicks;
      if (tick >= first && (tick - first) % REGEN.intervalTicks === 0) {
        state.hp = Math.min(state.hpMax, state.hp + regenAmount(state.hpMax));
        state.mana = Math.min(state.manaMax, state.mana + regenAmount(state.manaMax));
      }
      for (const [type, buff] of [...state.potionBuffs.entries()]) {
        if (tick < buff.startTick || tick > buff.endTick) {
          if (tick > buff.endTick) state.potionBuffs.delete(type);
          continue;
        }
        if (type === "hp") state.hp = Math.min(state.hpMax, state.hp + POTION.tickValue);
        else state.mana = Math.min(state.manaMax, state.mana + POTION.tickValue);
      }
    }
  }

  private require(id: string): VitalsState {
    const state = this.states.get(id);
    if (!state) throw new Error("VITALS_NOT_FOUND");
    return state;
  }
}
