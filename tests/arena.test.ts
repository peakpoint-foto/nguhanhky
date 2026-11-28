import test from "node:test";
import assert from "node:assert/strict";
import { ARENA_PRESETS } from "../packages/shared/src/content/index.ts";
import { attackCycleTicks } from "../packages/shared/src/rules/attack.ts";
import { Ledger } from "../packages/server/src/ledger.ts";
import {
  ARENA_STAGE,
  ArenaStage,
  ArenaSystem,
  hiddenDamage,
  outcomeState,
  resolveArenaPreset,
} from "../packages/server/src/arena.ts";
import { fixture } from "./helpers.ts";

const arena = fixture<any>("arena.v0.1.json");
const attackTiming = fixture<any>("attack-timing.v0.2.json");

function makeSystem() {
  const ledger = new Ledger("arena-loot-seed", undefined, "arena-secret-abcdef123456");
  return { ledger, system: new ArenaSystem({ ledger }) };
}

test("arena presets match the fixture: hidden 10% gives 53/67, HP 145, mana 100", () => {
  const fast = resolveArenaPreset("fast");
  const heavy = resolveArenaPreset("heavy");
  assert.deepEqual({ fast: fast.damageAfterHidden, heavy: heavy.damageAfterHidden }, { fast: 53, heavy: 67 });
  assert.deepEqual({ fast: fast.baseDamage, heavy: heavy.baseDamage }, { fast: 48, heavy: 61 });
  assert.equal(fast.hiddenPct, 10);
  assert.equal(fast.playerHp, 145);
  assert.equal(fast.mana, 100);
  assert.equal(fast.cycleTicks, attackCycleTicks(43));
  assert.equal(heavy.cycleTicks, attackCycleTicks(1));
  assert.equal(hiddenDamage(48), 53);
  assert.equal(hiddenDamage(61), 67);
  assert.equal(hiddenDamage(48, 0), 48);
  assert.throws(() => resolveArenaPreset("unknown"), /UNKNOWN_PRESET/);
  assert.throws(() => hiddenDamage(-1), /INVALID_BASE_DAMAGE/);
  assert.equal(ARENA_PRESETS.length, 2);
});

test("elite cycle is 60 ticks and only elite stages emit telegraphs", () => {
  assert.equal(ARENA_STAGE.eliteCycleTicks, 60);
  assert.equal(attackTiming.eliteCycle.currentTicks, 60);
  const stage = new ArenaStage({ presetId: "fast", elite: true });
  const ticks = stage.eliteTelegraphTicks();
  assert.ok(ticks.length > 0);
  assert.equal(ticks[0], 60);
  for (const tick of ticks) assert.equal(tick % 60, 0);
  assert.deepEqual(new ArenaStage({ presetId: "fast" }).eliteTelegraphTicks(), []);
});

test("preset stages clear buffs, forbid potions and leave caller state untouched", () => {
  const caller = { potionHp: 3, buffActive: true };
  const stage = new ArenaStage({ presetId: "fast" });
  assert.equal(stage.potionUseAllowed, false);
  assert.equal(stage.buffs.size, 0);
  assert.deepEqual(caller, { potionHp: 3, buffActive: true });
  assert.equal(stage.playerHp, 145);
  assert.equal(stage.enemyHp, 600);
  assert.equal(stage.preset.mana, 100);
});

test("stage simulation kills the 600 HP target with preset damage", () => {
  const fast = new ArenaStage({ presetId: "fast" }).simulate();
  const heavy = new ArenaStage({ presetId: "heavy" }).simulate();
  assert.equal(fast.hits, Math.ceil(600 / 53));
  assert.equal(heavy.hits, Math.ceil(600 / 67));
  assert.equal(fast.enemyHp, 0);
  assert.equal(heavy.enemyHp, 0);
  assert.equal(fast.playerHp, 145 - 10 * fast.hits);
  assert.equal(heavy.playerHp, 145 - 10 * heavy.hits);
  assert.equal(fast.outcome, "player_alive_enemy_dead");
  assert.equal(fast.runState, "WON");
  assert.equal(fast.windows[0].impactTick, 30);
  assert.equal(fast.windows.at(-1)?.hitTick, 143);
  assert.equal(fast.windows.at(-1)?.impactTick, 173);
  assert.equal(heavy.windows.at(-1)?.hitTick, 152);
  assert.equal(fast.hash, "6f9b893a343d3e286c9327f4a1da9a1f9f2ae6cfdd509a0c1d2c85e798c6c8c7");
  assert.equal(heavy.hash, "0e0cb6517d5b1da2bc7466990411f627bc50bddd570e184de415b6624348b0d6");
});

test("both dead on the same tick is LOST and a dead player stops swinging", () => {
  const both = new ArenaStage({ presetId: "fast", enemyHp: 53, playerHp: 10 }).simulate();
  assert.equal(both.outcome, "both_dead_same_tick");
  assert.equal(both.runState, "LOST");
  assert.equal(outcomeState("both_dead_same_tick"), "LOST");
  assert.equal(outcomeState("player_dead_enemy_alive"), "LOST");
  assert.equal(outcomeState("player_alive_enemy_dead"), "WON");

  const dead = new ArenaStage({ presetId: "fast", playerHp: 30 }).simulate();
  assert.equal(dead.outcome, "player_dead_enemy_alive");
  assert.equal(dead.hits, 3);
  assert.equal(dead.playerHp, 0);
  assert.ok(dead.enemyHp > 0);
});

test("reward win creates one pending claim, sets first win and leaves real assets alone", () => {
  const { ledger, system } = makeSystem();
  ledger.createCharacter("c1");
  const real = ledger.addItem({ ownerId: "c1", location: "bag", slot: 0, templateId: "tier1_weapon", durability: 100 });
  const started = system.startRun({ characterId: "c1", mode: "reward", presetId: "fast" });
  assert.equal(started.preset.damageAfterHidden, 53);
  const result = system.finishRun(started.runId, "player_alive_enemy_dead");
  assert.equal(result.runState, "WON");
  assert.ok(result.claim);
  assert.equal(result.claim?.status, "pending");
  assert.equal(result.claim?.coins, 50);
  assert.equal(result.claim?.itemIds.length, 1);
  const pendingItem = ledger.items.get(result.claim!.itemIds[0])!;
  assert.equal(pendingItem.location, "pending");
  assert.equal(ledger.characters.get("c1")?.firstArenaWin, true);
  assert.equal(ledger.items.get(real.id)?.durability, 100);
  assert.equal(ledger.findClaim("c1", started.runId)?.id, result.claim?.id);
});

test("loss and control runs never create claims or change first win", () => {
  const { ledger, system } = makeSystem();
  ledger.createCharacter("loss");
  const loss = system.startRun({ characterId: "loss", mode: "reward", presetId: "heavy" });
  const lost = system.finishRun(loss.runId, "both_dead_same_tick");
  assert.equal(lost.runState, "LOST");
  assert.equal(lost.claim, undefined);
  assert.equal(ledger.characters.get("loss")?.firstArenaWin, false);
  assert.equal(ledger.pity.size, 0);

  ledger.createCharacter("control");
  const control = system.startRun({ characterId: "control", mode: "control", presetId: "fast" });
  const won = system.finishRun(control.runId, "player_alive_enemy_dead");
  assert.equal(won.runState, "WON");
  assert.equal(won.claim, undefined);
  assert.equal(ledger.characters.get("control")?.firstArenaWin, false);
  assert.equal(ledger.pity.size, 0);
  assert.equal([...ledger.items.values()].filter((item) => item.ownerId === "control").length, 0);
});

test("one RUNNING per character and first win reward only once", () => {
  const { ledger, system } = makeSystem();
  ledger.createCharacter("c2");
  const first = system.startRun({ characterId: "c2", mode: "reward", presetId: "fast" });
  assert.throws(
    () => system.startRun({ characterId: "c2", mode: "reward", presetId: "heavy" }),
    /RUN_ALREADY_RUNNING/,
  );
  const firstClaim = system.finishRun(first.runId, "player_alive_enemy_dead").claim;
  assert.equal(firstClaim?.coins, 50);

  const second = system.startRun({ characterId: "c2", mode: "reward", presetId: "heavy" });
  const secondClaim = system.finishRun(second.runId, "player_alive_enemy_dead").claim;
  assert.ok(secondClaim);
  assert.equal(secondClaim?.coins, 0);
  assert.equal(ledger.characters.get("c2")?.firstArenaWin, true);
});

test("pity is per item slot and guarantees after two misses", () => {
  const { ledger } = makeSystem();
  ledger.createCharacter("p1");
  ledger.recordPity("p1", "weapon", false);
  assert.equal(ledger.getPity("p1", "weapon")?.guaranteedNext, false);
  ledger.recordPity("p1", "weapon", false);
  assert.equal(ledger.getPity("p1", "weapon")?.guaranteedNext, true);
  assert.equal(ledger.getPity("p1", "armor"), undefined);
  assert.equal(arena.pityKey, "(character_id, item_slot)");
});
