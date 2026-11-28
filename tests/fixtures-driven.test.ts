import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./helpers.ts";
import { firstRegenTick, inCombat, isRegenTick, potionHeal, potionWindow } from "../packages/shared/src/rules/regen.ts";
import { generates, pAtLeastOneFire, pairLinkActive, pairLines, weaponLine1Active, weaponLine2Active } from "../packages/shared/src/rules/links.ts";
import { capAttackSpeed, capEffectDurationReduction, capResistance, clampStat, staminaRegen } from "../packages/shared/src/rules/stats.ts";
import { durabilityAfterHits, DurabilityTracker } from "../packages/shared/src/rules/durability.ts";
import { levelForExp, potentialPoints } from "../packages/shared/src/rules/progress.ts";
import { EXPECTED_ITEMS_PER_ATTEMPT, firstWinAffordable, rerollPrice } from "../packages/shared/src/rules/economy.ts";
import { canAffordLocked, resolveLock, resultLocked, spendLocked } from "../packages/shared/src/rules/lock.ts";

test("regen fixture canonical timeline", () => {
  const data = fixture<any>("regen.v0.1.json");
  const scenario = data.scenarios.find((item: any) => item.id === "REGEN-CANON-T200");
  for (const check of scenario.checks) {
    assert.equal(inCombat(check.tick, 200), check.inCombat, `combat ${check.tick}`);
    assert.equal(isRegenTick(check.tick, 200), check.regenApplied, `regen ${check.tick}`);
  }
  assert.equal(firstRegenTick(200), 360);
});

test("potion fixture window and heal", () => {
  const data = fixture<any>("regen.v0.1.json");
  const scenario = data.scenarios.find((item: any) => item.id === "POTION-CANON");
  assert.deepEqual(potionWindow(scenario.use.tick), { startTick: 101, endTick: 160 });
  assert.equal(potionHeal(85, 145, 60), 145);
  assert.equal(scenario.expected.totalHeal, 60);
});

test("links fixture weapon and pair cases", () => {
  const data = fixture<any>("links.v0.2.json");
  for (const item of data.weaponHiddenLine1) {
    assert.equal(weaponLine1Active("Thủy", item.input.weaponElement), item.expected.active, item.id);
  }
  for (const item of data.weaponHiddenLine2) {
    assert.equal(
      weaponLine2Active(item.input.heartMirrorFunctional, item.input.heartMirrorElement, "Thủy"),
      item.expected.active,
      item.id,
    );
  }
  for (const item of data.pairActivationCases) {
    if (item.input.previousPairValidMatchingItems === undefined || item.expected.line1 === undefined) continue;
    assert.deepEqual(pairLines(item.input.previousPairValidMatchingItems), {
      line1: item.expected.line1,
      line2: item.expected.line2,
    }, item.id);
  }
});

test("stats fixture clamp, caps and stamina", () => {
  const data = fixture<any>("stats.v0.1.json");
  for (const item of data.clampFormula.cases) {
    assert.equal(
      clampStat(item.input.base, [item.input.sumFlat], [item.input.sumPct], item.input.min, item.input.max),
      item.expected,
      item.id,
    );
  }
  assert.equal(capResistance(90), 75);
  assert.equal(capResistance(-60), -50);
  assert.equal(capAttackSpeed(250), 200);
  assert.equal(capEffectDurationReduction(90), 80);
  for (const item of data.stamina.cases) {
    assert.equal(
      staminaRegen(item.input.current, Boolean(item.input.chilled), item.input.remainder ?? 0).value,
      item.expected,
      item.id,
    );
  }
});

test("durability fixture cases", () => {
  const data = fixture<any>("durability.v0.1.json");
  const byId = new Map(data.cases.map((item: any) => [item.id, item]));
  assert.equal(durabilityAfterHits(100, 10), (byId.get("DUR-WEAPON-10-LANDED") as any).expected.durabilityAfter);
  assert.equal(durabilityAfterHits(100, 9), (byId.get("DUR-WEAPON-9-LANDED") as any).expected.durabilityAfter);
  assert.equal(durabilityAfterHits(100, 100), (byId.get("DUR-WEAPON-100-LANDED") as any).expected.durabilityAfter);
  assert.equal(durabilityAfterHits(1, 10), 0);
});

test("progress fixture checkpoints", () => {
  const data = fixture<any>("progress.v0.1.json");
  for (const item of data.checkpoints) {
    assert.equal(levelForExp(item.cumulativeExp), item.level, item.id);
    assert.equal(potentialPoints(item.level), item.potentialPoints, item.id);
  }
});

test("economy and reroll fixtures", () => {
  const economy = fixture<any>("economy.v0.1.json");
  const reroll = fixture<any>("reroll.v0.1.json");
  for (const item of reroll.prices) {
    assert.deepEqual(rerollPrice(item.rerollCount), { tp: item.tp, coin: item.coin }, `reroll ${item.rerollCount}`);
  }
  assert.equal(EXPECTED_ITEMS_PER_ATTEMPT, economy.lootModel.expectedItemsPerAttempt);
  assert.equal(firstWinAffordable(), true);
});

test("lock fixture cases resolve from fee source and operation", () => {
  const data = fixture<any>("lock.v0.1.json");
  for (const item of data.cases) {
    if (!item.input.operation || (!("itemLockedAfter" in item.expected) && !("tpGained" in item.expected))) continue;
    const result = resolveLock(item.input);
    if ("itemLockedAfter" in item.expected) {
      assert.equal(result.itemLockedAfter, item.expected.itemLockedAfter, item.id);
    }
    if ("tpGained" in item.expected) {
      assert.equal(result.tpGained, item.expected.tpGained, item.id);
    }
    if ("requiresExplicitFeeSource" in item.expected) {
      assert.equal(result.requiresExplicitFeeSource, item.expected.requiresExplicitFeeSource, item.id);
    }
  }
  assert.equal(resultLocked([true, false]), true);
  assert.equal(resultLocked([false, false]), false);
  const negative = data.cases.find((item: any) => item.id === "LOCK-NO-NEGATIVE");
  assert.equal(canAffordLocked(negative.input.tp_locked, negative.input.price), false);
  assert.deepEqual(spendLocked(negative.input.tp_locked, negative.input.price), {
    ok: false,
    balance: 2,
    error: "NOT_ENOUGH_FUNDS",
  });
  assert.deepEqual(spendLocked(negative.input.tp_open, negative.input.price), {
    ok: true,
    balance: 10,
  });
  assert.deepEqual(spendLocked(5, -100), { ok: false, balance: 5, error: "INVALID_PRICE" });
  assert.deepEqual(spendLocked(5, Number.NaN), { ok: false, balance: 5, error: "INVALID_PRICE" });
  assert.deepEqual(spendLocked(5, 0.5), { ok: false, balance: 5, error: "INVALID_PRICE" });
  assert.deepEqual(spendLocked(-1, 10), { ok: false, balance: -1, error: "INVALID_BALANCE" });
  const ambiguous = data.cases.find((item: any) => item.id === "LOCK-SOURCE-AMBIGUOUS");
  assert.equal(resolveLock({ ...ambiguous.input, feeSource: "tp_locked" }).requiresExplicitFeeSource, false);
});

test("durability tracker handles hits, killing blow and repair reset", () => {
  const weapon = new DurabilityTracker(100);
  weapon.landed(10);
  assert.equal(weapon.durability, 99);
  const hundred = new DurabilityTracker(100);
  hundred.landed(100);
  assert.equal(hundred.durability, 90);
  const armor = new DurabilityTracker(100);
  armor.taken(10);
  assert.equal(armor.durability, 99);
  const killing = new DurabilityTracker(50);
  killing.taken(9);
  killing.killingBlow();
  assert.equal(killing.durability, 49);
  const repaired = new DurabilityTracker(0);
  repaired.landed(7);
  repaired.repair();
  assert.equal(repaired.durability, 100);
  assert.equal(repaired.landedHits, 0);
  repaired.swap();
  assert.equal(repaired.landedHits, 0);
  const zero = new DurabilityTracker(1);
  zero.taken(10);
  assert.equal(zero.durability, 0);
});

test("regen cancel at 360 moves the next window", () => {
  assert.equal(firstRegenTick(360), 520);
  assert.equal(inCombat(459, 360), true);
  assert.equal(inCombat(460, 360), false);
});

test("links two targets and necklace probability run through rules", () => {
  const data = fixture<any>("links.v0.2.json");
  const twoTargets = data.pairActivationCases.find((item: any) => item.id === "LINK-TWO-TARGETS-DIFFERENT-ELEMENT");
  assert.equal(pairLinkActive("Hỏa", "Thổ"), true);
  assert.equal(pairLinkActive("Thổ", "Thổ"), false);
  assert.equal(pairLinkActive("Hỏa", "Thủy"), false);
  assert.equal(twoTargets.expected.helmLine1, pairLinkActive("Hỏa", "Thổ"));
  assert.equal(twoTargets.expected.heartMirrorLine1, pairLinkActive("Hỏa", "Thủy"));
  assert.equal(pAtLeastOneFire(2, 0.2), data.necklaceProbability.pAtLeastOneFire);
});
