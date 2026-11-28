import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./helpers.ts";
import {
  OPCODE,
  decodePacket,
  encodeActionResult,
  encodeCastSkill,
  encodeCombatEvent,
  encodeDash,
  encodeMoveTo,
  encodePing,
  encodePong,
  encodeSnapshotDelta,
  encodeSnapshotFull,
  encodeTelegraphCancel,
  encodeTelegraphSpawn,
  encodeWelcome,
  type EntitySnapshot,
} from "../packages/shared/src/protocol/codec.ts";

const wire = fixture<any>("wire.v0.2.json");
const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString("hex");
const expected = (value: string) => value.replace(/\s+/g, "").toLowerCase();

function encodeFixture(item: any): Uint8Array {
  const i = item.inputs;
  switch (item.packet) {
    case "S2C_WELCOME":
      return encodeWelcome(i);
    case "C2S_MOVE_TO":
      return encodeMoveTo({ seq: i.seq, x: i.targetX, y: i.targetY, clientTickLow: i.clientTickLow });
    case "C2S_CAST_SKILL":
      return encodeCastSkill(i);
    case "C2S_DASH":
      return encodeDash(i);
    case "C2S_PING":
      return encodePing(i);
    case "S2C_TELEGRAPH_SPAWN":
      return encodeTelegraphSpawn(i);
    case "S2C_COMBAT_EVENT":
      return encodeCombatEvent(i);
    case "S2C_PONG":
      return encodePong(i);
    case "S2C_TELEGRAPH_CANCEL":
      return encodeTelegraphCancel(i);
    case "S2C_ACTION_RESULT":
      return encodeActionResult(i);
    case "S2C_SNAPSHOT_DELTA":
      return encodeSnapshotDelta({ serverTick: i.serverTick, ackSeq: i.ackSeq, lastResolvedMoveSeq: i.lastResolvedMoveSeq, entities: [i.entity] });
    default:
      throw new Error(`unhandled ${item.packet}`);
  }
}

test("encoder matches every approved byte fixture", () => {
  for (const item of wire.byteFixtures) {
    assert.equal(hex(encodeFixture(item)), expected(item.bytes), item.id);
  }
});

test("decoder reads every approved byte fixture", () => {
  for (const item of wire.byteFixtures) {
    const bytes = new Uint8Array(Buffer.from(item.bytes.replace(/\s+/g, ""), "hex"));
    const packet = decodePacket(bytes);
    if (packet.type === "SNAPSHOT_DELTA") {
      assert.equal(packet.serverTick, item.inputs.serverTick);
      assert.equal(packet.entities.length, item.inputs.entityCount);
      if (item.inputs.entity) {
        const entity = packet.entities[0];
        assert.equal(entity.entityId, item.inputs.entity.entityId);
        assert.equal(entity.x, item.inputs.entity.x);
        assert.equal(entity.y, item.inputs.entity.y);
        if (item.inputs.entity.phaseStartTick !== undefined) {
          assert.equal(entity.phaseStartTick, item.inputs.entity.phaseStartTick);
          assert.equal(entity.phaseDurationTicks, item.inputs.entity.phaseDurationTicks);
        }
      }
      continue;
    }
    for (const [key, value] of Object.entries(item.inputs)) {
      if (key === "version" && typeof value === "number") assert.equal((packet as any).version, value);
      else if (key in packet) assert.equal((packet as any)[key], value, `${item.id}.${key}`);
    }
  }
});

test("round-trip fixed packets", () => {
  const samples = [
    encodeMoveTo({ seq: 1, x: 10, y: 20, clientTickLow: 3 }),
    encodeCastSkill({ seq: 2, skillId: 1, aimQ: -1000, clientTickLow: 4 }),
    encodeDash({ seq: 3, dirQ: 500, clientTickLow: 5 }),
    encodePing({ clientTimeMs: 12.5 }),
    encodeWelcome({ version: 0x0201, selfId: 1, serverTick: 10, mapId: 1, x: 0, y: 0 }),
    encodeTelegraphSpawn({ castId: 1, startTick: 2, impactTick: 3, casterId: 4, skillId: 2, originX: 5, originY: 6, dirQ: 7 }),
    encodeCombatEvent({ serverTick: 1, castId: 2, attackerId: 3, targetId: 4, damage: 5, hitstunTicks: 6, chillTicks: 7 }),
    encodePong({ clientTimeMs: 8, serverTick: 9 }),
    encodeTelegraphCancel({ castId: 10, serverTick: 11 }),
    encodeActionResult({ seq: 12, resolutionTick: 13, outcome: 0 }),
  ];
  for (const bytes of samples) {
    const decoded = decodePacket(bytes);
    assert.ok(decoded.type);
  }
});

test("snapshot round-trips 50 mixed entities with deterministic bytes", () => {
  const entities = Array.from({ length: 50 }, (_, i): EntitySnapshot => {
    const fields = i === 0 ? 0x7ff : (i - 1) * 47;
    return {
      entityId: 300 + i,
      ...(fields & 1 ? { x: i, y: 4095 - i } : {}),
      ...(fields & 2 ? { dirQ: i - 25 } : {}),
      ...(fields & 4 ? { flags: i } : {}),
      ...(fields & 8 ? { hp: i, maxHp: 500 + i } : {}),
      ...(fields & 16 ? { stamina: i * 10 } : {}),
      ...(fields & 32 ? { skillId: i, phaseTicksLeft: 2 * i } : {}),
      ...(fields & 64 ? { despawn: true } : {}),
      ...(fields & 128 ? { mana: i * 20 } : {}),
      ...(fields & 256 ? { entityType: i % 3 } : {}),
      ...(fields & 512 ? { phaseStartTick: 70_000 + i } : {}),
      ...(fields & 1024 ? { phaseDurationTicks: 256 + i } : {}),
    };
  });
  const packet = { serverTick: 70_100, ackSeq: 70_001, lastResolvedMoveSeq: 70_000, entities };
  const delta = encodeSnapshotDelta(packet);
  assert.deepEqual(decodePacket(delta), { type: "SNAPSHOT_DELTA", ...packet });
  assert.deepEqual(encodeSnapshotDelta(packet), delta);

  const full = encodeSnapshotFull(packet);
  assert.equal(full[0], 0x17);
  assert.deepEqual(full.subarray(1), delta.subarray(1));
  assert.deepEqual(decodePacket(full), { type: "SNAPSHOT_FULL", ...packet });
});

test("codec rejects invalid coordinates and unknown opcode", () => {
  assert.throws(() => encodeMoveTo({ seq: 1, x: 4096, y: 0, clientTickLow: 0 }), /INVALID_COORD/);
  assert.throws(() => encodeMoveTo({ seq: 1, x: -1, y: 0, clientTickLow: 0 }), /INVALID_COORD/);
  assert.throws(() => decodePacket(new Uint8Array([OPCODE.MOVE_TO, 0])), /RangeError|OUT_OF_BOUNDS/);
  assert.throws(() => decodePacket(new Uint8Array([0xff])), /UNKNOWN_OPCODE/);
});
