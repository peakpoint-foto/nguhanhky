import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { migrate } from "../packages/server/src/migrate.ts";
import { PostgresOwnership } from "../packages/server/src/postgres-ownership.ts";
import { CONFIG_VERSION_FULL } from "../packages/shared/src/content/index.ts";

const url = process.env.DATABASE_URL;
const enabled = Boolean(url);

async function setup(pool: pg.Pool) {
  await migrate(pool);
  const store = new PostgresOwnership(pool);
  const character = await store.createCharacter({ name: `rpc-${randomUUID()}`, bagItems: 1 });
  await pool.query(
    "update characters set tp_locked=10, coin_locked=100 where id=$1",
    [character.id],
  );
  const item = await pool.query<{ id: string }>(
    "select id from items where owner_id=$1 and location='bag' limit 1",
    [character.id],
  );
  const itemId = item.rows[0].id;
  await pool.query("update items set durability=50 where id=$1", [itemId]);
  await pool.query(
    "insert into item_affixes(item_id, affix_index, type, value, reserved) values($1,0,'Atk',3,false),($1,1,'Def',2,false)",
    [itemId],
  );
  const session = await store.login(character.id, "s1");
  return { store, character, itemId, session };
}

test("reroll preview, apply, retry and insufficient funds", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  try {
    const { store, character, itemId, session } = await setup(pool);
    const preview = await store.previewReroll({
      characterId: character.id,
      sessionId: "s1",
      generation: session.generation,
      itemId,
      affixIndex: 0,
      expectedRevision: 0,
      configVersion: CONFIG_VERSION_FULL,
    });
    assert.equal(preview.ok, true);
    assert.equal(preview.preview?.validTypes.includes("Atk"), false);
    assert.deepEqual(preview.preview?.price, { tp: 1, coin: 20 });
    assert.equal(preview.preview?.currencyOptions.locked, true);

    const applied = await store.applyReroll({
      characterId: character.id,
      sessionId: "s1",
      generation: session.generation,
      itemId,
      affixIndex: 0,
      expectedRevision: 0,
      configVersion: CONFIG_VERSION_FULL,
      requestId: "reroll-1",
      feeSource: "locked",
    });
    assert.equal(applied.ok, true);
    assert.notEqual(applied.result?.type, "Atk");
    assert.ok((applied.result?.value ?? 0) >= 1);
    const after = await pool.query<any>("select * from characters where id=$1", [character.id]);
    assert.equal(Number(after.rows[0].tp_locked), 9);
    assert.equal(Number(after.rows[0].coin_locked), 80);
    assert.equal(Number(after.rows[0].revision), 1);

    const retry = await store.applyReroll({
      characterId: character.id,
      sessionId: "s1",
      generation: session.generation,
      itemId,
      affixIndex: 0,
      expectedRevision: 0,
      configVersion: CONFIG_VERSION_FULL,
      requestId: "reroll-1",
      feeSource: "locked",
    });
    assert.equal(retry.replayed, true);
    assert.equal(Number((await pool.query<any>("select * from characters where id=$1", [character.id])).rows[0].coin_locked), 80);

    await pool.query("update characters set tp_locked=0 where id=$1", [character.id]);
    const poor = await store.applyReroll({
      characterId: character.id,
      sessionId: "s1",
      generation: session.generation,
      itemId,
      affixIndex: 0,
      expectedRevision: 1,
      configVersion: CONFIG_VERSION_FULL,
      requestId: "reroll-2",
      feeSource: "locked",
    });
    assert.equal(poor.error, "NOT_ENOUGH_FUNDS");
    const unchanged = await pool.query<any>("select * from characters where id=$1", [character.id]);
    assert.equal(Number(unchanged.rows[0].coin_locked), 80);
    assert.equal(Number(unchanged.rows[0].revision), 1);

    const stale = await store.applyReroll({
      characterId: character.id,
      sessionId: "s1",
      generation: session.generation,
      itemId,
      affixIndex: 0,
      expectedRevision: 99,
      configVersion: CONFIG_VERSION_FULL,
      requestId: "reroll-3",
      feeSource: "locked",
    });
    assert.equal(stale.error, "REVISION_MISMATCH");
  } finally {
    await pool.end();
  }
});

test("repair is free before first win and costs after", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  try {
    const { store, character, itemId, session } = await setup(pool);
    const preview = await store.previewRepair({
      characterId: character.id,
      sessionId: "s1",
      generation: session.generation,
      itemId,
      affixIndex: 0,
      expectedRevision: 0,
      configVersion: CONFIG_VERSION_FULL,
    });
    assert.equal(preview.preview?.cost, 0);
    assert.equal(preview.preview?.free, true);
    const free = await store.applyRepair({
      characterId: character.id,
      sessionId: "s1",
      generation: session.generation,
      itemId,
      requestId: "repair-1",
      expectedRevision: 0,
      configVersion: CONFIG_VERSION_FULL,
      feeSource: "locked",
    });
    assert.equal(free.ok, true);
    assert.equal(free.result?.cost, 0);
    const repaired = await pool.query<any>("select durability from items where id=$1", [itemId]);
    assert.equal(Number(repaired.rows[0].durability), 100);

    await pool.query("update characters set first_arena_win=true, revision=2 where id=$1", [character.id]);
    await pool.query("update items set durability=40 where id=$1", [itemId]);
    const paidPreview = await store.previewRepair({
      characterId: character.id,
      sessionId: "s1",
      generation: session.generation,
      itemId,
      affixIndex: 0,
      expectedRevision: 2,
      configVersion: CONFIG_VERSION_FULL,
    });
    assert.equal(paidPreview.preview?.cost, 60);
    assert.equal(paidPreview.preview?.free, false);
    const paid = await store.applyRepair({
      characterId: character.id,
      sessionId: "s1",
      generation: session.generation,
      itemId,
      requestId: "repair-2",
      expectedRevision: 2,
      configVersion: CONFIG_VERSION_FULL,
      feeSource: "locked",
    });
    assert.equal(paid.ok, true);
    assert.equal(paid.result?.cost, 60);
    const after = await pool.query<any>("select coin_locked, revision from characters where id=$1", [character.id]);
    assert.equal(Number(after.rows[0].coin_locked), 40);
    assert.equal(Number(after.rows[0].revision), 3);
  } finally {
    await pool.end();
  }
});

test("reroll keeps ledger reconciliation balanced", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  try {
    await migrate(pool);
    const store = new PostgresOwnership(pool);
    const character = await store.createCharacter({ name: `rpc-balance-${randomUUID()}`, bagItems: 1 });
    const item = await pool.query<{ id: string }>(
      "select id from items where owner_id=$1 and location='bag' limit 1",
      [character.id],
    );
    const itemId = item.rows[0].id;
    await pool.query(
      "insert into item_affixes(item_id, affix_index, type, value, reserved) values($1,0,'Atk',3,false)",
      [itemId],
    );
    const grant = await pool.query<{ id: string }>(
      "insert into operations(id, character_id, request_id, content_hash, result_json, revision) values(gen_random_uuid(),$1,'grant','grant','{}'::jsonb,0) returning id",
      [character.id],
    );
    const grantId = grant.rows[0].id;
    for (const [asset, delta] of [["tp_locked", 10], ["coin_locked", 100]] as const) {
      await pool.query(
        `insert into ledger_entries(character_id, kind, asset, delta, source, sink, ref_operation_id, revision)
         values($1,'grant',$2,$3,'admin','grant',$4,0)`,
        [character.id, asset, delta, grantId],
      );
    }
    await pool.query("update characters set tp_locked=10, coin_locked=100 where id=$1", [character.id]);
    const session = await store.login(character.id, "s1");

    const before = await store.reconcile(character.id);
    assert.equal(before.balanced, true);

    const applied = await store.applyReroll({
      characterId: character.id,
      sessionId: "s1",
      generation: session.generation,
      itemId,
      affixIndex: 0,
      expectedRevision: 0,
      configVersion: CONFIG_VERSION_FULL,
      requestId: "reroll-balance",
      feeSource: "locked",
    });
    assert.equal(applied.ok, true);

    const after = await store.reconcile(character.id);
    assert.equal(after.balances.tp_locked, 9);
    assert.equal(after.balances.coin_locked, 80);
    assert.equal(after.ledger.tp_locked, 9);
    assert.equal(after.ledger.coin_locked, 80);
    assert.equal(after.balanced, true);
  } finally {
    await pool.end();
  }
});
