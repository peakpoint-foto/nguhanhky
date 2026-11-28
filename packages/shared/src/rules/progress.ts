import { LEVELS, MAX_LEVEL, type Element } from "../content/index.ts";

export function levelForExp(exp: number): number {
  let level = 1;
  for (const row of LEVELS) {
    if (exp >= row.cumulativeExp) level = row.level;
  }
  return Math.min(level, MAX_LEVEL);
}

export function hpMax(level: number): number {
  return 100 + 5 * (level - 1);
}

export function manaMax(level: number): number {
  return 40 + 6 * level;
}

export function potentialPoints(level: number): number {
  return 3 * (level - 1);
}

export function statBase(level: number): number {
  return 10 + level;
}

export function levelRow(level: number) {
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, level - 1))];
}

export type { Element };
