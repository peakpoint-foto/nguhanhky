import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { migrate } from "../packages/server/src/migrate.ts";
import { PostgresOwnership } from "../packages/server/src/postgres-ownership.ts";
import { PostgresArena } from "../packages/server/src/postgres-arena.ts";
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

async function setup(pool: pg.Pool) {
  await migrate(pool);
  const store = new PostgresOwnership(pool);
  const character = await store.createCharacter({ name: `arena-${randomUUID()}`, bagItems: 0 });
  const session = await store.login(character.id, "s1");
  return { store, character, session };
}

test("arena start enforces one RUNNING and concurrency", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  try {
    const { character } = await setup(pool);
    const arena = new PostgresArena(pool, new FixedRng(0.5));
    const started = await arena.start({ characterId: character.id, mode: "reward" });
    assert.equal(started.ok, true);
    assert.equal(started.run?.state, "RUNNING");
    assert.equal(started.run?.endedAt, undefined);

    const again = await arena.start({ characterId: character.id, mode: "reward" });
    assert.equal(again.error, "RUN_ALREADY_RUNNING");

    const other = await setup(pool);
    const [a, b] = await Promise.all([
      arena.start({ characterId: other.character.id, mode: "reward" }),
      arena.start({ characterId: other.character.id, mode: "reward" }),
    ]);
    assert.equal([a, b].filter((result) => result.ok).length, 1);
    assert.equal([a, b].filter((result) => result.error === "RUN_ALREADY_RUNNING").length, 1);
  } finally {
    await pool.end();
  }
});

test("winner reward claim commits in the same transaction and replays safely", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  try {
    const { store, character, session } = await setup(pool);
    const arena = new PostgresArena(pool, new FixedRng(0.5));
    const started = await arena.start({ characterId: character.id, mode: "reward" });
    const runId = started.run!.id;

    const finished = await arena.finish({ characterId: character.id, runId, outcome: "WON", requestId: "finish-1" });
    assert.equal(finished.ok, true);
    assert.equal(finished.result?.state, "WON");
    assert.equal(finished.result?.coinsLocked, 50);
    assert.equal(finished.result?.itemIds.length, 1);
    assert.ok(finished.result?.claimId);

    const run = await arena.findRun(runId);
    assert.equal(run?.state, "WON");
    assert.ok(run?.endedAt);
    const flag = await pool.query<any>("select first_arena_win from characters where id=$1", [character.id]);
    assert.equal(flag.rows[0].first_arena_win, true);

    const replay = await arena.finish({ characterId: character.id, runId, outcome: "WON", requestId: "finish-1" });
    assert.equal(replay.replayed, true);
    assert.equal(replay.result?.claimId, finished.result?.claimId);
    const claims = await pool.query<any>("select count(*)::int as count from reward_claims where character_id=$1", [character.id]);
    assert.equal(claims.rows[0].count, 1);
    const items = await pool.query<any>("select count(*)::int as count from items where owner_id=$1", [character.id]);
    assert.equal(items.rows[0].count, 1);

    const claim = await store.claim({
      characterId: character.id,
      sessionId: "s1",
      generation: session.generation,
      requestId: "claim-finish-1",
      expectedRevision: 0,
      configVersion: CONFIG_VERSION_FULL,
      sourceKey: runId,
    });
    assert.equal(claim.ok, true);
    assert.equal(claim.result?.coins, 50);
    assert.equal(claim.result?.placed, 1);
    const balances = await pool.query<any>("select coin_locked from characters where id=$1", [character.id]);
    assert.equal(Number(balances.rows[0].coin_locked), 50);

    const second = await arena.finish({ characterId: character.id, runId, outcome: "WON", requestId: "finish-2" });
    assert.equal(second.ok, true);
    assert.equal(second.replayed, true);
    assert.equal(second.result?.claimId, finished.result?.claimId);
    const third = await arena.finish({ characterId: character.id, runId, outcome: "LOST", requestId: "finish-3" });
    assert.equal(third.error, "RUN_NOT_RUNNING");
    const conflict = await arena.finish({ characterId: character.id, runId, outcome: "LOST", requestId: "finish-1" });
    assert.equal(conflict.error, "REQUEST_CONFLICT");

    const next = await arena.start({ characterId: character.id, mode: "reward" });
    assert.equal(next.ok, true);
  } finally {
    await pool.end();
  }
});

test("loss, abandon and control never create claims", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  try {
    const arena = new PostgresArena(pool, new FixedRng(0.9));

    const loss = await setup(pool);
    const lossRun = await arena.start({ characterId: loss.character.id, mode: "reward" });
    const lost = await arena.finish({ characterId: loss.character.id, runId: lossRun.run!.id, outcome: "LOST", requestId: "loss-1" });
    assert.equal(lost.result?.state, "LOST");
    assert.equal(lost.result?.claimId, undefined);
    assert.equal(await claimCount(pool, loss.character.id), 0);
    const lossFlag = await pool.query<any>("select first_arena_win from characters where id=$1", [loss.character.id]);
    assert.equal(lossFlag.rows[0].first_arena_win, false);

    const giveup = await setup(pool);
    const abandonRun = await arena.start({ characterId: giveup.character.id, mode: "reward" });
    const abandoned = await arena.finish({ characterId: giveup.character.id, runId: abandonRun.run!.id, outcome: "ABANDONED", requestId: "abandon-1" });
    assert.equal(abandoned.result?.state, "ABANDONED");
    assert.equal(await claimCount(pool, giveup.character.id), 0);

    const control = await setup(pool);
    const controlRun = await arena.start({ characterId: control.character.id, mode: "control" });
    const won = await arena.finish({ characterId: control.character.id, runId: controlRun.run!.id, outcome: "WON", requestId: "control-1" });
    assert.equal(won.result?.state, "WON");
    assert.equal(won.result?.claimId, undefined);
    assert.equal(await claimCount(pool, control.character.id), 0);
  } finally {
    await pool.end();
  }
});

test("finish checks ownership and abandonRunning clears orphans", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  try {
    const arena = new PostgresArena(pool, new FixedRng(0.5));
    const owner = await setup(pool);
    const thief = await setup(pool);
    const started = await arena.start({ characterId: owner.character.id, mode: "reward" });
    const denied = await arena.finish({
      characterId: thief.character.id,
      runId: started.run!.id,
      outcome: "WON",
      requestId: "steal-1",
    });
    assert.equal(denied.error, "RUN_NOT_OWNED");

    const orphan = await arena.start({ characterId: thief.character.id, mode: "reward" });
    const abandoned = (await arena.abandonRunning(owner.character.id)) + (await arena.abandonRunning(thief.character.id));
    assert.equal(abandoned, 2);
    const ownerRun = await arena.findRun(started.run!.id);
    const orphanRun = await arena.findRun(orphan.run!.id);
    assert.equal(ownerRun?.state, "ABANDONED");
    assert.equal(orphanRun?.state, "ABANDONED");
    assert.equal(await claimCount(pool, owner.character.id), 0);
  } finally {
    await pool.end();
  }
});

async function claimCount(pool: pg.Pool, characterId: string): Promise<number> {
  const row = await pool.query<any>("select count(*)::int as count from reward_claims where character_id=$1", [characterId]);
  return row.rows[0].count;
}

test("first win reward only once and pity is untouched by it", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  try {
    const { character } = await setup(pool);
    const arena = new PostgresArena(pool, new FixedRng(0.9));
    const first = await arena.start({ characterId: character.id, mode: "reward" });
    const firstFinish = await arena.finish({ characterId: character.id, runId: first.run!.id, outcome: "WON", requestId: "win-1" });
    assert.equal(firstFinish.result?.coinsLocked, 50);
    assert.equal(firstFinish.result?.itemIds.length, 1);
    const pityAfterFirst = await pool.query<any>("select count(*)::int as count from pity_counters where character_id=$1", [character.id]);
    assert.equal(pityAfterFirst.rows[0].count, 0);

    const second = await arena.start({ characterId: character.id, mode: "reward" });
    const secondFinish = await arena.finish({ characterId: character.id, runId: second.run!.id, outcome: "WON", requestId: "win-2" });
    assert.equal(secondFinish.result?.coinsLocked, 0);
    const flag = await pool.query<any>("select first_arena_win from characters where id=$1", [character.id]);
    assert.equal(flag.rows[0].first_arena_win, true);
    assert.equal(await claimCount(pool, character.id), 2);
  } finally {
    await pool.end();
  }
});

test("later wins honour pity and control never touches pity", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  try {
    const { character } = await setup(pool);
    const arena = new PostgresArena(pool, new FixedRng(0.9));
    const first = await arena.start({ characterId: character.id, mode: "reward" });
    await arena.finish({ characterId: character.id, runId: first.run!.id, outcome: "WON", requestId: "pity-win-1" });

    for (const slot of ["weapon", "armor", "helm", "amulet", "heart_mirror"]) {
      await pool.query(
        `insert into pity_counters(character_id, item_slot, misses, guaranteed_next, attempts)
         values($1,$2,2,true,2)
         on conflict (character_id,item_slot) do update set misses=2, guaranteed_next=true, attempts=2`,
        [character.id, slot],
      );
    }
    const second = await arena.start({ characterId: character.id, mode: "reward" });
    const finished = await arena.finish({ characterId: character.id, runId: second.run!.id, outcome: "WON", requestId: "pity-win-2" });
    assert.equal(finished.result?.itemIds.length, 1);
    const chosen = await pool.query<any>(
      "select roll_json->>'slot' as slot from reward_claims where character_id=$1 and source_key=$2",
      [character.id, second.run!.id],
    );
    const chosenSlot = chosen.rows[0].slot;
    const pity = await pool.query<any>(
      "select misses, guaranteed_next, attempts from pity_counters where character_id=$1 and item_slot=$2",
      [character.id, chosenSlot],
    );
    assert.equal(Number(pity.rows[0].misses), 0);
    assert.equal(pity.rows[0].guaranteed_next, false);
    assert.equal(Number(pity.rows[0].attempts), 0);

    const control = await setup(pool);
    const controlRun = await arena.start({ characterId: control.character.id, mode: "control" });
    await arena.finish({ characterId: control.character.id, runId: controlRun.run!.id, outcome: "WON", requestId: "control-pity" });
    const controlPity = await pool.query<any>("select count(*)::int as count from pity_counters where character_id=$1", [control.character.id]);
    assert.equal(controlPity.rows[0].count, 0);
  } finally {
    await pool.end();
  }
});

test("adjudicated win keeps its claim through an abandon sweep", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  try {
    const { store, character, session } = await setup(pool);
    const arena = new PostgresArena(pool, new FixedRng(0.5));
    const started = await arena.start({ characterId: character.id, mode: "reward" });
    const finished = await arena.finish({ characterId: character.id, runId: started.run!.id, outcome: "WON", requestId: "win-before-abandon" });
    assert.ok(finished.result?.claimId);

    await arena.abandonRunning(character.id);
    const run = await arena.findRun(started.run!.id);
    assert.equal(run?.state, "WON");
    assert.equal(await claimCount(pool, character.id), 1);

    const claim = await store.claim({
      characterId: character.id,
      sessionId: "s1",
      generation: session.generation,
      requestId: "claim-after-abandon",
      expectedRevision: 0,
      configVersion: CONFIG_VERSION_FULL,
      sourceKey: started.run!.id,
    });
    assert.equal(claim.ok, true);
    assert.equal(claim.result?.placed, 1);
  } finally {
    await pool.end();
  }
});
