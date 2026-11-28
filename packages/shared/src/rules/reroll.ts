import { AFFIX_POOLS, DURABILITY } from "../content/index.ts";
import { rerollPrice } from "./economy.ts";

export interface AffixDef {
  type: string;
  min: number;
  max: number;
}

export interface AffixResult {
  type: string;
  value: number;
}

export function poolForTemplate(templateId: string): readonly AffixDef[] {
  const key = templateId.replace(/^tier\d+_/, "");
  return (AFFIX_POOLS as Record<string, readonly AffixDef[]>)[key] ?? AFFIX_POOLS.weapon;
}

export function eligibleAffixes(pool: readonly AffixDef[], currentType?: string | null): readonly AffixDef[] {
  return currentType ? pool.filter((affix) => affix.type !== currentType) : pool;
}

export function previewAffixes(pool: readonly AffixDef[], currentType?: string | null): {
  types: string[];
  ranges: Record<string, { min: number; max: number }>;
} {
  const eligible = eligibleAffixes(pool, currentType);
  return {
    types: eligible.map((affix) => affix.type),
    ranges: Object.fromEntries(eligible.map((affix) => [affix.type, { min: affix.min, max: affix.max }])),
  };
}

export function nextRerollPrice(rerollCount: number): { tp: number; coin: number } {
  return rerollPrice(rerollCount + 1);
}

export function rollAffix(eligible: readonly AffixDef[], seed: string): AffixResult {
  if (eligible.length === 0) throw new Error("POOL_EXHAUSTED");
  const hash = fnv1a(seed);
  const def = eligible[hash % eligible.length];
  const value = def.min + ((hash >>> 8) % (def.max - def.min + 1));
  return { type: def.type, value };
}

export function isReservedConflict(reservedIndices: readonly number[], affixIndex: number): boolean {
  return reservedIndices.some((index) => index !== affixIndex);
}

export function repairCostAt(currentDurability: number, maxDurability: number, firstArenaWin: boolean): number {
  if (currentDurability >= maxDurability) return 0;
  if (!firstArenaWin) return 0;
  return (maxDurability - currentDurability) * DURABILITY.repairCoinPerPoint;
}

function fnv1a(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}
