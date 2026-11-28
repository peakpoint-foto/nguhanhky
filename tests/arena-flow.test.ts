import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { migrate } from "../packages/server/src/migrate.ts";
import { PostgresOwnership } from "../packages/server/src/postgres-ownership.ts";
import { PostgresDropPipeline } from "../packages/server/src/postgres-drop.ts";
import { PostgresArena } from "../packages/server/src/postgres-arena.ts";
import { createInventoryServer } from "../packages/server/src/inventory-api.ts";
import { fixture } from "./helpers.ts";

const url = process.env.DATABASE_URL;
const enabled = Boolean(url);
const arenaFixture = fixture<any>("arena.v0.1.json");

test("W09 arena to claim to inventory matches the fixture and ledger invariants", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  const scenario = arenaFixture.scenarios.find((entry: any) => entry.id === "ARENA-WON-REWARD");
  assert.ok(scenario);
  let api: Awaited<ReturnType<typeof createInventoryServer>> | undefined;
  try {
    await migrate(pool);
    const store = new PostgresOwnership(pool);
    const character = await store.createCharacter({ name: `w09-${randomUUID()}`, bagItems: 0 });
    const session = await store.login(character.id, "s1");
    const arena = new PostgresArena(pool);
    const drops = new PostgresDropPipeline(pool);
    api = await createInventoryServer({ pool, store, drops });

    const started = await arena.start({ characterId: character.id, mode: "reward" });
    assert.equal(started.ok, true);
    const running = await arena.findRun(started.run!.id);
    assert.equal(running?.state, "RUNNING");
    assert.equal(running?.endedAt, undefined);

    const finished = await arena.finish({
      characterId: character.id,
      runId: started.run!.id,
      outcome: "WON",
      requestId: "w09-finish",
    });
    assert.equal(finished.ok, true);
    assert.equal(finished.result?.state, scenario.expected.runStateAfter);
    assert.equal(scenario.expected.rewardClaimCreated, 1);
    assert.ok(finished.result?.claimId);

    const claimRow = await pool.query<any>(
      "select status, coins_json, items_json from reward_claims where id=$1",
      [finished.result!.claimId],
    );
    assert.equal(claimRow.rows[0].status, "pending");
    assert.equal(Number(claimRow.rows[0].coins_json.coin_locked), 50);
    assert.equal(claimRow.rows[0].items_json.length, 1);

    const identity = new URLSearchParams({
      character: character.id,
      session: "s1",
      gen: String(session.generation),
    });
    const before = await inventory(api.port, identity);
    assert.equal(before.claims.length, 1);
    assert.equal(before.claims[0].sourceKey, started.run!.id);
    assert.equal(before.claims[0].coins, 50);
    assert.equal(before.claims[0].itemCount, 1);
    assert.equal(before.bag.length, 0);
    assert.equal(before.pendingItems, 1);
    assert.equal(before.firstArenaWin, true);
    assert.equal(before.pity.length, 0);

    const claimResponse = await fetch(`http://127.0.0.1:${api.port}/api/claim`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        characterId: character.id,
        sessionId: "s1",
        generation: session.generation,
        sourceKey: started.run!.id,
        expectedRevision: before.revision,
      }),
    });
    const claimBody = await claimResponse.json() as any;
    assert.equal(claimBody.ok, true);
    assert.equal(claimBody.result.placed, 1);
    assert.equal(claimBody.result.pending, 0);
    assert.equal(claimBody.result.coins, 50);

    const after = await inventory(api.port, identity);
    assert.equal(after.claims.length, 0);
    assert.equal(after.bag.length, 1);
    assert.equal(after.pendingItems, 0);
    assert.equal(after.bag[0].location, "bag");
    assert.equal(after.balances.coin_locked, 50);
    assert.equal(after.balances.tp_locked, 0);
    assert.equal(after.firstArenaWin, true);
    assert.equal(after.pity.length, 0);

    const characterRow = await pool.query<any>(
      "select coin_locked, tp_locked, first_arena_win from characters where id=$1",
      [character.id],
    );
    assert.equal(Number(characterRow.rows[0].coin_locked), 50);
    assert.equal(Number(characterRow.rows[0].tp_locked), 0);
    assert.equal(characterRow.rows[0].first_arena_win, true);

    const ledger = await pool.query<any>(
      "select asset, sum(delta)::bigint as total from ledger_entries where character_id=$1 group by asset",
      [character.id],
    );
    const totals = Object.fromEntries(ledger.rows.map((row) => [row.asset, Number(row.total)]));
    assert.equal(totals.coin_locked, 50);
    assert.equal(totals.coin_open ?? 0, 0);
    assert.equal(totals.tp_locked ?? 0, 0);
    assert.equal(totals.tp_open ?? 0, 0);

    const runRow = await pool.query<any>("select state, ended_at from arena_runs where id=$1", [started.run!.id]);
    assert.equal(runRow.rows[0].state, "WON");
    assert.ok(runRow.rows[0].ended_at);
    const claimAfter = await pool.query<any>("select status from reward_claims where id=$1", [finished.result!.claimId]);
    assert.equal(claimAfter.rows[0].status, "claimed");
  } finally {
    if (api) await api.close();
    await pool.end();
  }
});

async function inventory(port: number, query: URLSearchParams): Promise<any> {
  const response = await fetch(`http://127.0.0.1:${port}/api/inventory?${query}`);
  const body = await response.json() as any;
  assert.equal(body.ok, true);
  return body;
}
