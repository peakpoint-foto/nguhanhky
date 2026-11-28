import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { migrate } from "../packages/server/src/migrate.ts";
import { PostgresOwnership } from "../packages/server/src/postgres-ownership.ts";
import { PostgresDropPipeline } from "../packages/server/src/postgres-drop.ts";
import { CONFIG_VERSION_FULL } from "../packages/shared/src/content/index.ts";

const url = process.env.DATABASE_URL;
const enabled = Boolean(url);

class FixedRng {
  readonly value: number;
  constructor(value: number) {
    this.value = value;
  }
  nextFloat(): number {
    return this.value;
  }
}

async function setup(pool: pg.Pool, bagItems = 0) {
  await migrate(pool);
  const store = new PostgresOwnership(pool);
  const character = await store.createCharacter({ name: `drop-${randomUUID()}`, bagItems });
  const session = await store.login(character.id, "s1");
  return { store, character, session };
}

test("postgres drop pipeline: misses, guarantee, claim and inventory placement", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  try {
    const { store, character, session } = await setup(pool);
    const pipeline = new PostgresDropPipeline(pool, new FixedRng(0.9));

    const first = await pipeline.attempt({ characterId: character.id, itemSlot: "weapon", requestId: "d1" });
    assert.equal(first.ok, true);
    assert.equal(first.result?.hit, false);
    assert.equal(first.result?.attempt, 1);
    assert.equal(first.result?.misses, 1);

    const second = await pipeline.attempt({ characterId: character.id, itemSlot: "weapon", requestId: "d2" });
    assert.equal(second.result?.hit, false);
    assert.equal(second.result?.attempt, 2);
    assert.equal(second.result?.guaranteedNext, true);
    assert.deepEqual(await pipeline.pity(character.id, "weapon"), { misses: 2, attempts: 2, guaranteedNext: true });

    const third = await pipeline.attempt({ characterId: character.id, itemSlot: "weapon", requestId: "d3" });
    assert.equal(third.result?.hit, true);
    assert.equal(third.result?.guaranteed, true);
    assert.ok(third.result?.itemId);
    assert.ok(third.result?.claimId);
    assert.deepEqual(await pipeline.pity(character.id, "weapon"), { misses: 0, attempts: 0, guaranteedNext: false });

    const replay = await pipeline.attempt({ characterId: character.id, itemSlot: "weapon", requestId: "d3" });
    assert.equal(replay.replayed, true);
    assert.equal(replay.result?.itemId, third.result?.itemId);
    const pending = await pool.query<any>(
      "select id, location from items where owner_id=$1 and location='pending'",
      [character.id],
    );
    assert.equal(pending.rowCount, 1);

    const conflict = await pipeline.attempt({ characterId: character.id, itemSlot: "armor", requestId: "d3" });
    assert.equal(conflict.error, "REQUEST_CONFLICT");

    const claim = await store.claim({
      characterId: character.id,
      sessionId: "s1",
      generation: session.generation,
      requestId: "claim-d3",
      expectedRevision: 0,
      configVersion: CONFIG_VERSION_FULL,
      sourceKey: "d3",
    });
    assert.equal(claim.ok, true);
    assert.equal(claim.result?.placed, 1);
    assert.equal(claim.result?.pending, 0);
    const placed = await pool.query<any>("select location, slot from items where id=$1", [third.result!.itemId]);
    assert.equal(placed.rows[0].location, "bag");
    assert.equal(Number(placed.rows[0].slot), 0);

    const armor = await pipeline.attempt({ characterId: character.id, itemSlot: "armor", requestId: "d4" });
    assert.equal(armor.result?.attempt, 1);
    assert.deepEqual(await pipeline.pity(character.id, "weapon"), { misses: 0, attempts: 0, guaranteedNext: false });

    await pool.query(
      "update pity_counters set attempts=3 where character_id=$1 and item_slot='weapon'",
      [character.id],
    );
    const exhausted = await pipeline.attempt({ characterId: character.id, itemSlot: "weapon", requestId: "d6" });
    assert.equal(exhausted.error, "ITEM_ATTEMPTS_EXHAUSTED");

    const ledger = await pool.query<any>(
      "select count(*)::int as count from ledger_entries where character_id=$1",
      [character.id],
    );
    assert.equal(ledger.rows[0].count, 0);
    const state = await store.reconcile(character.id);
    assert.equal(state.balanced, true);
    assert.deepEqual(state.balances, { coin_locked: 0, coin_open: 0, tp_locked: 0, tp_open: 0 });
  } finally {
    await pool.end();
  }
});

test("full bag keeps the dropped item pending after claim", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  try {
    const { store, character, session } = await setup(pool, 24);
    const pipeline = new PostgresDropPipeline(pool, new FixedRng(0.1));
    const drop = await pipeline.attempt({ characterId: character.id, itemSlot: "helm", requestId: "full-1" });
    assert.equal(drop.result?.hit, true);
    assert.equal(drop.result?.guaranteed, false);

    const claim = await store.claim({
      characterId: character.id,
      sessionId: "s1",
      generation: session.generation,
      requestId: "claim-full-1",
      expectedRevision: 0,
      configVersion: CONFIG_VERSION_FULL,
      sourceKey: "full-1",
    });
    assert.equal(claim.ok, true);
    assert.equal(claim.result?.placed, 0);
    assert.equal(claim.result?.pending, 1);
    const item = await pool.query<any>("select location from items where id=$1", [drop.result!.itemId]);
    assert.equal(item.rows[0].location, "pending");
  } finally {
    await pool.end();
  }
});

test("quest progress clamps at goal and flags completion", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  try {
    const { character } = await setup(pool);
    const pipeline = new PostgresDropPipeline(pool);
    const first = await pipeline.advanceQuest({ characterId: character.id, questId: "hunt-wolves", delta: 1, goal: 3 });
    assert.deepEqual(first, { questId: "hunt-wolves", progress: 1, goal: 3, state: "active" });
    const second = await pipeline.advanceQuest({ characterId: character.id, questId: "hunt-wolves", delta: 1, goal: 3 });
    assert.equal(second.progress, 2);
    assert.equal(second.state, "active");
    const done = await pipeline.advanceQuest({ characterId: character.id, questId: "hunt-wolves", delta: 5, goal: 3 });
    assert.deepEqual(done, { questId: "hunt-wolves", progress: 3, goal: 3, state: "completed" });
    const again = await pipeline.advanceQuest({ characterId: character.id, questId: "hunt-wolves", delta: 1, goal: 3 });
    assert.equal(again.progress, 3);
    assert.equal(again.state, "completed");
    await assert.rejects(
      () => pipeline.advanceQuest({ characterId: character.id, questId: "bad id", delta: 1, goal: 3 }),
      /INVALID_QUEST_ID/,
    );
    await assert.rejects(
      () => pipeline.advanceQuest({ characterId: character.id, questId: "q", delta: 0, goal: 3 }),
      /INVALID_QUEST_DELTA/,
    );
  } finally {
    await pool.end();
  }
});
