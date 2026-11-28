import test from "node:test";
import assert from "node:assert/strict";
import { Ledger } from "../packages/server/src/ledger.ts";
import { CONFIG_VERSION_FULL } from "../packages/shared/src/content/index.ts";
import { adjudicationToken } from "../packages/server/src/adjudication.ts";

const SECRET = "test-secret-0123456789";

function setup() {
  const ledger = new Ledger("loot-seed", undefined, SECRET);
  ledger.createCharacter("c1");
  const session = ledger.login("c1", "s1", 100);
  return { ledger, session };
}

function fillBag(ledger: Ledger, characterId: string) {
  for (let slot = 0; slot < 24; slot += 1) {
    ledger.addItem({ ownerId: characterId, location: "bag", slot, templateId: "tier1" });
  }
}

function winRun(ledger: Ledger) {
  const run = ledger.startArena("c1", "reward");
  ledger.finishArena(run.id, "WON");
  return run;
}

test("full bag keeps reward in pending and claim is idempotent", () => {
  const { ledger, session } = setup();
  fillBag(ledger, "c1");
  const run = winRun(ledger);
  const character = ledger.characters.get("c1")!;
  const first = ledger.claimReward({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    sourceKey: run.id,
    requestId: "req-1",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION_FULL,
  });
  assert.equal(first.ok, true);
  assert.equal(first.result?.pending, 1);
  assert.equal(first.result?.placed, 0);
  assert.equal(character.balances.coin_locked, 50);
  const coinsAfterFirst = character.balances.coin_locked;
  const revisionAfterFirst = character.revision;

  const retry = ledger.claimReward({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    sourceKey: run.id,
    requestId: "req-1",
    expectedRevision: 0,
    configVersion: CONFIG_VERSION_FULL,
  });
  assert.equal(retry.ok, true);
  assert.equal(retry.replayed, true);
  assert.equal(character.balances.coin_locked, coinsAfterFirst);
  assert.equal(character.revision, revisionAfterFirst);
});

test("old session cannot replay a request after takeover", () => {
  const { ledger, session } = setup();
  const run = winRun(ledger);
  const character = ledger.characters.get("c1")!;
  const first = ledger.claimReward({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    sourceKey: run.id,
    requestId: "req-1",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION_FULL,
  });
  assert.equal(first.ok, true);

  ledger.login("c1", "s2", 200);
  const stale = ledger.claimReward({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    sourceKey: run.id,
    requestId: "req-1",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION_FULL,
  });
  assert.equal(stale.ok, false);
  assert.equal(stale.error, "SESSION_INVALID");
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
    configVersion: CONFIG_VERSION_FULL,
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
    configVersion: CONFIG_VERSION_FULL,
    apply: () => ({ ok: false }),
  });
  assert.equal(second.ok, false);
  assert.equal(second.error, "REQUEST_CONFLICT");
  assert.equal(character.balances.coin_locked, 1);
});

test("revision mismatch does not charge and asks reload", () => {
  const { ledger, session } = setup();
  const character = ledger.characters.get("c1")!;
  const result = ledger.applyRpc({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    requestId: "req-rev",
    contentHash: "h",
    expectedRevision: 999,
    configVersion: CONFIG_VERSION_FULL,
    apply: (state) => {
      state.balances.coin_locked += 10;
      return { ok: true };
    },
  });
  assert.equal(result.ok, false);
  assert.equal(result.error, "REVISION_MISMATCH");
  assert.equal(result.reloadRequired, true);
  assert.equal(character.balances.coin_locked, 0);
});

test("claim rejects wrong config without mutating", () => {
  const { ledger, session } = setup();
  const run = winRun(ledger);
  const character = ledger.characters.get("c1")!;
  const result = ledger.claimReward({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    sourceKey: run.id,
    requestId: "req-cfg",
    expectedRevision: character.revision,
    configVersion: "content-9.9.9",
  });
  assert.equal(result.ok, false);
  assert.equal(result.error, "CONFIG_MISMATCH");
  assert.equal(result.reloadRequired, true);
  assert.equal(character.balances.coin_locked, 0);
});

test("takeover invalidates old session and claim once", () => {
  const { ledger, session } = setup();
  const run = winRun(ledger);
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
    configVersion: CONFIG_VERSION_FULL,
  });
  assert.equal(oldSession.error, "SESSION_INVALID");

  const fresh = ledger.claimReward({
    characterId: "c1",
    sessionId: "s2",
    generation: newer.generation,
    sourceKey: run.id,
    requestId: "req-new",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION_FULL,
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
    configVersion: CONFIG_VERSION_FULL,
  });
  assert.equal(again.ok, true);
  assert.equal(again.replayed, true);
  assert.equal(character.balances.coin_locked, 50);
});

test("lease expiry and logout follow the owner", () => {
  const { ledger, session } = setup();
  const run = winRun(ledger);
  const character = ledger.characters.get("c1")!;
  ledger.advanceTo(1000);
  const expired = ledger.claimReward({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    sourceKey: run.id,
    requestId: "req-expired",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION_FULL,
  });
  assert.equal(expired.error, "SESSION_INVALID");

  const newer = ledger.login("c1", "s2", 1100);
  ledger.advanceTo(1100);
  assert.equal(ledger.logout("c1", "s1", session.generation), false);
  const stillValid = ledger.claimReward({
    characterId: "c1",
    sessionId: "s2",
    generation: newer.generation,
    sourceKey: run.id,
    requestId: "req-valid",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION_FULL,
  });
  assert.equal(stillValid.ok, true);
});

test("one RUNNING per character and control has no reward", () => {
  const { ledger } = setup();
  const run = ledger.startArena("c1", "control");
  assert.throws(() => ledger.startArena("c1", "reward"), /RUN_ALREADY_RUNNING/);
  ledger.finishArena(run.id, "WON");
  assert.equal(ledger.findClaim("c1", run.id), undefined);
  assert.equal(ledger.characters.get("c1")!.firstArenaWin, false);
});

test("pity is per item slot, capped and untouched by first win", () => {
  const { ledger } = setup();
  for (let index = 0; index < 4; index += 1) ledger.recordPity("c1", "weapon", false);
  assert.equal(ledger.getPity("c1", "weapon")?.misses, 2);
  assert.equal(ledger.getPity("c1", "weapon")?.guaranteedNext, true);
  assert.equal(ledger.getPity("c1", "armor"), undefined);

  winRun(ledger);
  assert.equal(ledger.getPity("c1", "weapon")?.misses, 2);
  assert.equal(ledger.getPity("c1", "weapon")?.guaranteedNext, true);

  const drop = ledger.rollDrop("c1", "weapon");
  assert.equal(drop.hit, true);
  assert.ok(drop.itemId);
  assert.equal(ledger.getPity("c1", "weapon")?.misses, 0);
});

test("first win bonus does not repeat on later wins", () => {
  const { ledger } = setup();
  const firstRun = winRun(ledger);
  const firstClaim = ledger.findClaim("c1", firstRun.id)!;
  assert.equal(firstClaim.coins, 50);
  assert.equal(firstClaim.itemIds.length, 1);

  const secondRun = winRun(ledger);
  const secondClaim = ledger.findClaim("c1", secondRun.id)!;
  assert.equal(secondClaim.coins, 0);
  assert.equal(ledger.characters.get("c1")!.firstArenaWin, true);
});

test("duplicate bag slot is rejected", () => {
  const { ledger } = setup();
  ledger.addItem({ ownerId: "c1", location: "bag", slot: 0, templateId: "a" });
  assert.throws(
    () => ledger.addItem({ ownerId: "c1", location: "bag", slot: 0, templateId: "b" }),
    /SLOT_OCCUPIED/,
  );
});

test("pending moves to bag when a slot opens", () => {
  const { ledger, session } = setup();
  fillBag(ledger, "c1");
  const run = winRun(ledger);
  const character = ledger.characters.get("c1")!;
  const claim = ledger.claimReward({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    sourceKey: run.id,
    requestId: "req-claim",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION_FULL,
  });
  assert.equal(claim.result?.pending, 1);
  const pendingItem = [...ledger.items.values()].find((item) => item.location === "pending")!;
  const bagItem = [...ledger.items.values()].find((item) => item.ownerId === "c1" && item.location === "bag")!;
  ledger.items.delete(bagItem.id);
  const moved = ledger.movePendingToBag({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    itemId: pendingItem.id,
    requestId: "req-move",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION_FULL,
  });
  assert.equal(moved.ok, true);
  assert.equal(moved.result?.placed, true);
  assert.equal(pendingItem.location, "bag");
});

test("arena RPC validates session and revision", () => {
  const { ledger, session } = setup();
  const character = ledger.characters.get("c1")!;
  const started = ledger.startArenaRpc({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    requestId: "req-start",
    contentHash: "start",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION_FULL,
    mode: "reward",
  });
  assert.equal(started.ok, true);
  assert.ok(started.result?.id);
  assert.equal("traceHash" in (started.result ?? {}), false);
  const run = ledger.runs.get(started.result!.id)!;
  assert.throws(() => ledger.finishArenaAdjudicated(run.id, "WON", "trace-1", run.traceDigest), /INVALID_TOKEN/);
  assert.throws(() => ledger.finishArenaAdjudicated(run.id, "WON", "server-trace", run.traceDigest), /INVALID_TOKEN/);
  assert.throws(() => ledger.finishArenaAdjudicated(run.id, "WON", adjudicationToken(SECRET, run.id, "WON", run.traceDigest), "wrong-trace"), /INVALID_TRACE/);
  assert.throws(() => ledger.finishArenaAdjudicated(run.id, "LOST", adjudicationToken(SECRET, run.id, "WON", run.traceDigest), run.traceDigest), /INVALID_TOKEN/);

  const finished = ledger.finishArenaAdjudicated(run.id, "WON", adjudicationToken(SECRET, run.id, "WON", run.traceDigest), run.traceDigest);
  assert.equal(finished.state, "WON");
  assert.equal(ledger.findClaim("c1", started.result!.id)?.coins, 50);

  ledger.login("c1", "s2", 200);
  const stale = ledger.startArenaRpc({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    requestId: "req-stale",
    contentHash: "stale",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION_FULL,
    mode: "reward",
  });
  assert.equal(stale.error, "SESSION_INVALID");
});

test("initial balances are recorded in ledger", () => {
  const ledger = new Ledger("loot-seed", undefined, SECRET);
  ledger.createCharacter("c2", { coin_locked: 7 });
  const state = ledger.reconcile("c2");
  assert.equal(state.ledger.coin_locked, 7);
  assert.equal(state.balanced, true);
});

test("reconcile matches ledger entries", () => {
  const { ledger, session } = setup();
  fillBag(ledger, "c1");
  const run = winRun(ledger);
  const character = ledger.characters.get("c1")!;
  ledger.claimReward({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    sourceKey: run.id,
    requestId: "req-reconcile",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION_FULL,
  });
  const state = ledger.reconcile("c1");
  assert.equal(state.balances.coin_locked, 50);
  assert.equal(state.ledger.coin_locked, 50);
  assert.equal(state.balanced, true);
  assert.equal(state.bag, 24);
  assert.equal(state.pending, 1);
  assert.equal(state.claimed, 1);
});
test("server adjudication checks ownership and authority", () => {
  const { ledger } = setup();
  ledger.createCharacter("c2");
  const run = ledger.startArena("c2", "reward");
  const token = adjudicationToken(SECRET, run.id, "WON", run.traceDigest);
  assert.throws(() => ledger.finishArena(run.id, "WON", "c1"), /RUN_NOT_OWNED/);
  assert.throws(() => ledger.finishArenaAdjudicated(run.id, "WON", token, "wrong-trace"), /INVALID_TRACE/);
  ledger.finishArenaAdjudicated(run.id, "WON", token, run.traceDigest);
  assert.equal(ledger.findClaim("c2", run.id)?.coins, 50);
});

test("business errors return ok:false instead of throwing", () => {
  const { ledger, session } = setup();
  const character = ledger.characters.get("c1")!;
  const start = ledger.startArenaRpc({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    requestId: "req-start",
    contentHash: "start",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION_FULL,
    mode: "reward",
  });
  assert.equal(start.ok, true);
  const duplicate = ledger.startArenaRpc({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    requestId: "req-start-2",
    contentHash: "start-2",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION_FULL,
    mode: "reward",
  });
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.error, "RUN_ALREADY_RUNNING");
});

test("failed apply rolls back balances, entries and revision", () => {
  const { ledger, session } = setup();
  const character = ledger.characters.get("c1")!;
  const balances = character.balances;
  const item = ledger.addItem({ ownerId: "c1", location: "pending", slot: 0, templateId: "test" });
  const result = ledger.applyRpc({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    requestId: "req-boom",
    contentHash: "boom",
    expectedRevision: 0,
    configVersion: CONFIG_VERSION_FULL,
    apply: (state) => {
      state.balances.coin_locked = 5;
      item.claimId = "leak";
      ledger.recordEntry({
        characterId: "c1",
        asset: "coin_locked",
        delta: 5,
        source: "test",
        sink: "test",
      });
      throw new Error("BOOM");
    },
  });
  assert.equal(result.ok, false);
  assert.equal(result.error, "INTERNAL_ERROR");
  assert.equal(character.balances.coin_locked, 0);
  assert.equal(character.balances, balances);
  assert.equal(balances.coin_locked, 0);
  assert.equal(character.revision, 0);
  assert.equal(ledger.entries.length, 0);
  assert.equal(item.claimId, undefined);
});

test("unknown apply errors are logged through onError", () => {
  const errors: unknown[] = [];
  const ledger = new Ledger("seed", (error) => errors.push(error), SECRET);
  ledger.createCharacter("c1");
  const session = ledger.login("c1", "s1");
  const result = ledger.applyRpc({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    requestId: "req-type-error",
    contentHash: "h",
    expectedRevision: 0,
    configVersion: CONFIG_VERSION_FULL,
    apply: () => {
      throw new TypeError("boom");
    },
  });
  assert.equal(result.error, "INTERNAL_ERROR");
  assert.equal(errors.length, 1);
  assert.ok(errors[0] instanceof TypeError);
});

test("cannot move a pending item before its claim is received", () => {
  const { ledger, session } = setup();
  const run = winRun(ledger);
  const pending = [...ledger.items.values()].find((item) => item.location === "pending")!;
  const character = ledger.characters.get("c1")!;
  const result = ledger.movePendingToBag({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    itemId: pending.id,
    requestId: "req-early",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION_FULL,
  });
  assert.equal(result.ok, false);
  assert.equal(result.error, "ITEM_LOCKED_BY_CLAIM");
  assert.equal(pending.location, "pending");
  assert.equal(ledger.findClaim("c1", run.id)?.status, "pending");
});

test("ledger entry links to the claim operation and revision", () => {
  const { ledger, session } = setup();
  const run = winRun(ledger);
  const character = ledger.characters.get("c1")!;
  const claim = ledger.claimReward({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    sourceKey: run.id,
    requestId: "req-entry",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION_FULL,
  });
  assert.equal(claim.ok, true);
  const entry = ledger.entries.find((item) => item.asset === "coin_locked")!;
  const operation = ledger.operations.get("c1:req-entry")!;
  assert.equal(entry.refOperationId, operation.id);
  assert.match(entry.refOperationId!, /^[0-9a-f-]{36}$/);
  assert.equal(entry.revision, character.revision);
  assert.equal(entry.delta, 50);
});

test("full configVersion with hash is accepted", () => {
  const { ledger, session } = setup();
  const run = winRun(ledger);
  const character = ledger.characters.get("c1")!;
  const result = ledger.claimReward({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    sourceKey: run.id,
    requestId: "req-full-config",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION_FULL,
  });
  assert.equal(result.ok, true);
  assert.equal(character.balances.coin_locked, 50);
});

test("adjudication secret is required", () => {
  assert.throws(() => new Ledger("seed", undefined, "short"), /WEAK_ADJUDICATION_SECRET/);
  assert.throws(() => new Ledger("seed", undefined, "aaaaaaaaaaaaaaaa"), /WEAK_ADJUDICATION_SECRET/);
});
