import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import WebSocket from "ws";
import pg from "pg";
import { GameGateway } from "../packages/server/src/gateway.ts";
import { migrate } from "../packages/server/src/migrate.ts";
import { PostgresOwnership } from "../packages/server/src/postgres-ownership.ts";
import { CONFIG_VERSION_FULL } from "../packages/shared/src/content/index.ts";
import {
  OPCODE,
  decodePacket,
  encodeItemRpc,
  type ItemRpc,
  type Packet,
  type Welcome,
} from "../packages/shared/src/protocol/codec.ts";

const url = process.env.DATABASE_URL;
const enabled = Boolean(url);

function connect(port: number): Promise<{ socket: WebSocket; welcome: Welcome }> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}`);
    socket.once("message", (data) => {
      const packet = decodePacket(new Uint8Array(data as Buffer));
      if (packet.type !== "WELCOME") reject(new Error("expected WELCOME"));
      else resolve({ socket, welcome: packet });
    });
    socket.once("error", reject);
  });
}

function nextPacket(socket: WebSocket, type: string, timeoutMs = 2000): Promise<Packet> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout ${type}`)), timeoutMs);
    const handler = (data: Buffer) => {
      const packet = decodePacket(new Uint8Array(data));
      if (packet.type === type) {
        clearTimeout(timer);
        socket.off("message", handler);
        resolve(packet);
      }
    };
    socket.on("message", handler);
  });
}

async function call(socket: WebSocket, packet: Omit<ItemRpc, "type"> & { type: ItemRpc["type"] }) {
  const resultPromise = nextPacket(socket, "ITEM_RESULT");
  const actionPromise = nextPacket(socket, "ACTION_RESULT");
  socket.send(encodeItemRpc(packet));
  const [result, action] = await Promise.all([resultPromise, actionPromise]);
  if (result.type !== "ITEM_RESULT" || action.type !== "ACTION_RESULT") throw new Error("unexpected packet types");
  return {
    ok: result.ok,
    revision: result.revision,
    requestOpcode: result.requestOpcode,
    payload: JSON.parse(result.payload),
    outcome: action.outcome,
  };
}

async function setup(pool: pg.Pool) {
  await migrate(pool);
  const store = new PostgresOwnership(pool);
  const character = await store.createCharacter({ name: `gw-rpc-${randomUUID()}`, bagItems: 1 });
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
  for (const [asset, delta] of [["tp_locked", 10], ["coin_locked", 100]] as const) {
    await pool.query(
      `insert into ledger_entries(character_id, kind, asset, delta, source, sink, ref_operation_id, revision)
       values($1,'grant',$2,$3,'admin','grant',$4,0)`,
      [character.id, asset, delta, grant.rows[0].id],
    );
  }
  await pool.query("update characters set tp_locked=10, coin_locked=100 where id=$1", [character.id]);
  const session = await store.login(character.id, "s1");
  return { store, character, itemId, session };
}

async function balances(pool: pg.Pool, characterId: string) {
  const row = await pool.query<any>(
    "select tp_locked, coin_locked, revision, reroll_count from characters where id=$1",
    [characterId],
  );
  return {
    tp: Number(row.rows[0].tp_locked),
    coin: Number(row.rows[0].coin_locked),
    revision: Number(row.rows[0].revision),
    rerolls: Number(row.rows[0].reroll_count),
  };
}

test("gateway runs preview, apply, retry, repair and rejects without side effects", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  const gateway = new GameGateway();
  let socket: WebSocket | undefined;
  let other: WebSocket | undefined;
  try {
    const { store, character, itemId, session } = await setup(pool);
    const port = await gateway.start(0, { autoTick: false });
    const a = await connect(port);
    socket = a.socket;
    gateway.bindCharacter(a.welcome.selfId, {
      store,
      characterId: character.id,
      sessionId: "s1",
      generation: session.generation,
    });

    const preview = await call(a.socket, {
      type: "PREVIEW_REROLL",
      seq: 1,
      itemId,
      affixIndex: 0,
      expectedRevision: 0,
      feeSource: "locked",
    });
    assert.equal(preview.ok, true);
    assert.equal(preview.outcome, 0);
    assert.equal(preview.requestOpcode, OPCODE.PREVIEW_REROLL);
    assert.equal(preview.payload.validTypes.includes("Atk"), false);
    assert.deepEqual(preview.payload.price, { tp: 1, coin: 20 });
    assert.equal(preview.payload.currencyOptions.locked, true);

    const applied = await call(a.socket, {
      type: "APPLY_REROLL",
      seq: 2,
      itemId,
      affixIndex: 0,
      expectedRevision: 0,
      feeSource: "locked",
    });
    assert.equal(applied.ok, true);
    assert.equal(applied.requestOpcode, OPCODE.APPLY_REROLL);
    assert.notEqual(applied.payload.type, "Atk");
    assert.equal(applied.payload.revision, 1);
    assert.deepEqual(await balances(pool, character.id), { tp: 9, coin: 80, revision: 1, rerolls: 1 });

    const retry = await call(a.socket, {
      type: "APPLY_REROLL",
      seq: 2,
      itemId,
      affixIndex: 0,
      expectedRevision: 0,
      feeSource: "locked",
    });
    assert.equal(retry.ok, true);
    assert.equal(retry.payload.replayed, true);
    assert.deepEqual(await balances(pool, character.id), { tp: 9, coin: 80, revision: 1, rerolls: 1 });

    const repairPreview = await call(a.socket, {
      type: "PREVIEW_REPAIR",
      seq: 3,
      itemId,
      affixIndex: 0,
      expectedRevision: 1,
      feeSource: "locked",
    });
    assert.equal(repairPreview.ok, true);
    assert.equal(repairPreview.payload.cost, 0);
    assert.equal(repairPreview.payload.free, true);

    const repaired = await call(a.socket, {
      type: "APPLY_REPAIR",
      seq: 4,
      itemId,
      affixIndex: 0,
      expectedRevision: 1,
      feeSource: "locked",
    });
    assert.equal(repaired.ok, true);
    assert.equal(repaired.payload.cost, 0);
    assert.equal(repaired.revision, 2);
    const durability = await pool.query<any>("select durability from items where id=$1", [itemId]);
    assert.equal(Number(durability.rows[0].durability), 100);

    await pool.query("update characters set first_arena_win=true where id=$1", [character.id]);
    await pool.query("update items set durability=40 where id=$1", [itemId]);
    const paidPreview = await call(a.socket, {
      type: "PREVIEW_REPAIR",
      seq: 5,
      itemId,
      affixIndex: 0,
      expectedRevision: 2,
      feeSource: "locked",
    });
    assert.equal(paidPreview.payload.cost, 60);
    assert.equal(paidPreview.payload.free, false);

    const paid = await call(a.socket, {
      type: "APPLY_REPAIR",
      seq: 6,
      itemId,
      affixIndex: 0,
      expectedRevision: 2,
      feeSource: "locked",
    });
    assert.equal(paid.ok, true);
    assert.equal(paid.revision, 3);
    assert.deepEqual(await balances(pool, character.id), { tp: 9, coin: 20, revision: 3, rerolls: 1 });

    await pool.query("update characters set tp_locked=0 where id=$1", [character.id]);
    const poor = await call(a.socket, {
      type: "APPLY_REROLL",
      seq: 7,
      itemId,
      affixIndex: 0,
      expectedRevision: 3,
      feeSource: "locked",
    });
    assert.equal(poor.ok, false);
    assert.equal(poor.outcome, 1);
    assert.equal(poor.payload.error, "NOT_ENOUGH_FUNDS");
    assert.deepEqual(await balances(pool, character.id), { tp: 0, coin: 20, revision: 3, rerolls: 1 });

    const stale = await call(a.socket, {
      type: "APPLY_REROLL",
      seq: 8,
      itemId,
      affixIndex: 0,
      expectedRevision: 99,
      feeSource: "locked",
    });
    assert.equal(stale.ok, false);
    assert.equal(stale.payload.error, "REVISION_MISMATCH");

    const unbound = await connect(port);
    other = unbound.socket;
    const denied = await call(unbound.socket, {
      type: "PREVIEW_REROLL",
      seq: 1,
      itemId,
      affixIndex: 0,
      expectedRevision: 0,
      feeSource: "locked",
    });
    assert.equal(denied.ok, false);
    assert.equal(denied.payload.error, "CHARACTER_NOT_BOUND");
    assert.equal(denied.outcome, 1);
  } finally {
    socket?.close();
    other?.close();
    await gateway.stop();
    await pool.end();
  }
});

test("item rpc packet round-trips through the codec", () => {
  const packet = {
    type: "APPLY_REROLL" as const,
    seq: 0xdeadbeef,
    itemId: "123e4567-e89b-12d3-a456-426614174000",
    affixIndex: 2,
    expectedRevision: 7,
    feeSource: "open" as const,
  };
  const decoded = decodePacket(encodeItemRpc(packet));
  assert.deepEqual(decoded, packet);
  assert.throws(() => encodeItemRpc({ ...packet, itemId: "short" }), /INVALID_ITEM_ID/);
});
