import test from "node:test";
import assert from "node:assert/strict";
import { Ledger } from "../packages/server/src/ledger.ts";
import { CONFIG_VERSION } from "../packages/shared/src/content/index.ts";

function setup() {
  const ledger = new Ledger();
  ledger.createCharacter("c1");
  const session = ledger.login("c1", "s1", 100);
  return { ledger, session };
}

function fillBag(ledger: Ledger, characterId: string) {
  for (let slot = 0; slot < 24; slot += 1) {
    ledger.addItem({ ownerId: characterId, location: "bag", slot, templateId: "tier1" });
  }
}

test("full bag keeps reward in pending and claim is idempotent", () => {
  const { ledger, session } = setup();
  fillBag(ledger, "c1");
  const run = ledger.startArena("c1", "reward");
  ledger.finishArena(run.id, "WON");
  const character = ledger.characters.get("c1")!;
  const first = ledger.claimReward({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    sourceKey: run.id,
    requestId: "req-1",
    expectedRevision: character.revision,
  });
  assert.equal(first.ok, true);
  assert.equal(first.result?.pending, 1);
  assert.equal(first.result?.placed, 0);
  assert.equal(character.balances.coin_locked, 50);
  const coinsAfterFirst = character.balances.coin_locked;

  const retry = ledger.claimReward({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    sourceKey: run.id,
    requestId: "req-1",
    expectedRevision: 0,
  });
  assert.equal(retry.ok, true);
  assert.equal(retry.replayed, true);
  assert.equal(character.balances.coin_locked, coinsAfterFirst);
});

test("retry with same request id and different hash conflicts", () => {
  const { ledger, session } = setup();
  const character = ledger.characters.get("c1")!;
  const first = ledger.applyRpc({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    requestId: "req-x",
    contentHash: "h1",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
    apply: (state) => {
      state.balances.coin_locked += 1;
      return { ok: true };
    },
  });
  assert.equal(first.ok, true);
  const second = ledger.applyRpc({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    requestId: "req-x",
    contentHash: "h2",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
    apply: () => ({ ok: false }),
  });
  assert.equal(second.ok, false);
  assert.equal(second.error, "REQUEST_CONFLICT");
  assert.equal(character.balances.coin_locked, 1);
});

test("revision mismatch does not charge", () => {
  const { ledger, session } = setup();
  const character = ledger.characters.get("c1")!;
  const result = ledger.applyRpc({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    requestId: "req-rev",
    contentHash: "h",
    expectedRevision: 999,
    configVersion: CONFIG_VERSION,
    apply: (state) => {
      state.balances.coin_locked += 10;
      return { ok: true };
    },
  });
  assert.equal(result.ok, false);
  assert.equal(result.error, "REVISION_MISMATCH");
  assert.equal(character.balances.coin_locked, 0);
});

test("config mismatch does not mutate", () => {
  const { ledger, session } = setup();
  const character = ledger.characters.get("c1")!;
  const result = ledger.applyRpc({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    requestId: "req-cfg",
    contentHash: "h",
    expectedRevision: character.revision,
    configVersion: "content-9.9.9",
    apply: (state) => {
      state.balances.tp_locked += 1;
      return { ok: true };
    },
  });
  assert.equal(result.ok, false);
  assert.equal(result.error, "CONFIG_MISMATCH");
  assert.equal(character.balances.tp_locked, 0);
});

test("takeover invalidates old session and claim once", () => {
  const { ledger, session } = setup();
  const run = ledger.startArena("c1", "reward");
  ledger.finishArena(run.id, "WON");
  const character = ledger.characters.get("c1")!;
  const newer = ledger.login("c1", "s2", 200);
  assert.equal(newer.generation, session.generation + 1);

  const oldSession = ledger.claimReward({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    sourceKey: run.id,
    requestId: "req-old",
    expectedRevision: character.revision,
  });
  assert.equal(oldSession.error, "SESSION_INVALID");

  const fresh = ledger.claimReward({
    characterId: "c1",
    sessionId: "s2",
    generation: newer.generation,
    sourceKey: run.id,
    requestId: "req-new",
    expectedRevision: character.revision,
  });
  assert.equal(fresh.ok, true);
  assert.equal(character.balances.coin_locked, 50);

  const again = ledger.claimReward({
    characterId: "c1",
    sessionId: "s2",
    generation: newer.generation,
    sourceKey: run.id,
    requestId: "req-new-2",
    expectedRevision: character.revision,
  });
  assert.equal(again.ok, true);
  assert.equal(character.balances.coin_locked, 50);
});

test("one RUNNING per character and control has no reward", () => {
  const { ledger } = setup();
  const run = ledger.startArena("c1", "control");
  assert.throws(() => ledger.startArena("c1", "reward"), /RUN_ALREADY_RUNNING/);
  ledger.finishArena(run.id, "WON");
  assert.equal(ledger.findClaim("c1", run.id), undefined);
  assert.equal(ledger.characters.get("c1")!.firstArenaWin, false);
});

test("pity is per item slot and guaranteed item does not change it", () => {
  const { ledger } = setup();
  ledger.recordPity("c1", "weapon", false);
  ledger.recordPity("c1", "weapon", false);
  assert.equal(ledger.getPity("c1", "weapon")?.guaranteedNext, true);
  assert.equal(ledger.getPity("c1", "armor"), undefined);

  const run = ledger.startArena("c1", "reward");
  ledger.finishArena(run.id, "WON");
  assert.equal(ledger.getPity("c1", "weapon")?.misses, 2);
  assert.equal(ledger.getPity("c1", "weapon")?.guaranteedNext, true);

  ledger.recordPity("c1", "weapon", true);
  assert.equal(ledger.getPity("c1", "weapon")?.misses, 0);
  assert.equal(ledger.getPity("c1", "weapon")?.guaranteedNext, false);
});

test("first win bonus does not repeat on later wins", () => {
  const { ledger } = setup();
  const firstRun = ledger.startArena("c1", "reward");
  ledger.finishArena(firstRun.id, "WON");
  const firstClaim = ledger.findClaim("c1", firstRun.id)!;
  assert.equal(firstClaim.coins, 50);
  assert.equal(firstClaim.itemIds.length, 1);

  const secondRun = ledger.startArena("c1", "reward");
  ledger.finishArena(secondRun.id, "WON");
  const secondClaim = ledger.findClaim("c1", secondRun.id)!;
  assert.equal(secondClaim.coins, 0);
  assert.equal(secondClaim.itemIds.length, 0);
  assert.equal(ledger.characters.get("c1")!.firstArenaWin, true);
});

test("reconcile reports balances and locations", () => {
  const { ledger } = setup();
  fillBag(ledger, "c1");
  const run = ledger.startArena("c1", "reward");
  ledger.finishArena(run.id, "WON");
  const character = ledger.characters.get("c1")!;
  ledger.claimReward({
    characterId: "c1",
    sessionId: "s1",
    generation: 1,
    sourceKey: run.id,
    requestId: "req-reconcile",
    expectedRevision: character.revision,
  });
  const state = ledger.reconcile("c1");
  assert.equal(state.balances.coin_locked, 50);
  assert.equal(state.bag, 24);
  assert.equal(state.pending, 1);
  assert.equal(state.claimed, 1);
});
