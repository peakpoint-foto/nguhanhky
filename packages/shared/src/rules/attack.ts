import { STAT_CAPS } from "../content/index.ts";

export function clampAttackSpeed(pct: number): number {
  return Math.max(STAT_CAPS.attackSpeedMinPct, Math.min(STAT_CAPS.attackSpeedMaxPct, pct));
}

export function attackCycleTicks(atkSpeedPct: number): number {
  return Math.max(7, Math.floor(2000 / (100 + clampAttackSpeed(atkSpeedPct))));
}

export function hitstunTicks(baseHitstun: number, recoveryRating: number): number {
  if (baseHitstun <= 0) return 0;
  return Math.max(1, baseHitstun - Math.floor(recoveryRating / 25));
}

export interface Hit {
  n: number;
  startTick: number;
  activeTick: number;
}

export interface BaiAResult {
  hitCount: number;
  hits: Hit[];
}

export function baiAHits(targetHp: number, damagePerHit: number, cycleTicks: number, windupTicks = 3): BaiAResult {
  const hitCount = Math.ceil(targetHp / damagePerHit);
  const hits: Hit[] = Array.from({ length: hitCount }, (_, index) => {
    const n = index + 1;
    const startTick = (n - 1) * cycleTicks;
    return { n, startTick, activeTick: startTick + windupTicks };
  });
  return { hitCount, hits };
}

export interface PhaseWindows {
  windup: { startTick: number; endTick: number };
  active: { startTick: number; endTick: number };
  recovery: { startTick: number; endTick: number };
}

export function phaseWindows(startTick: number, windupTicks: number, activeTicks: number, totalTicks: number): PhaseWindows {
  const activeStart = startTick + windupTicks;
  const recoveryStart = activeStart + activeTicks;
  return {
    windup: { startTick, endTick: activeStart },
    active: { startTick: activeStart, endTick: recoveryStart },
    recovery: { startTick: recoveryStart, endTick: startTick + totalTicks },
  };
}
