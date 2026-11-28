import test from "node:test";
import assert from "node:assert/strict";
import { TILE, World } from "../packages/server/src/world.ts";

function worldWithPlayer(x = 100, y = 100) {
  const world = new World();
  world.addEntity({ id: "p1", x, y, radiusWu: 20 });
  return world;
}

test("walk speed is 11 WU per tick", () => {
  const world = worldWithPlayer();
  world.setTarget("p1", 200, 100);
  world.tickOnce();
  assert.equal(world.entities.get("p1")?.x, 111);
  assert.equal(world.tick, 1);
});

test("blocked cell stops movement", () => {
  const world = worldWithPlayer(80, 100);
  world.setFlag(2, 1, TILE.BLOCKED);
  world.setTarget("p1", 200, 100);
  world.tickOnce();
  world.tickOnce();
  assert.equal(world.entities.get("p1")?.x, 102);
  world.tickOnce();
  assert.equal(world.entities.get("p1")?.x, 102);
});

test("low obstacle blocks like blocked", () => {
  const world = worldWithPlayer(80, 100);
  world.setFlag(2, 1, TILE.LOW_OBS);
  world.setTarget("p1", 200, 100);
  world.tickOnce();
  world.tickOnce();
  world.tickOnce();
  assert.equal(world.entities.get("p1")?.x, 102);
});

test("wall sliding keeps the free axis", () => {
  const world = worldWithPlayer(102, 100);
  world.setFlag(2, 1, TILE.BLOCKED);
  world.setTarget("p1", 200, 150);
  world.tickOnce();
  assert.equal(world.entities.get("p1")?.x, 102);
  assert.equal(world.entities.get("p1")?.y, 105);
});

test("safe zone does not block", () => {
  const world = worldWithPlayer(80, 100);
  world.setFlag(2, 1, TILE.SAFE_ZONE);
  world.setTarget("p1", 200, 100);
  world.tickOnce();
  world.tickOnce();
  assert.equal(world.entities.get("p1")?.x, 102);
});

test("map bounds clamp to radius", () => {
  const world = worldWithPlayer(30, 100);
  world.setTarget("p1", 0, 100);
  world.tickOnce();
  assert.equal(world.entities.get("p1")?.x, 20);
  world.setTarget("p1", 0, 0);
  world.tickOnce();
  assert.equal(world.entities.get("p1")?.x, 20);
  assert.ok(Math.abs((world.entities.get("p1")?.y ?? 0) - 89.21) < 0.001);
});

test("entities pass through each other", () => {
  const world = new World();
  world.addEntity({ id: "a", x: 100, y: 100, radiusWu: 20 });
  world.addEntity({ id: "b", x: 100, y: 100, radiusWu: 20 });
  world.setTarget("a", 200, 100);
  world.setTarget("b", 0, 100);
  world.tickOnce();
  assert.equal(world.entities.get("a")?.x, 111);
  assert.equal(world.entities.get("b")?.x, 89);
});

test("snapshot is sorted by entity id", () => {
  const world = new World();
  world.addEntity({ id: "z", x: 10, y: 10, radiusWu: 20 });
  world.addEntity({ id: "a", x: 20, y: 20, radiusWu: 20 });
  const snapshot = world.snapshot();
  assert.deepEqual(snapshot.entities.map((entity) => entity.id), ["a", "z"]);
  assert.equal(snapshot.tick, 0);
});

test("does not snap into a blocked target", () => {
  const world = worldWithPlayer(102, 100);
  world.setFlag(2, 1, TILE.BLOCKED);
  world.setTarget("p1", 150, 100);
  for (let index = 0; index < 10; index += 1) world.tickOnce();
  assert.equal(world.entities.get("p1")?.x, 102);
});
