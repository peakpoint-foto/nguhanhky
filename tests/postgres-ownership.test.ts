import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { migrate } from "../packages/server/src/migrate.ts";
import { PostgresOwnership } from "../packages/server/src/postgres-ownership.ts";
import { CONFIG_VERSION_FULL } from "../packages/shared/src/content/index.ts";

const url = process.env.DATABASE_URL;
const enabled = Boolean(url);

test("postgres claim is idempotent, session-safe and reconciled", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  try {
    await migrate(pool);
    const store = new PostgresOwnership(pool);
    const character = await store.createCharacter({ name: `pg-${randomUUID()}`, bagItems: 24 });
    const run1 = `run-${randomUUID()}`;
    await store.grantRewardClaim(character.id, run1, 50);
    const s1 = await store.login(character.id, "s1");

    const first = await store.claim({
      characterId: character.id,
      sessionId: "s1",
      generation: s1.generation,
      requestId: "req-1",
      expectedRevision: 0,
      configVersion: CONFIG_VERSION_FULL,
      sourceKey: run1,
    });
    assert.equal(first.ok, true);
    assert.equal(first.result?.pending, 1);
    assert.equal(first.result?.coins, 50);

    const retry = await store.claim({
      characterId: character.id,
      sessionId: "s1",
      generation: s1.generation,
      requestId: "req-1",
      expectedRevision: 0,
      configVersion: CONFIG_VERSION_FULL,
      sourceKey: run1,
    });
    assert.equal(retry.ok, true);
    assert.equal(retry.replayed, true);
    assert.equal(retry.result?.coins, 50);

    const s2 = await store.login(character.id, "s2");
    assert.equal(s2.generation, s1.generation + 1);
    const stale = await store.claim({
      characterId: character.id,
      sessionId: "s1",
      generation: s1.generation,
      requestId: "req-stale",
      expectedRevision: 1,
      configVersion: CONFIG_VERSION_FULL,
      sourceKey: run1,
    });
    assert.equal(stale.error, "SESSION_INVALID");

    const already = await store.claim({
      characterId: character.id,
      sessionId: "s2",
      generation: s2.generation,
      requestId: "req-2",
      expectedRevision: 1,
      configVersion: CONFIG_VERSION_FULL,
      sourceKey: run1,
    });
    assert.equal(already.error, "CLAIM_ALREADY_DONE");

    const run2 = `run-${randomUUID()}`;
    await store.grantRewardClaim(character.id, run2, 50);
    const conflict = await store.claim({
      characterId: character.id,
      sessionId: "s2",
      generation: s2.generation,
      requestId: "req-1",
      expectedRevision: 1,
      configVersion: CONFIG_VERSION_FULL,
      sourceKey: run2,
    });
    assert.equal(conflict.error, "REQUEST_CONFLICT");

    const run3 = `run-${randomUUID()}`;
    await store.grantRewardClaim(character.id, run3, 50);
    const revision = await store.claim({
      characterId: character.id,
      sessionId: "s2",
      generation: s2.generation,
      requestId: "req-revision",
      expectedRevision: 999,
      configVersion: CONFIG_VERSION_FULL,
      sourceKey: run3,
    });
    assert.equal(revision.error, "REVISION_MISMATCH");

    const config = await store.claim({
      characterId: character.id,
      sessionId: "s2",
      generation: s2.generation,
      requestId: "req-config",
      expectedRevision: 1,
      configVersion: "content-9.9.9",
      sourceKey: run3,
    });
    assert.equal(config.error, "CONFIG_MISMATCH");

    const state = await store.reconcile(character.id);
    assert.equal(state.balances.coin_locked, 50);
    assert.equal(state.ledger.coin_locked, 50);
    assert.equal(state.balanced, true);
    assert.equal(state.bag, 24);
    assert.equal(state.pending, 3);
    assert.equal(state.claimed, 1);
  } finally {
    await pool.end();
  }
});

test("concurrent claims grant coins once", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  try {
    await migrate(pool);
    const store = new PostgresOwnership(pool);
    const character = await store.createCharacter({ name: `pg-concurrent-${randomUUID()}`, bagItems: 0 });
    const runId = `run-${randomUUID()}`;
    await store.grantRewardClaim(character.id, runId, 50);
    const session = await store.login(character.id, "s1");
    const base = {
      characterId: character.id,
      sessionId: "s1",
      generation: session.generation,
      expectedRevision: 0,
      configVersion: CONFIG_VERSION_FULL,
      sourceKey: runId,
    };
    const [a, b] = await Promise.all([
      store.claim({ ...base, requestId: "concurrent-a" }),
      store.claim({ ...base, requestId: "concurrent-b" }),
    ]);
    assert.equal([a, b].filter((result) => result.ok).length, 1);
    const state = await store.reconcile(character.id);
    assert.equal(state.balances.coin_locked, 50);
    assert.equal(state.ledger.coin_locked, 50);
    assert.equal(state.balanced, true);
  } finally {
    await pool.end();
  }
});
