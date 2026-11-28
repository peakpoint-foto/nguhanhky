import test from "node:test";
import assert from "node:assert/strict";
import { ATTACKS } from "../packages/shared/src/content/index.ts";
import { calcDamage } from "../packages/shared/src/rules/damage.ts";
import {
  compareBaiB,
  runBaiBReplay,
  type BaiBBuildInput,
} from "../packages/server/src/combat-trace.ts";
import { fixture } from "./helpers.ts";

const attackTiming = fixture<any>("attack-timing.v0.2.json");
const damage = fixture<any>("damage.v0.1.json");

const FAST: BaiBBuildInput = {
  targetHp: 600,
  base: 45,
  flat: 8,
  bp: 1000,
  def: 20,
  cycleTicks: 13,
  playerHp: 145,
  counterDamage: 10,
};
const HEAVY: BaiBBuildInput = {
  targetHp: 600,
  base: 45,
  flat: 22,
  bp: 1000,
  def: 20,
  cycleTicks: 19,
  playerHp: 145,
  counterDamage: 10,
};

const SEED = "bai-b-replay-alpha";
const OTHER_SEED = "bai-b-replay-beta";

const GOLDEN = {
  fast: {
    trace: "9af0f468fc54367f0a221750aab03cf6307c4a9fe0d4824ef1c39629ebe930d8",
    inputLog: "8d44d8ef606d7ffbf965fcfc020fb5aca5284a525ec9ff3196549d8f009a715b",
    combined: "8d31dcd07b5ff6b546b46c67198faae8a5344f4f008b2593f63d7995e03377e4",
  },
  heavy: {
    trace: "a9f6a76d91ceab99d0ba587750e9ce5ce3639aef66618d4d8ee6b8f54c30208f",
    inputLog: "3c4e475f823317e5f320a52efd04e50d8f012479a6936da4743bbdac77c04064",
    combined: "9ac76b1e1547277c1f6a5e0831050ea249eaa7433ecc7097525d825d5364a262",
  },
};

void GOLDEN;

test("T-DMG canonical damage fixtures match 48/61/135/148", () => {
  let checked = 0;
  for (const item of damage.cases) {
    if (typeof item.expected?.damage !== "number") continue;
    assert.equal(calcDamage(item.input), item.expected.damage, item.id);
    checked += 1;
  }
  assert.ok(checked >= 4);
  assert.equal(calcDamage({ base: 45, flat: 8, bp: 1000, def: 20 }), 48);
  assert.equal(calcDamage({ base: 45, flat: 22, bp: 1000, def: 20 }), 61);
  assert.equal(calcDamage({ base: 140, flat: 8, bp: 1000, def: 20 }), 135);
  assert.equal(calcDamage({ base: 140, flat: 22, bp: 1000, def: 20 }), 148);
});

test("T-DMG skill constants 48/140/240 match the attack-timing fixture", () => {
  const basic = attackTiming.skills.find((skill: any) => skill.id === "SWORD_BASIC");
  const arc = attackTiming.skills.find((skill: any) => skill.id === "SWORD_ARC");
  const dash = attackTiming.skills.find((skill: any) => skill.id === "KHINH_CONG");
  assert.equal(basic.baseDamage, 45);
  assert.equal(calcDamage({ base: basic.baseDamage, flat: 8, bp: 1000, def: 20 }), 48);
  assert.equal(arc.baseDamage, ATTACKS.tramPhong.base);
  assert.equal(ATTACKS.tramPhong.base, 140);
  assert.equal(dash.totalDistanceWu, ATTACKS.khinhCong.totalWu);
  assert.equal(ATTACKS.khinhCong.totalWu, 240);
  assert.equal(dash.maxStepWu, ATTACKS.khinhCong.stepWu);
});

test("Bài B replay matches the fixture timeline and hitstun never shifts a window", () => {
  const fastFixture = attackTiming.baiB.timeline[0];
  const fastLast = attackTiming.baiB.timeline.at(-1);
  assert.equal(attackTiming.baiB.target.fastWindows, 13);
  assert.equal(attackTiming.baiB.target.heavyWindows, 10);

  const fast = runBaiBReplay({ ...FAST, seed: SEED });
  const heavy = runBaiBReplay({ ...HEAVY, seed: SEED });

  assert.equal(fast.delayedWindows, 0);
  assert.equal(heavy.delayedWindows, 0);
  assert.equal(fast.trace.windows.length, 13);
  assert.equal(heavy.trace.windows.length, 10);
  assert.deepEqual(fast.trace.windows[0], { ...fastFixture, playerHpAfter: 135 });
  assert.equal(fast.trace.windows.at(-1)?.hitTick, fastLast.hitTick);
  assert.equal(fast.trace.windows.at(-1)?.telegraphStartTick, fastLast.telegraphStartTick);
  assert.equal(fast.trace.windows.at(-1)?.impactTick, fastLast.impactTick);
  assert.equal(fast.trace.damageTaken, 130);
  assert.equal(fast.trace.playerHpAfter, 15);
  assert.equal(heavy.trace.damageTaken, 100);
  assert.equal(heavy.trace.playerHpAfter, 45);
  assert.equal(heavy.trace.windows.at(-1)?.hitTick, 171);
  assert.equal(heavy.trace.windows.at(-1)?.impactTick, 201);
  assert.equal(fast.trace.survived, true);
  assert.equal(heavy.trace.survived, true);
  assert.equal(compareBaiB(fast.trace, heavy.trace), "heavy");
});

test("Bài B replay is seed-stable and PCG32-driven", () => {
  const first = runBaiBReplay({ ...FAST, seed: SEED });
  const second = runBaiBReplay({ ...FAST, seed: SEED });
  const other = runBaiBReplay({ ...FAST, seed: OTHER_SEED });

  assert.deepEqual(first.trace, second.trace);
  assert.deepEqual(first.inputLog, second.inputLog);
  assert.equal(first.hash, second.hash);
  assert.equal(first.inputLogHash, second.inputLogHash);

  assert.equal(first.trace.hash, other.trace.hash);
  assert.notEqual(first.inputLogHash, other.inputLogHash);
  assert.notEqual(first.hash, other.hash);
  assert.equal(first.inputLog.length, 13);
  const rngValues = new Set(first.inputLog.flatMap((window) => [window.inputA, window.inputB]));
  assert.equal(rngValues.size, 26);
});

test("Bài B trace hash is pinned for the approved seed", () => {
  const fast = runBaiBReplay({ ...FAST, seed: SEED });
  const heavy = runBaiBReplay({ ...HEAVY, seed: SEED });
  assert.equal(fast.trace.hash, GOLDEN.fast.trace);
  assert.equal(heavy.trace.hash, GOLDEN.heavy.trace);
  assert.equal(fast.inputLogHash, GOLDEN.fast.inputLog);
  assert.equal(heavy.inputLogHash, GOLDEN.heavy.inputLog);
  assert.equal(fast.hash, GOLDEN.fast.combined);
  assert.equal(heavy.hash, GOLDEN.heavy.combined);
});
