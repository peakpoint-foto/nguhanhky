import test from "node:test";
import assert from "node:assert/strict";
import { VitalsSystem } from "../packages/server/src/vitals.ts";

test("regen timeline after combat t=200", () => {
  const system = new VitalsSystem();
  const state = system.add("p", { hpMax: 145, manaMax: 100, hp: 100, mana: 50 });
  system.markCombat("p", 200);
  system.tick(299);
  system.tick(300);
  system.tick(359);
  assert.equal(state.hp, 100);
  assert.equal(state.mana, 50);
  system.tick(360);
  assert.equal(state.hp, 107);
  assert.equal(state.mana, 55);
  system.tick(380);
  assert.equal(state.hp, 114);
  assert.equal(state.mana, 60);
});

test("fresh spawn regen starts at +60", () => {
  const system = new VitalsSystem();
  const state = system.add("p", { hpMax: 145, manaMax: 100, hp: 50, mana: 50, clockStartTick: 100 });
  system.tick(159);
  assert.equal(state.hp, 50);
  system.tick(160);
  assert.equal(state.hp, 57);
});

test("potion heals 60 ticks, caps and refreshes", () => {
  const system = new VitalsSystem();
  const state = system.add("p", { hpMax: 145, manaMax: 100, hp: 85, mana: 50, clockStartTick: 100 });
  assert.equal(system.usePotion("p", "hp", 100).ok, true);
  assert.equal(state.potionHp, 4);
  system.tick(100);
  assert.equal(state.hp, 85);
  for (let tick = 101; tick <= 159; tick += 1) system.tick(tick);
  assert.equal(state.hp, 144);
  system.tick(160);
  assert.equal(state.hp, 145);
  system.tick(161);
  assert.equal(state.hp, 145);

  system.usePotion("p", "hp", 200);
  system.usePotion("p", "hp", 230);
  assert.equal(state.potionHp, 2);
  const buff = state.potionBuffs.get("hp")!;
  assert.deepEqual([buff.startTick, buff.endTick], [231, 290]);
});

test("potion rejects empty, hitstun, dead and control arena", () => {
  const system = new VitalsSystem();
  const state = system.add("p", { hpMax: 145, manaMax: 100, potionHp: 0 });
  assert.equal(system.usePotion("p", "hp", 10).error, "EMPTY");
  state.potionHp = 5;
  assert.equal(system.usePotion("p", "hp", 10, { hitstun: true }).error, "HITSTUN");
  assert.equal(system.usePotion("p", "hp", 10, { controlArena: true }).error, "CONTROL_ARENA");
  system.kill("p");
  assert.equal(system.usePotion("p", "hp", 10).error, "DEAD");
});

test("safe zone refills and death clears buffs", () => {
  const system = new VitalsSystem();
  const state = system.add("p", { hpMax: 145, manaMax: 100, hp: 10, mana: 0, potionHp: 0, potionMana: 1 });
  system.usePotion("p", "mana", 10);
  system.tick(11, true);
  assert.equal(state.hp, 145);
  assert.equal(state.mana, 100);
  assert.equal(state.potionHp, 5);
  assert.equal(state.potionMana, 5);
  assert.equal(state.potionBuffs.size, 0);
  system.kill("p");
  assert.equal(state.potionBuffs.size, 0);
  assert.equal(state.hp, 0);
});

test("damage at the regen tick cancels it", () => {
  const system = new VitalsSystem();
  const state = system.add("p", { hpMax: 145, manaMax: 100, hp: 100, mana: 50 });
  system.markCombat("p", 360);
  system.tick(360);
  assert.equal(state.hp, 100);
  system.tick(519);
  assert.equal(state.hp, 100);
  system.tick(520);
  assert.equal(state.hp, 107);
});
