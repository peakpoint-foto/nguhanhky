import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./helpers.ts";
import { calcDamage, damageParts, reduceDurationTicks } from "../packages/shared/src/rules/damage.ts";
import { attackCycleTicks, baiAHits, hitstunTicks, phaseWindows } from "../packages/shared/src/rules/attack.ts";
import {
  firstRegenTick,
  freshSpawnFirstRegenTick,
  inCombat,
  potionHeal,
  potionTicksUntilFull,
  potionWindow,
  regenAmount,
  shouldRejectPotion,
} from "../packages/shared/src/rules/regen.ts";
import {
  generates,
  isFunctional,
  pairForSlot,
  pairLines,
  weaponLine1Active,
  weaponLine2Active,
  type PairSlot,
} from "../packages/shared/src/rules/links.ts";
import { capAttackSpeed, capEffectDurationReduction, capResistance, clampStat, staminaRegen } from "../packages/shared/src/rules/stats.ts";
import { durabilityAfterHits, isDurabilityFunctional, repairCostCoin } from "../packages/shared/src/rules/durability.ts";
import { hpMax, levelForExp, manaMax, potentialPoints, statBase } from "../packages/shared/src/rules/progress.ts";
import { EXPECTED_ITEMS_PER_ATTEMPT, firstWinAffordable, pityNextGuaranteed, rerollPrice } from "../packages/shared/src/rules/economy.ts";
import { resultLocked } from "../packages/shared/src/rules/lock.ts";

test("damage C8 matches every approved fixture", () => {
  const data = fixture<any>("damage.v0.1.json");
  for (const item of data.cases) {
    assert.equal(calcDamage(item.input), item.expected.damage, item.id);
    const parts = damageParts(item.input);
    assert.equal(parts.numerator, item.exact.numerator, `${item.id} numerator`);
    assert.equal(parts.denominator, item.exact.denominator, `${item.id} denominator`);
    assert.equal(parts.quotient, item.exact.quotientFloor, `${item.id} quotient`);
  }
});

test("duration reduction uses ceil and caps bp at 8000", () => {
  const data = fixture<any>("damage.v0.1.json");
  for (const item of data.durationReduction.cases) {
    assert.equal(reduceDurationTicks(item.input.baseTicks, item.input.bp), item.expected.ticks, item.id);
  }
});

test("attack speed cycles and 14 breakpoints", () => {
  const data = fixture<any>("attack-timing.v0.2.json");
  for (const item of data.cycles) {
    assert.equal(attackCycleTicks(item.input.atkSpeedPct), item.expected.cycleTicks, item.id);
  }
  for (const item of data.attackSpeedBreakpoints) {
    assert.equal(attackCycleTicks(item.pct), item.cycleTicks, `breakpoint ${item.pct}`);
  }
});

test("Bài A hits and active ticks", () => {
  const data = fixture<any>("attack-timing.v0.2.json");
  for (const build of data.baiA.builds) {
    const result = baiAHits(data.baiA.targetHp, build.input.damagePerHit, build.input.cycleTicks);
    assert.equal(result.hitCount, build.expected.hitCount, build.id);
    assert.equal(result.hits.at(-1)?.startTick, build.expected.lastHitStartTick, `${build.id} start`);
    assert.equal(result.hits.at(-1)?.activeTick, build.expected.lastHitActiveTick, `${build.id} active`);
  }
});

test("hitstun and TGPH", () => {
  const data = fixture<any>("attack-timing.v0.2.json");
  for (const item of data.hitstun.cases) {
    assert.equal(hitstunTicks(item.base, item.recoveryRating), item.expected, item.id);
  }
  for (const item of data.tgph.cases) {
    assert.equal(Math.floor(item.input.tgph / 25), item.expected.hitstunReductionTicks, item.id);
  }
  const elite = data.hitstun.eliteHitstun;
  assert.equal(hitstunTicks(elite.baseTicks, 25), elite.atTgph25);
});

test("phase windows follow windup/active/recovery", () => {
  const windows = phaseWindows(0, 3, 1, 13);
  assert.deepEqual(windows.windup, { startTick: 0, endTick: 3 });
  assert.deepEqual(windows.active, { startTick: 3, endTick: 4 });
  assert.deepEqual(windows.recovery, { startTick: 4, endTick: 13 });
});

test("regen timeline at t=200", () => {
  assert.equal(inCombat(299, 200), true);
  assert.equal(inCombat(300, 200), false);
  assert.equal(firstRegenTick(200), 360);
  assert.equal(freshSpawnFirstRegenTick(100), 160);
  assert.equal(regenAmount(145), 7);
  assert.equal(regenAmount(100), 5);
  assert.equal(regenAmount(10), 1);
});

test("potion window, heal, cap and rejection", () => {
  assert.deepEqual(potionWindow(100), { startTick: 101, endTick: 160 });
  assert.equal(potionHeal(85, 145, 60), 145);
  assert.equal(potionHeal(144, 145, 60), 145);
  assert.equal(potionTicksUntilFull(85, 145), 60);
  assert.equal(potionTicksUntilFull(145, 145), 0);
  assert.deepEqual(potionWindow(130), { startTick: 131, endTick: 190 });
  assert.equal(shouldRejectPotion({ count: 0, hitstun: false, dead: false, controlArena: false }), true);
  assert.equal(shouldRejectPotion({ count: 5, hitstun: true, dead: false, controlArena: false }), true);
  assert.equal(shouldRejectPotion({ count: 5, hitstun: false, dead: true, controlArena: false }), true);
  assert.equal(shouldRejectPotion({ count: 5, hitstun: false, dead: false, controlArena: true }), true);
  assert.equal(shouldRejectPotion({ count: 5, hitstun: false, dead: false, controlArena: false }), false);
});

test("element links and pair activation", () => {
  assert.equal(generates("Thủy", "Mộc"), true);
  assert.equal(generates("Hỏa", "Thổ"), true);
  assert.equal(weaponLine1Active("Thủy", "Thủy"), true);
  assert.equal(weaponLine1Active("Thủy", "Mộc"), true);
  assert.equal(weaponLine1Active("Thủy", "Kim"), false);
  assert.equal(weaponLine2Active(true, "Thủy", "Thủy"), true);
  assert.equal(weaponLine2Active(true, "Thổ", "Thủy"), false);
  assert.equal(weaponLine2Active(false, "Thủy", "Thủy"), false);
  assert.deepEqual(pairLines(0), { line1: false, line2: false });
  assert.deepEqual(pairLines(1), { line1: true, line2: false });
  assert.deepEqual(pairLines(2), { line1: true, line2: true });
  assert.equal(pairForSlot("armor" as PairSlot)?.pair, 1);
  assert.equal(pairForSlot("belt" as PairSlot)?.pair, 5);
  assert.equal(isFunctional({ correctSlot: true, requiredLevelMet: true, durability: 1 }), true);
  assert.equal(isFunctional({ correctSlot: true, requiredLevelMet: true, durability: 0 }), false);
});

test("stat clamp and caps", () => {
  assert.equal(clampStat(100, [], [], 0, 1000), 100);
  assert.equal(clampStat(100, [25], [], 0, 1000), 125);
  assert.equal(clampStat(100, [], [0.1], 0, 1000), 110);
  assert.equal(clampStat(100, [20], [0.1], 0, 1000), 132);
  assert.equal(clampStat(100, [100], [1], 0, 150), 150);
  assert.equal(clampStat(10, [-50], [], 0, 1000), 0);
  assert.equal(capResistance(90), 75);
  assert.equal(capResistance(-60), -50);
  assert.equal(capAttackSpeed(250), 200);
  assert.equal(capAttackSpeed(-1), 0);
  assert.equal(capEffectDurationReduction(90), 80);
});

test("stamina regen normal and chilled", () => {
  assert.deepEqual(staminaRegen(500, false), { value: 515, remainder: 0 });
  assert.deepEqual(staminaRegen(995, false), { value: 1000, remainder: 0 });
  assert.deepEqual(staminaRegen(500, true, 0), { value: 507, remainder: 1 });
  assert.deepEqual(staminaRegen(507, true, 1), { value: 515, remainder: 0 });
  assert.deepEqual(staminaRegen(998, true, 0), { value: 1000, remainder: 1 });
});

test("durability and repair", () => {
  assert.equal(durabilityAfterHits(100, 10), 99);
  assert.equal(durabilityAfterHits(100, 9), 100);
  assert.equal(durabilityAfterHits(100, 100), 90);
  assert.equal(durabilityAfterHits(50, 0), 50);
  assert.equal(durabilityAfterHits(1, 10), 0);
  assert.equal(isDurabilityFunctional(1), true);
  assert.equal(isDurabilityFunctional(0), false);
  assert.equal(repairCostCoin(10, true), 0);
  assert.equal(repairCostCoin(10, false), 10);
});

test("progress checkpoints and derived stats", () => {
  assert.equal(levelForExp(0), 1);
  assert.equal(levelForExp(60), 2);
  assert.equal(levelForExp(500), 6);
  assert.equal(levelForExp(1040), 9);
  assert.equal(levelForExp(1280), 10);
  assert.equal(levelForExp(1940), 12);
  assert.equal(hpMax(10), 145);
  assert.equal(manaMax(10), 100);
  assert.equal(potentialPoints(10), 27);
  assert.equal(statBase(10), 20);
});

test("economy prices, pity and first win", () => {
  assert.deepEqual(rerollPrice(1), { tp: 1, coin: 20 });
  assert.deepEqual(rerollPrice(15), { tp: 8, coin: 160 });
  assert.deepEqual(rerollPrice(16), { tp: 8, coin: 160 });
  assert.equal(EXPECTED_ITEMS_PER_ATTEMPT, 4 / 7);
  assert.equal(pityNextGuaranteed(2), true);
  assert.equal(pityNextGuaranteed(1), false);
  assert.equal(firstWinAffordable(), true);
});

test("lock propagation is conservative", () => {
  assert.equal(resultLocked([false, true]), true);
  assert.equal(resultLocked([false, false]), false);
  assert.equal(resultLocked([]), false);
});
