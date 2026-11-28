import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import pg from "pg";
import { DROP, FIRST_WIN, REROLL } from "../packages/shared/src/content/index.ts";
import {
  EXPECTED_ITEMS_PER_ATTEMPT,
  expectedAttemptsPerItem,
  firstWinAffordable,
  pityNextGuaranteed,
  rerollPrice,
} from "../packages/shared/src/rules/economy.ts";
import { migrate } from "../packages/server/src/migrate.ts";
import { PostgresOwnership } from "../packages/server/src/postgres-ownership.ts";
import { CONFIG_VERSION_FULL } from "../packages/shared/src/content/index.ts";
import { fixture } from "./helpers.ts";

const url = process.env.DATABASE_URL;
const enabled = Boolean(url);
const economy = fixture<any>("economy.v0.1.json");
const rerollFixture = fixture<any>("reroll.v0.1.json");

test("T-ECON reroll prices match fixtures and clamp at the cap", () => {
  for (const item of rerollFixture.prices) {
    assert.deepEqual(rerollPrice(item.rerollCount), { tp: item.tp, coin: item.coin }, `fixture ${item.rerollCount}`);
  }
  assert.deepEqual(rerollPrice(1), economy.firstReroll.price);
  assert.deepEqual(rerollPrice(1), { tp: 1, coin: 20 });
  assert.deepEqual(rerollPrice(0), { tp: 1, coin: 20 });
  assert.deepEqual(rerollPrice(15), { tp: 8, coin: 160 });
  assert.deepEqual(rerollPrice(16), { tp: 8, coin: 160 });
  assert.deepEqual(rerollPrice(999), { tp: REROLL.tpMax, coin: REROLL.coinMax });
  let previous = rerollPrice(1);
  for (let turn = 2; turn <= 20; turn += 1) {
    const price = rerollPrice(turn);
    assert.ok(price.tp >= previous.tp);
    assert.ok(price.coin >= previous.coin);
    assert.ok(price.tp >= 0 && price.coin >= 0);
    previous = price;
  }
  assert.equal(economy.hardChecks.some((check: any) => check.id === "ECON-FIRST-WIN-FEE"), true);
});

test("T-ECON guiding route stays affordable and loot model matches fixture", () => {
  assert.equal(firstWinAffordable(), true);
  const reward = economy.firstReroll.firstWinReward;
  assert.equal(reward.tp, FIRST_WIN.tpFromSalvage);
  assert.equal(reward.coin, FIRST_WIN.coin);
  assert.deepEqual(
    { tp: reward.tp - rerollPrice(1).tp, coin: reward.coin - rerollPrice(1).coin },
    economy.firstReroll.surplusAfterReroll,
  );
  assert.equal(EXPECTED_ITEMS_PER_ATTEMPT, 4 / 7);
  assert.equal(expectedAttemptsPerItem(), economy.lootModel.expectedAttemptsPerItem);
  assert.equal(DROP.maxAttemptsPerItem, 3);
  assert.equal(DROP.guaranteeAfterMisses, economy.lootModel.guaranteeAfterMisses);
  assert.equal(pityNextGuaranteed(0), false);
  assert.equal(pityNextGuaranteed(1), false);
  assert.equal(pityNextGuaranteed(2), true);
  for (const item of economy.pity.cases) {
    const guaranteed = item.attemptResults.includes("guaranteed") || item.attemptResults.includes("hit");
    assert.equal(guaranteed, item.expectedDrop, item.id);
  }
});

async function setup(pool: pg.Pool) {
  const store = new PostgresOwnership(pool);
  const character = await store.createCharacter({ name: `econ-${randomUUID()}`, bagItems: 1 });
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
  const grant = await pool.query<{ id: string }>(
    "insert into operations(id, character_id, request_id, content_hash, result_json, revision) values(gen_random_uuid(),$1,'grant','grant','{}'::jsonb,0) returning id",
    [character.id],
  );
  for (const [asset, delta] of [["tp_locked", 10], ["coin_locked", 200]] as const) {
    await pool.query(
      `insert into ledger_entries(character_id, kind, asset, delta, source, sink, ref_operation_id, revision)
       values($1,'grant',$2,$3,'admin','grant',$4,0)`,
      [character.id, asset, delta, grant.rows[0].id],
    );
  }
  await pool.query("update characters set tp_locked=10, coin_locked=200 where id=$1", [character.id]);
  const session = await store.login(character.id, "s1");
  return { store, character, itemId, session };
}

async function ledger(pool: pg.Pool, characterId: string) {
  const rows = await pool.query<any>(
    `select kind, asset, delta, source, sink, revision
       from ledger_entries where character_id = $1
      order by revision asc, asset asc, kind asc`,
    [characterId],
  );
  return rows.rows.map((row) => ({
    kind: row.kind,
    asset: row.asset,
    delta: Number(row.delta),
    source: row.source,
    sink: row.sink,
    revision: Number(row.revision),
  }));
}

function digest(rows: Array<Record<string, unknown>>): string {
  return createHash("sha256").update(JSON.stringify(rows)).digest("hex");
}

const GOLDEN_LEDGER = {
  digest: "0aad8620f51a4cfe218a5f7d6c57ba357699d8554e75d06e7cb4dce8d22a2113",
  balanceDigest: "d8d8c07a04f1d9607022ce8e937614c9051002799f1f14eedcdc84994925186d",
};

test("T-ECON Postgres ledger: fees once, no debit on fail, reconciled and hashed", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  try {
    await migrate(pool);
    const { store, character, itemId, session } = await setup(pool);
    const base = {
      characterId: character.id,
      sessionId: "s1",
      generation: session.generation,
      itemId,
      affixIndex: 0,
      configVersion: CONFIG_VERSION_FULL,
      feeSource: "locked" as const,
    };

    const applied = await store.applyReroll({ ...base, requestId: "econ-reroll-1", expectedRevision: 0 });
    assert.equal(applied.ok, true);
    assert.equal(applied.revision, 1);

    const appliedRows = await ledger(pool, character.id);
    assert.equal(appliedRows.length, 4);
    assert.deepEqual(appliedRows.filter((row) => row.kind === "reroll"), [
      { kind: "reroll", asset: "coin_locked", delta: -20, source: "reroll", sink: "fee", revision: 1 },
      { kind: "reroll", asset: "tp_locked", delta: -1, source: "reroll", sink: "fee", revision: 1 },
    ]);

    const retry = await store.applyReroll({ ...base, requestId: "econ-reroll-1", expectedRevision: 0 });
    assert.equal(retry.replayed, true);
    assert.deepEqual(await ledger(pool, character.id), appliedRows);

    const stale = await store.applyReroll({ ...base, requestId: "econ-reroll-stale", expectedRevision: 99 });
    assert.equal(stale.error, "REVISION_MISMATCH");
    const poor = await store.applyReroll({
      ...base,
      requestId: "econ-reroll-poor",
      expectedRevision: 1,
      feeSource: "open",
    });
    assert.equal(poor.error, "NOT_ENOUGH_FUNDS");
    const blocked = await store.applyReroll({ ...base, requestId: "econ-reroll-blocked", expectedRevision: 1 });
    assert.equal(blocked.ok, true);
    assert.equal(blocked.revision, 2);
    assert.equal((await ledger(pool, character.id)).length, 6);

    await pool.query("update items set durability=40 where id=$1", [itemId]);
    const freePreview = await store.previewRepair({
      characterId: character.id,
      sessionId: "s1",
      generation: session.generation,
      itemId,
      affixIndex: 0,
      expectedRevision: 2,
      configVersion: CONFIG_VERSION_FULL,
    });
    assert.equal(freePreview.preview?.cost, 0);
    const freeRepair = await store.applyRepair({ ...base, requestId: "econ-repair-free", expectedRevision: 2 });
    assert.equal(freeRepair.ok, true);
    assert.equal(freeRepair.result?.cost, 0);
    assert.equal((await ledger(pool, character.id)).length, 6);

    await pool.query("update characters set first_arena_win=true where id=$1", [character.id]);
    await pool.query("update items set durability=40 where id=$1", [itemId]);
    const paidRepair = await store.applyRepair({ ...base, requestId: "econ-repair-paid", expectedRevision: 3 });
    assert.equal(paidRepair.ok, true);
    assert.equal(paidRepair.result?.cost, 60);
    assert.equal(paidRepair.revision, 4);

    const finalRows = await ledger(pool, character.id);
    assert.equal(finalRows.length, 7);
    assert.deepEqual(finalRows.at(-1), {
      kind: "repair",
      asset: "coin_locked",
      delta: -60,
      source: "repair",
      sink: "fee",
      revision: 4,
    });

    const state = await store.reconcile(character.id);
    assert.equal(state.balances.tp_locked, 8);
    assert.equal(state.balances.coin_locked, 90);
    assert.equal(state.balanced, true);
    for (const value of Object.values(state.balances)) assert.ok(value >= 0);
    for (const value of Object.values(state.ledger)) assert.ok(value >= 0);

    const rerollFees = finalRows.filter((row) => row.kind === "reroll");
    assert.equal(rerollFees.filter((row) => row.asset === "tp_locked").length, 2);
    assert.equal(rerollFees.filter((row) => row.asset === "coin_locked").length, 2);
    assert.equal(finalRows.filter((row) => row.kind === "repair").length, 1);

    assert.equal(digest(finalRows), GOLDEN_LEDGER.digest);
    assert.equal(digest([state.balances]), GOLDEN_LEDGER.balanceDigest);
  } finally {
    await pool.end();
  }
});
