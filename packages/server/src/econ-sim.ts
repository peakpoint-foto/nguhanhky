import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { AFFIX_POOLS, DROP, FIRST_WIN, REROLL } from "../../shared/src/content/index.ts";
import { createStreams } from "../../shared/src/rng/streams.ts";
import { DropSystem, type DropRng } from "../../shared/src/rules/drop.ts";
import { rerollPrice } from "../../shared/src/rules/economy.ts";

export interface EconSimOptions {
  characters?: number;
  runsPerCharacter?: number;
  seed?: string;
}

const METRIC_GROUPS = ["balance", "tp", "affordableRerolls", "runsToTgph25"] as const;
type PercentileMetric = `${(typeof METRIC_GROUPS)[number]}_p${10 | 50 | 90}`;

export interface EconSimResult {
  provisional: true;
  seed: string;
  characters: number;
  runsPerCharacter: number;
  blockedBy: string[];
  assumptions: string[];
  metrics: Record<PercentileMetric, number> & { unreachedAfter20: number };
  hardChecks: { noNegative: boolean; percentileOrder: boolean; unreachedInRange: boolean };
  hash: string;
}

type Slot = keyof typeof AFFIX_POOLS;
const SLOT_WEIGHTS = Object.entries(DROP.slotWeights) as [Slot, number][];
const TGPH_TARGET = 25;
const ECONOMY_FIXTURE = new URL("../../../fixtures/economy.v0.1.json", import.meta.url);

export function runEconSim({
  characters = 1000,
  runsPerCharacter = 20,
  seed = "tcon-1000x20-v1",
}: EconSimOptions = {}): EconSimResult {
  if (!Number.isSafeInteger(characters) || characters < 1 || !Number.isSafeInteger(runsPerCharacter) || runsPerCharacter < 1) {
    throw new RangeError("characters and runsPerCharacter must be positive safe integers");
  }

  const balances: number[] = [];
  const tpBalances: number[] = [];
  const rerolls: number[] = [];
  const reachedRuns: number[] = [];
  let noNegative = true;

  for (let i = 0; i < characters; i += 1) {
    const characterId = String(i);
    const rng = createStreams(`${seed}:${i}`).loot;
    const drops = new DropSystem(rng);
    let coin = 0;
    const tp = 0;
    const items: { slot: string; tgph: number }[] = [];
    let tgphTotal = 0;
    let runsToTgph25: number | null = null;

    for (let run = 1; run <= runsPerCharacter; run += 1) {
      if (run === 1) coin += FIRST_WIN.coin;
      const slot = pickSlot(rng);
      if (run !== 1 && !drops.roll(characterId, slot).hit) continue;

      const item = makeItem(slot, rng);
      items.push(item);
      tgphTotal += item.tgph;
      if (runsToTgph25 === null && tgphTotal >= TGPH_TARGET) runsToTgph25 = run;
    }

    const salvageTp = items.length * DROP.salvageTpTier1;
    const coinBalance = coin;
    const tpBalance = tp + salvageTp;
    let remainingCoin = coinBalance;
    let remainingTp = tpBalance;
    let rerollCount = 0;
    noNegative &&= remainingCoin >= 0 && remainingTp >= 0;
    while (rerollCount < REROLL.capTurn) {
      const price = rerollPrice(rerollCount + 1);
      if (remainingCoin < price.coin || remainingTp < price.tp) break;
      remainingCoin -= price.coin;
      remainingTp -= price.tp;
      rerollCount += 1;
      noNegative &&= remainingCoin >= 0 && remainingTp >= 0;
    }

    balances.push(coinBalance);
    tpBalances.push(tpBalance);
    rerolls.push(rerollCount);
    if (runsToTgph25 !== null) reachedRuns.push(runsToTgph25);
  }

  const [balance_p10, balance_p50, balance_p90] = percentiles(balances);
  const [tp_p10, tp_p50, tp_p90] = percentiles(tpBalances);
  const [affordableRerolls_p10, affordableRerolls_p50, affordableRerolls_p90] = percentiles(rerolls);
  const [runsToTgph25_p10, runsToTgph25_p50, runsToTgph25_p90] = percentiles(reachedRuns);
  const unreachedAfter20 = characters - reachedRuns.length;
  const metrics = {
    balance_p10, balance_p50, balance_p90,
    tp_p10, tp_p50, tp_p90,
    affordableRerolls_p10, affordableRerolls_p50, affordableRerolls_p90,
    runsToTgph25_p10, runsToTgph25_p50, runsToTgph25_p90,
    unreachedAfter20,
  };
  const body = {
    provisional: true,
    seed,
    characters,
    runsPerCharacter,
    blockedBy: readBlockers(),
    assumptions: [
      "All runs are wins; each character starts with zero coin, zero TP, and no items. The first win pays FIRST_WIN.coin and guarantees one item.",
      "Later wins pay 0 coin because the arena reward table is unapproved. Each gets one weighted slot draw and one drop attempt with DROP's per-slot pity; the first win uses the same slot weights but no drop attempt.",
      "Each item rolls one uniform affix from its slot's AFFIX_POOLS. Only Tgph affixes contribute TGPH, uniformly in {5,10,15}. The first run with cumulative TGPH >= 25 counts as reached; unreachedAfter20 uses the configured run horizon (20 by default).",
      `All items are salvageable at ${DROP.salvageTpTier1} TP each; no other TP is awarded.`,
      "Rerolls pay with current coin and TP balances using rerollPrice, starting at reroll 1 and stopping if either currency is insufficient. Reported balances are before this affordability calculation.",
      `At most ${REROLL.capTurn} rerolls are simulated.`,
    ],
    metrics,
    hardChecks: {
      noNegative,
      percentileOrder: METRIC_GROUPS.every((key) => metrics[`${key}_p10`] <= metrics[`${key}_p50`] && metrics[`${key}_p50`] <= metrics[`${key}_p90`]),
      unreachedInRange: unreachedAfter20 >= 0 && unreachedAfter20 <= characters,
    },
  } satisfies Omit<EconSimResult, "hash">;
  return { ...body, hash: createHash("sha256").update(JSON.stringify(body)).digest("hex") };
}

function pickSlot(rng: DropRng): Slot {
  const roll = rng.nextFloat();
  let cumulative = 0;
  for (const [slot, weight] of SLOT_WEIGHTS) {
    cumulative += weight;
    if (roll < cumulative) return slot;
  }
  return SLOT_WEIGHTS[SLOT_WEIGHTS.length - 1][0];
}

function makeItem(slot: Slot, rng: DropRng): { slot: Slot; tgph: number } {
  const pool = AFFIX_POOLS[slot];
  const affix = pool[Math.floor(rng.nextFloat() * pool.length)];
  return { slot, tgph: affix.type === "Tgph" ? 5 * (1 + Math.floor(rng.nextFloat() * 3)) : 0 };
}

function percentiles(values: number[]): [number, number, number] {
  if (values.length === 0) return [0, 0, 0];
  values.sort((a, b) => a - b);
  const rank = (p: number) => values[Math.ceil(p * values.length / 100) - 1];
  return [rank(10), rank(50), rank(90)];
}

function readBlockers(): string[] {
  const fallback = ["drop table", "reroll price table", "salvage values", "affix pool", "arena reward table"];
  try {
    const fixture = JSON.parse(readFileSync(ECONOMY_FIXTURE, "utf8")) as { simulation?: { blockedBy?: unknown } } | null;
    const blockedBy = fixture?.simulation?.blockedBy;
    return Array.isArray(blockedBy) && blockedBy.every((value) => typeof value === "string") ? blockedBy : fallback;
  } catch {
    return fallback;
  }
}
