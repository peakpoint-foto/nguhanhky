import test from "node:test";
import assert from "node:assert/strict";
import { eligibleAffixes, nextRerollPrice, poolForTemplate, previewAffixes, repairCostAt, rollAffix } from "../packages/shared/src/rules/reroll.ts";

test("affix preview excludes current type and prices next turn", () => {
  const pool = poolForTemplate("tier1_armor");
  const preview = previewAffixes(pool, "MaxHp");
  assert.equal(preview.types.includes("MaxHp"), false);
  assert.equal(preview.types.length, 4);
  assert.deepEqual(nextRerollPrice(0), { tp: 1, coin: 20 });
  assert.deepEqual(nextRerollPrice(14), { tp: 8, coin: 160 });
});

test("single candidate preview is explicit", () => {
  const pool = poolForTemplate("tier1_armor").filter((affix) => affix.type === "MaxMana" || affix.type === "MaxHp");
  const eligible = eligibleAffixes(pool, "MaxHp");
  assert.deepEqual(eligible.map((affix) => affix.type), ["MaxMana"]);
  const preview = previewAffixes(pool, "MaxHp");
  assert.deepEqual(preview.types, ["MaxMana"]);
});

test("roll is deterministic and within range", () => {
  const pool = poolForTemplate("tier1_weapon");
  const a = rollAffix(pool, "c1:item:0:1");
  const b = rollAffix(pool, "c1:item:0:1");
  assert.deepEqual(a, b);
  const def = pool.find((affix) => affix.type === a.type)!;
  assert.ok(a.value >= def.min && a.value <= def.max);
});

test("repair is free before first win and costs points after", () => {
  assert.equal(repairCostAt(50, 100, false), 0);
  assert.equal(repairCostAt(50, 100, true), 50);
  assert.equal(repairCostAt(100, 100, true), 0);
});
