import test from "node:test";
import assert from "node:assert/strict";
import { Ledger } from "../packages/server/src/ledger.ts";
import { CONFIG_VERSION, CONFIG_VERSION_FULL } from "../packages/shared/src/content/index.ts";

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
    tick: 100,
    sourceKey: run.id,
    requestId: "req-1",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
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
    tick: 100,
    sourceKey: run.id,
    requestId: "req-1",
    expectedRevision: 0,
    configVersion: CONFIG_VERSION,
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
    tick: 100,
    sourceKey: run.id,
    requestId: "req-1",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
  });
  assert.equal(first.ok, true);

  ledger.login("c1", "s2", 200);
  const stale = ledger.claimReward({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    tick: 100,
    sourceKey: run.id,
    requestId: "req-1",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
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
    tick: 100,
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
    tick: 100,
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

test("revision mismatch does not charge and asks reload", () => {
  const { ledger, session } = setup();
  const character = ledger.characters.get("c1")!;
  const result = ledger.applyRpc({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    tick: 100,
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
    tick: 100,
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
    tick: 100,
    sourceKey: run.id,
    requestId: "req-old",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
  });
  assert.equal(oldSession.error, "SESSION_INVALID");

  const fresh = ledger.claimReward({
    characterId: "c1",
    sessionId: "s2",
    generation: newer.generation,
    tick: 100,
    sourceKey: run.id,
    requestId: "req-new",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
  });
  assert.equal(fresh.ok, true);
  assert.equal(character.balances.coin_locked, 50);

  const again = ledger.claimReward({
    characterId: "c1",
    sessionId: "s2",
    generation: newer.generation,
    tick: 100,
    sourceKey: run.id,
    requestId: "req-new-2",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
  });
  assert.equal(again.ok, true);
  assert.equal(again.replayed, true);
  assert.equal(character.balances.coin_locked, 50);
});

test("lease expiry and logout follow the owner", () => {
  const { ledger, session } = setup();
  const run = winRun(ledger);
  const character = ledger.characters.get("c1")!;
  const expired = ledger.claimReward({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    tick: 100,
    tick: 1000,
    sourceKey: run.id,
    requestId: "req-expired",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
  });
  assert.equal(expired.error, "SESSION_INVALID");

  const newer = ledger.login("c1", "s2", 1100);
  assert.equal(ledger.logout("c1", "s1", session.generation), false);
  const stillValid = ledger.claimReward({
    characterId: "c1",
    sessionId: "s2",
    generation: newer.generation,
    tick: 100,
    tick: 1100,
    sourceKey: run.id,
    requestId: "req-valid",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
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
    tick: 100,
    sourceKey: run.id,
    requestId: "req-claim",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
  });
  assert.equal(claim.result?.pending, 1);
  const pendingItem = [...ledger.items.values()].find((item) => item.location === "pending")!;
  const bagItem = [...ledger.items.values()].find((item) => item.ownerId === "c1" && item.location === "bag")!;
  ledger.items.delete(bagItem.id);
  const moved = ledger.movePendingToBag({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    tick: 100,
    itemId: pendingItem.id,
    requestId: "req-move",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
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
    tick: 100,
    requestId: "req-start",
    contentHash: "start",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
    mode: "reward",
  });
  assert.equal(started.ok, true);
  assert.ok(started.result?.id);

  const finished = ledger.finishArenaServer(started.result!.id, "WON", {
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    tick: 100,
    requestId: "req-finish",
    contentHash: "finish",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
  });
  assert.equal(finished.ok, true);
  assert.equal(ledger.findClaim("c1", started.result!.id)?.coins, 50);

  ledger.login("c1", "s2", 200);
  const stale = ledger.startArenaRpc({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    tick: 100,
    requestId: "req-stale",
    contentHash: "stale",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
    mode: "reward",
  });
  assert.equal(stale.error, "SESSION_INVALID");
});

test("initial balances are recorded in ledger", () => {
  const ledger = new Ledger();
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
    tick: 100,
    sourceKey: run.id,
    requestId: "req-reconcile",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
  });
  const state = ledger.reconcile("c1");
  assert.equal(state.balances.coin_locked, 50);
  assert.equal(state.ledger.coin_locked, 50);
  assert.equal(state.balanced, true);
  assert.equal(state.bag, 24);
  assert.equal(state.pending, 1);
  assert.equal(state.claimed, 1);
});
test("a session cannot finish another character's run", () => {
  const { ledger, session } = setup();
  ledger.createCharacter("c2");
  const c2Session = ledger.login("c2", "s2", 100);
  const run = ledger.startArena("c2", "reward");
  const wrong = ledger.finishArenaServer(run.id, "WON", {
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    tick: 100,
    requestId: "req-wrong-owner",
    contentHash: "wrong",
    expectedRevision: ledger.characters.get("c1")!.revision,
    configVersion: CONFIG_VERSION,
  });
  assert.equal(wrong.ok, false);
  assert.equal(wrong.error, "RUN_NOT_OWNED");
  const right = ledger.finishArenaServer(run.id, "WON", {
    characterId: "c2",
    sessionId: "s2",
    generation: c2Session.generation,
    tick: 100,
    requestId: "req-right-owner",
    contentHash: "right",
    expectedRevision: ledger.characters.get("c2")!.revision,
    configVersion: CONFIG_VERSION,
  });
  assert.equal(right.ok, true);
  assert.equal(ledger.findClaim("c2", run.id)?.coins, 50);
});

test("business errors return ok:false instead of throwing", () => {
  const { ledger, session } = setup();
  const character = ledger.characters.get("c1")!;
  const start = ledger.startArenaRpc({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    tick: 100,
    requestId: "req-start",
    contentHash: "start",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
    mode: "reward",
  });
  assert.equal(start.ok, true);
  const duplicate = ledger.startArenaRpc({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    tick: 100,
    requestId: "req-start-2",
    contentHash: "start-2",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
    mode: "reward",
  });
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.error, "RUN_ALREADY_RUNNING");
});

test("failed apply rolls back balances, entries and revision", () => {
  const { ledger, session } = setup();
  const character = ledger.characters.get("c1")!;
  const result = ledger.applyRpc({
    characterId: "c1",
    sessionId: "s1",
    generation: session.generation,
    tick: 100,
    requestId: "req-boom",
    contentHash: "boom",
    expectedRevision: 0,
    configVersion: CONFIG_VERSION,
    apply: (state) => {
      state.balances.coin_locked = 5;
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
  assert.equal(result.error, "BOOM");
  assert.equal(character.balances.coin_locked, 0);
  assert.equal(character.revision, 0);
  assert.equal(ledger.entries.length, 0);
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
    tick: 100,
    itemId: pending.id,
    requestId: "req-early",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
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
    tick: 100,
    sourceKey: run.id,
    requestId: "req-entry",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION,
  });
  assert.equal(claim.ok, true);
  const entry = ledger.entries.find((item) => item.asset === "coin_locked")!;
  assert.equal(entry.refOperationId, "req-entry");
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
    tick: 100,
    sourceKey: run.id,
    requestId: "req-full-config",
    expectedRevision: character.revision,
    configVersion: CONFIG_VERSION_FULL,
  });
  assert.equal(result.ok, true);
  assert.equal(character.balances.coin_locked, 50);
});
