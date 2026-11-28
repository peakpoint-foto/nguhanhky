import test from "node:test";
import assert from "node:assert/strict";
import WebSocket from "ws";
import { GameGateway } from "../packages/server/src/gateway.ts";
import {
  decodePacket,
  encodeCastSkill,
  encodeMoveTo,
  type Packet,
  type Welcome,
} from "../packages/shared/src/protocol/codec.ts";

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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

function nextPacket(socket: WebSocket, type: string, timeoutMs = 1000): Promise<Packet> {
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

test("two clients connect, move and hit the dummy", async () => {
  const gateway = new GameGateway();
  const port = await gateway.start(0, { autoTick: false });
  const a = await connect(port);
  const b = await connect(port);
  try {
  assert.equal(a.welcome.version, 0x0201);
  assert.notEqual(a.welcome.selfId, b.welcome.selfId);

  const snapshotPromise = nextPacket(a.socket, "SNAPSHOT_DELTA");
  a.socket.send(encodeMoveTo({ seq: 1, x: 2100, y: 2048, clientTickLow: 0 }));
  await delay(20);
  gateway.step();
  const snapshot = await snapshotPromise;
  if (snapshot.type !== "SNAPSHOT_DELTA") throw new Error("expected snapshot");
  const self = snapshot.entities.find((entity) => entity.entityId === a.welcome.selfId);
  assert.ok(self);
  assert.ok((self.x ?? 0) > 2048);
  assert.equal(b.welcome.selfId, 2);

  const eventPromise = nextPacket(a.socket, "COMBAT_EVENT");
  const actionPromise = nextPacket(a.socket, "ACTION_RESULT");
  a.socket.send(encodeCastSkill({ seq: 2, skillId: 1, aimQ: 0, clientTickLow: 0 }));
  await actionPromise;
  gateway.step();
  gateway.step();
  gateway.step();
  const event = await eventPromise;
  if (event.type !== "COMBAT_EVENT") throw new Error("expected combat event");
  assert.equal(event.damage, 48);
  assert.equal(event.targetId, 1000);

  await delay(20);
  a.socket.close();
  b.socket.close();
  } finally {
    await gateway.stop();
  }
});

test("action result reports rejected cast", async () => {
  const gateway = new GameGateway();
  const port = await gateway.start(0, { autoTick: false });
  const a = await connect(port);
  try {
    const resultPromise = nextPacket(a.socket, "ACTION_RESULT");
    a.socket.send(encodeCastSkill({ seq: 1, skillId: 99, aimQ: 0, clientTickLow: 0 }));
    const result = await resultPromise;
    if (result.type !== "ACTION_RESULT") throw new Error("expected result");
    assert.equal(result.outcome, 1);
    a.socket.close();
  } finally {
    await gateway.stop();
  }
});

test("vitals regen runs inside gateway ticks", async () => {
  const gateway = new GameGateway();
  const port = await gateway.start(0, { autoTick: false });
  const a = await connect(port);
  try {
    const id = String(a.welcome.selfId);
    const vitals = gateway.vitals.states.get(id)!;
    vitals.hp = 100;
    vitals.mana = 50;
    gateway.vitals.markCombat(id, 0);
    for (let tick = 0; tick < 159; tick += 1) gateway.step();
    assert.equal(gateway.combat.entities.get(a.welcome.selfId)?.hp, 100);
    gateway.step();
    assert.equal(gateway.combat.entities.get(a.welcome.selfId)?.hp, 107);
    assert.equal(gateway.combat.entities.get(a.welcome.selfId)?.mana, 55);
  } finally {
    a.socket.close();
    await gateway.stop();
  }
});
