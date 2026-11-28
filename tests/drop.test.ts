import test from "node:test";
import assert from "node:assert/strict";
import { DROP } from "../packages/shared/src/content/index.ts";
import { createStreams } from "../packages/shared/src/rng/streams.ts";
import { DropSystem } from "../packages/shared/src/rules/drop.ts";
import { Ledger } from "../packages/server/src/ledger.ts";
import { fixture } from "./helpers.ts";

const economy = fixture<any>("economy.v0.1.json");

class FixedRng {
  readonly value: number;
  constructor(value: number) {
    this.value = value;
  }
  nextFloat(): number {
    return this.value;
  }
}

test("drop constants match the economy fixture", () => {
  assert.equal(DROP.pDropPerAttempt, economy.lootModel.pDropPerAttempt);
  assert.equal(DROP.guaranteeAfterMisses, economy.lootModel.guaranteeAfterMisses);
  assert.equal(DROP.maxAttemptsPerItem, economy.lootModel.maxAttemptsPerItem);
  assert.equal(DROP.maxAttemptsPerItem, 3);
  assert.equal(DROP.guaranteeAfterMisses, 2);
  assert.equal(DROP.pDropPerAttempt, 0.5);
});

test("guarantee after two misses, then the counter resets", () => {
  const drops = new DropSystem(new FixedRng(0.9));
  const first = drops.roll("c1", "weapon");
  assert.equal(first.hit, false);
  assert.equal(first.attempt, 1);
  assert.equal(first.misses, 1);
  assert.equal(first.guaranteedNext, false);
  const second = drops.roll("c1", "weapon");
  assert.equal(second.hit, false);
  assert.equal(second.attempt, 2);
  assert.equal(second.misses, 2);
  assert.equal(second.guaranteedNext, true);
  const third = drops.roll("c1", "weapon");
  assert.equal(third.hit, true);
  assert.equal(third.guaranteed, true);
  assert.equal(third.misses, 0);
  assert.equal(third.guaranteedNext, false);
  assert.equal(drops.get("c1", "weapon")?.attempts, 0);
  assert.equal(drops.roll("c1", "weapon").attempt, 1);
});

test("attempts cap is enforced for a single item sequence", () => {
  const drops = new DropSystem(new FixedRng(0.9));
  const state = drops.get("c1", "weapon") ?? { characterId: "c1", itemSlot: "weapon", misses: 0, attempts: 0, guaranteedNext: false };
  state.attempts = DROP.maxAttemptsPerItem;
  drops.pity.set("c1:weapon", state);
  assert.throws(() => drops.roll("c1", "weapon"), /ITEM_ATTEMPTS_EXHAUSTED/);
});

test("pity is isolated by character and item slot", () => {
  const drops = new DropSystem(new FixedRng(0.9));
  drops.roll("c1", "weapon");
  drops.roll("c1", "weapon");
  assert.equal(drops.get("c1", "weapon")?.guaranteedNext, true);
  assert.equal(drops.get("c1", "armor"), undefined);
  assert.equal(drops.get("c2", "weapon"), undefined);
  assert.equal(drops.roll("c1", "armor").guaranteed, false);
  assert.equal(drops.roll("c2", "weapon").guaranteed, false);
});

test("PCG32 loot stream is deterministic and close to the 50% base rate", () => {
  const first = new DropSystem(createStreams("drop-seed").loot);
  const second = new DropSystem(createStreams("drop-seed").loot);
  let hits = 0;
  for (let index = 0; index < 10000; index += 1) {
    const a = first.roll("c", `slot-${index}`);
    const b = second.roll("c", `slot-${index}`);
    assert.equal(a.hit, b.hit);
    if (a.hit) hits += 1;
  }
  const rate = hits / 10000;
  assert.ok(rate > 0.48 && rate < 0.52, `base hit rate ${rate}`);
  const other = new DropSystem(createStreams("other-seed").loot);
  const different = Array.from({ length: 50 }, (_, index) => other.roll("c", `slot-${index}`).hit);
  const same = Array.from({ length: 50 }, (_, index) => first.roll("d", `slot-${index}`).hit);
  assert.notDeepEqual(different, same);
});

test("ledger claims use the drop system and keep the same pity map", () => {
  const ledger = new Ledger("ledger-drop-seed", undefined, "drop-secret-abcdef123456");
  assert.equal(ledger.pity, ledger.drops.pity);
  ledger.createCharacter("c1");
  ledger.recordPity("c1", "weapon", false);
  ledger.recordPity("c1", "weapon", false);
  const drop = ledger.rollDrop("c1", "weapon");
  assert.equal(drop.hit, true);
  assert.ok(drop.itemId);
  const item = ledger.items.get(drop.itemId!);
  assert.equal(item?.location, "pending");
  assert.equal(ledger.getPity("c1", "weapon")?.misses, 0);
});
