import { POTION, REGEN } from "../content/index.ts";

export function inCombat(tick: number, lastCombatTick: number | null): boolean {
  if (lastCombatTick === null) return false;
  return tick - lastCombatTick < REGEN.combatWindowTicks;
}

export function firstRegenTick(lastCombatTick: number): number {
  return lastCombatTick + REGEN.firstRegenOffsetTicks;
}

export function freshSpawnFirstRegenTick(clockStartTick: number): number {
  return clockStartTick + REGEN.freshSpawnOffsetTicks;
}

export function isRegenTick(tick: number, lastCombatTick: number): boolean {
  const first = firstRegenTick(lastCombatTick);
  return tick >= first && (tick - first) % REGEN.intervalTicks === 0;
}

export function regenAmount(maxValue: number): number {
  return Math.max(REGEN.minAmount, Math.floor((maxValue * REGEN.percent) / 100));
}

export interface PotionWindow {
  startTick: number;
  endTick: number;
}

export function potionWindow(useTick: number): PotionWindow {
  return { startTick: useTick + 1, endTick: useTick + POTION.durationTicks };
}

export function potionHeal(current: number, maxValue: number, ticks: number): number {
  return Math.min(maxValue, current + ticks * POTION.tickValue);
}

export function potionTicksUntilFull(current: number, maxValue: number): number {
  if (current >= maxValue) return 0;
  return Math.ceil((maxValue - current) / POTION.tickValue);
}

export function shouldRejectPotion(input: {
  count: number;
  hitstun: boolean;
  dead: boolean;
  controlArena: boolean;
}): boolean {
  return input.count <= 0 || input.hitstun || input.dead || input.controlArena;
}
