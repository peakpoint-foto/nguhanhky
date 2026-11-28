import test from "node:test";
import assert from "node:assert/strict";
import { buildRenderPlan, projectToScreen, screenToWorld } from "../packages/client/src/render-plan.ts";
import { decodePacket } from "../packages/shared/src/protocol/codec.ts";
import { fixture } from "./helpers.ts";

test("iso projection round-trips", () => {
  for (const [x, y] of [[0, 0], [1024, 2048], [4095, 0], [512, 512]]) {
    const screen = projectToScreen(x, y);
    const world = screenToWorld(screen.sx, screen.sy);
    assert.ok(Math.abs(world.x - x) < 0.001, `${x},${y}`);
    assert.ok(Math.abs(world.y - y) < 0.001, `${x},${y}`);
  }
});

test("render plan centers self and sorts by screenY", () => {
  const wire = fixture<any>("wire.v0.2.json");
  const item = wire.byteFixtures.find((entry: any) => entry.id === "BYTES-SNAPSHOT-PHASE");
  const snapshot = decodePacket(new Uint8Array(Buffer.from(item.bytes.replace(/\s+/g, ""), "hex")));
  if (snapshot.type !== "SNAPSHOT_DELTA") throw new Error("expected snapshot");
  const plan = buildRenderPlan(snapshot, 1, { width: 800, height: 600 });
  assert.equal(plan.entities.length, 1);
  assert.equal(plan.entities[0].isSelf, true);
  assert.equal(plan.entities[0].screenX, 400);
  assert.equal(plan.entities[0].screenY, 300);
  assert.equal(plan.entities[0].phaseStartTick, 100);
  assert.equal(plan.entities[0].phaseDurationTicks, 3);
});
