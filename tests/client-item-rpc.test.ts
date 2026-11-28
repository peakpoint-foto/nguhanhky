import test from "node:test";
import assert from "node:assert/strict";
import {
  ITEM_SEQ_BASE,
  ItemRpcController,
  formatMessage,
  opcodeForKind,
  type ItemRpcSocket,
} from "../packages/client/src/item-rpc.ts";
import {
  OPCODE,
  decodePacket,
  encodeActionResult,
  encodeItemResult,
} from "../packages/shared/src/protocol/codec.ts";

const ITEM_ID = "123e4567-e89b-12d3-a456-426614174000";

class FakeSocket implements ItemRpcSocket {
  sent: Uint8Array[] = [];
  send(data: Uint8Array): void {
    this.sent.push(data);
  }
}

function result(seq: number, requestOpcode: number, ok: boolean, revision: number, payload: unknown): Uint8Array {
  return encodeItemResult({ seq, requestOpcode, ok, revision, payload: JSON.stringify(payload) });
}

test("client sends the four item RPC packets with the current revision", () => {
  const socket = new FakeSocket();
  const controller = new ItemRpcController(socket, ITEM_ID, 4);
  controller.previewReroll();
  controller.applyReroll({ affixIndex: 2, feeSource: "open" });
  controller.previewRepair({ expectedRevision: 9 });
  controller.applyRepair();
  assert.equal(socket.sent.length, 4);

  const decoded = socket.sent.map((bytes) => decodePacket(bytes));
  assert.deepEqual(decoded.map((packet) => packet.type), [
    "PREVIEW_REROLL",
    "APPLY_REROLL",
    "PREVIEW_REPAIR",
    "APPLY_REPAIR",
  ]);
  assert.deepEqual(decoded.map((packet) => packet.seq), [ITEM_SEQ_BASE + 1, ITEM_SEQ_BASE + 2, ITEM_SEQ_BASE + 3, ITEM_SEQ_BASE + 4]);
  const apply = decoded[1];
  if (apply.type !== "APPLY_REROLL") throw new Error("expected apply reroll");
  assert.equal(apply.itemId, ITEM_ID);
  assert.equal(apply.affixIndex, 2);
  assert.equal(apply.expectedRevision, 4);
  assert.equal(apply.feeSource, "open");
  const previewRepair = decoded[2];
  if (previewRepair.type !== "PREVIEW_REPAIR") throw new Error("expected preview repair");
  assert.equal(previewRepair.expectedRevision, 9);
  assert.equal(decoded[0].type === "PREVIEW_REROLL" ? decoded[0].feeSource : "", "locked");
  for (const [index, packet] of decoded.entries()) {
    assert.equal(opcodeForKind(packet.type as any), socket.sent[index][0]);
  }
});

test("ITEM_RESULT updates revision only on successful apply and formats preview", () => {
  const socket = new FakeSocket();
  const controller = new ItemRpcController(socket, ITEM_ID, 1);
  const previewSeq = controller.previewReroll();
  const state = controller.handle(result(previewSeq, OPCODE.PREVIEW_REROLL, true, 1, {
    validTypes: ["Def", "MaxHp"],
    price: { tp: 1, coin: 20 },
    revision: 1,
  }));
  assert.ok(state);
  assert.equal(state.ok, true);
  assert.equal(state.error, undefined);
  assert.equal(controller.revision, 1);
  assert.match(state.message, /Def, MaxHp/);
  assert.match(state.message, /1 TP \+ 20 coin/);

  const applySeq = controller.applyReroll();
  const applied = controller.handle(result(applySeq, OPCODE.APPLY_REROLL, true, 2, {
    type: "Def",
    value: 4,
    revision: 2,
  }));
  assert.ok(applied);
  assert.equal(applied.ok, true);
  assert.equal(controller.revision, 2);
  assert.match(applied.message, /Def \+4/);
});

test("rejected apply keeps revision and exposes the error", () => {
  const socket = new FakeSocket();
  const controller = new ItemRpcController(socket, ITEM_ID, 3);
  const seq = controller.applyReroll({ expectedRevision: 99 });
  const state = controller.handle(result(seq, OPCODE.APPLY_REROLL, false, 3, {
    error: "NOT_ENOUGH_FUNDS",
  }));
  assert.ok(state);
  assert.equal(state.ok, false);
  assert.equal(state.error, "NOT_ENOUGH_FUNDS");
  assert.equal(controller.revision, 3);
  assert.match(state.message, /NOT_ENOUGH_FUNDS/);
});

test("ACTION_RESULT correlates by seq and rejects without touching revision", () => {
  const socket = new FakeSocket();
  const controller = new ItemRpcController(socket, ITEM_ID, 5);
  const seq = controller.applyRepair();
  const rejected = controller.handle(encodeActionResult({ seq, resolutionTick: 10, outcome: 1 }));
  assert.ok(rejected);
  assert.equal(rejected.ok, false);
  assert.equal(controller.revision, 5);
  assert.match(rejected.message, /bị từ chối/);

  const unknown = controller.handle(encodeActionResult({ seq: seq + 10, resolutionTick: 11, outcome: 0 }));
  assert.equal(unknown, null);
});

test("out-of-order results map to the right request kind", () => {
  const socket = new FakeSocket();
  const controller = new ItemRpcController(socket, ITEM_ID, 0);
  const rerollSeq = controller.previewReroll();
  const repairSeq = controller.previewRepair();
  assert.notEqual(rerollSeq, repairSeq);

  const repair = controller.handle(result(repairSeq, OPCODE.PREVIEW_REPAIR, true, 0, {
    points: 60,
    cost: 0,
    free: true,
  }));
  assert.ok(repair);
  assert.equal(repair.kind, "PREVIEW_REPAIR");
  assert.match(repair.message, /miễn phí/);

  const reroll = controller.handle(result(rerollSeq, OPCODE.PREVIEW_REROLL, true, 0, {
    validTypes: ["Speed"],
    price: { tp: 2, coin: 40 },
  }));
  assert.ok(reroll);
  assert.equal(reroll.kind, "PREVIEW_REROLL");
});

test("malformed payload does not throw and message stays readable", () => {
  const socket = new FakeSocket();
  const controller = new ItemRpcController(socket, ITEM_ID, 0);
  const seq = controller.applyReroll();
  const bytes = encodeItemResult({
    seq,
    requestOpcode: OPCODE.APPLY_REROLL,
    ok: false,
    revision: 0,
    payload: "{not json",
  });
  const state = controller.handle(bytes);
  assert.ok(state);
  assert.equal(state.ok, false);
  assert.deepEqual(state.payload, {});
  assert.match(state.message, /lỗi: UNKNOWN/);
});

test("formatMessage covers every client action", () => {
  assert.match(formatMessage("APPLY_REPAIR", true, undefined, { durability: 100, cost: 60 }, 3), /bền 100 · phí 60/);
  assert.match(formatMessage("PREVIEW_REPAIR", true, undefined, { points: 10, cost: 10, free: false }, 2), /10 điểm/);
  assert.match(formatMessage(null, true, undefined, {}, 1), /item: ok/);
});

test("cast seq numbers cannot collide with item RPC replies", () => {
  const socket = new FakeSocket();
  const controller = new ItemRpcController(socket, ITEM_ID, 0);
  const itemSeq = controller.applyReroll();
  assert.ok(itemSeq >= ITEM_SEQ_BASE);
  assert.equal(controller.handle(encodeActionResult({ seq: 1, resolutionTick: 5, outcome: 0 })), null);
  const state = controller.handle(encodeActionResult({ seq: itemSeq, resolutionTick: 6, outcome: 0 }));
  assert.ok(state);
  assert.equal(state.ok, true);
});
