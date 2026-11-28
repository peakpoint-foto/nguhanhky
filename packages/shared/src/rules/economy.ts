import { DROP, FIRST_WIN, REROLL } from "../content/index.ts";

export interface RerollPrice {
  tp: number;
  coin: number;
}

export function rerollPrice(rerollCount: number): RerollPrice {
  const turn = Math.max(1, Math.min(rerollCount, REROLL.capTurn));
  const tp = Math.min(REROLL.tpMax, REROLL.tpBase + Math.floor((turn - 1) / REROLL.tpStepEvery));
  const coin = Math.min(REROLL.coinMax, REROLL.coinBase + REROLL.coinStep * (turn - 1));
  return { tp, coin };
}

export const EXPECTED_ITEMS_PER_ATTEMPT = 4 / 7;

export function pityNextGuaranteed(misses: number): boolean {
  return misses >= DROP.guaranteeAfterMisses;
}

export function firstWinAffordable(): boolean {
  return FIRST_WIN.tpFromSalvage >= rerollPrice(1).tp && FIRST_WIN.coin >= rerollPrice(1).coin;
}

export function expectedAttemptsPerItem(): number {
  return 1 + DROP.pDropPerAttempt + DROP.pDropPerAttempt ** 2;
}
