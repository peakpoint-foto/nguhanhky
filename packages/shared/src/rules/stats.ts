import { STAMINA, STAT_CAPS } from "../content/index.ts";

export function clampStat(
  base: number,
  flats: readonly number[],
  pcts: readonly number[],
  min: number,
  max: number,
): number {
  const flat = flats.reduce((total, value) => total + value, 0);
  const pctBp = Math.round(pcts.reduce((total, value) => total + value, 0) * 10000);
  const raw = ((base + flat) * (10000 + pctBp)) / 10000;
  return Math.min(max, Math.max(min, Math.round(raw * 10000) / 10000));
}

export function capResistance(value: number): number {
  return Math.min(STAT_CAPS.resistanceMaxPct, Math.max(STAT_CAPS.resistanceMinPct, value));
}

export function capAttackSpeed(value: number): number {
  return Math.min(STAT_CAPS.attackSpeedMaxPct, Math.max(STAT_CAPS.attackSpeedMinPct, value));
}

export function capEffectDurationReduction(value: number): number {
  return Math.min(STAT_CAPS.effectDurationReductionMaxPct, Math.max(0, value));
}

export interface StaminaTick {
  value: number;
  remainder: number;
}

export function staminaRegen(current: number, chilled: boolean, remainder = 0): StaminaTick {
  if (!chilled) {
    return { value: Math.min(STAMINA.max, current + STAMINA.regenPerTick), remainder };
  }
  const index = remainder % STAMINA.chillRegenPattern.length;
  const gain = STAMINA.chillRegenPattern[index];
  return {
    value: Math.min(STAMINA.max, current + gain),
    remainder: (index + 1) % STAMINA.chillRegenPattern.length,
  };
}
