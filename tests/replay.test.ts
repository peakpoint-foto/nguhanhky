import test from "node:test";
import assert from "node:assert/strict";
import { Pcg32 } from "../packages/shared/src/rng/pcg32.ts";
import { createStreams } from "../packages/shared/src/rng/streams.ts";
import { compareBaiB, runBaiA, runBaiB, runBaiBForBuild, runSeedReplay } from "../packages/server/src/combat-trace.ts";

test("PCG32 same seed gives same sequence", () => {
  const a = new Pcg32("123456789");
  const b = new Pcg32("123456789");
  for (let i = 0; i < 32; i += 1) {
    assert.equal(a.nextUint32(), b.nextUint32(), `step ${i}`);
  }
});

test("PCG32 matches the reference vector seed 42 stream 54", () => {
  const rng = new Pcg32(42n, 54n);
  assert.equal(rng.nextUint32(), 0xa15c02b7);
  assert.equal(rng.nextUint32(), 0x7b47f409);
});

test("PCG32 different seed diverges", () => {
  const a = new Pcg32("1");
  const b = new Pcg32("2");
  assert.notEqual(a.nextUint32(), b.nextUint32());
});

test("seed replay is deterministic", () => {
  const a = runSeedReplay("alpha-w01-seed");
  const b = runSeedReplay("alpha-w01-seed");
  assert.deepEqual(a.values, b.values);
  assert.equal(a.hash, b.hash);
  const c = runSeedReplay("other-seed");
  assert.notEqual(a.hash, c.hash);
});

test("Bài A trace matches approved 48/61 and 159/174", () => {
  const fast = runBaiA({ targetHp: 600, base: 45, flat: 8, bp: 1000, def: 20, cycleTicks: 13 });
  assert.equal(fast.damagePerHit, 48);
  assert.equal(fast.hitCount, 13);
  assert.equal(fast.lastActiveTick, 159);
  assert.equal(fast.finalHp, 0);
  const heavy = runBaiA({ targetHp: 600, base: 45, flat: 22, bp: 1000, def: 20, cycleTicks: 19 });
  assert.equal(heavy.damagePerHit, 61);
  assert.equal(heavy.hitCount, 10);
  assert.equal(heavy.lastActiveTick, 174);
  assert.equal(fast.hash, runBaiA({ targetHp: 600, base: 45, flat: 8, bp: 1000, def: 20, cycleTicks: 13 }).hash);
});

test("Bài B target is 13 vs 10 windows and heavy wins on HP", () => {
  const fast = runBaiB({ hitCount: 13, cycleTicks: 13, playerHp: 145, counterDamage: 10 });
  const heavy = runBaiB({ hitCount: 10, cycleTicks: 19, playerHp: 145, counterDamage: 10 });
  assert.equal(fast.windows.length, 13);
  assert.equal(heavy.windows.length, 10);
  assert.equal(fast.damageTaken, 130);
  assert.equal(heavy.damageTaken, 100);
  assert.equal(fast.playerHpAfter, 15);
  assert.equal(heavy.playerHpAfter, 45);
  assert.ok(heavy.playerHpAfter > fast.playerHpAfter);
  assert.equal(compareBaiB(fast, heavy), "heavy");
  assert.equal(fast.windows[0].impactTick, 30);
  assert.equal(fast.windows[0].playerHpAfter, 135);
  assert.equal(fast.windows.at(-1)?.playerHpAfter, 15);
  assert.equal(heavy.windows.at(-1)?.playerHpAfter, 45);
  assert.equal(fast.windows.at(-1)?.impactTick, 186);
});

test("Bài B derives hit count from build damage", () => {
  const fast = runBaiBForBuild({ targetHp: 600, base: 45, flat: 8, bp: 1000, def: 20, cycleTicks: 13, playerHp: 145, counterDamage: 10 });
  const heavy = runBaiBForBuild({ targetHp: 600, base: 45, flat: 22, bp: 1000, def: 20, cycleTicks: 19, playerHp: 145, counterDamage: 10 });
  assert.equal(fast.windows.length, 13);
  assert.equal(heavy.windows.length, 10);
  assert.ok(heavy.playerHpAfter > fast.playerHpAfter);
  assert.equal(compareBaiB(fast, heavy), "heavy");
  const fastDead = runBaiB({ hitCount: 13, cycleTicks: 13, playerHp: 145, counterDamage: 20 });
  const heavyDead = runBaiB({ hitCount: 10, cycleTicks: 19, playerHp: 145, counterDamage: 20 });
  assert.equal(fastDead.survived, false);
  assert.equal(heavyDead.survived, false);
  assert.equal(compareBaiB(fastDead, heavyDead), "tie");
});

test("three RNG streams diverge", () => {
  const streams = createStreams("alpha-seed");
  assert.notEqual(streams.loot.nextUint32(), streams.combat.nextUint32());
  assert.notEqual(streams.combat.nextUint32(), streams.ai.nextUint32());
});
