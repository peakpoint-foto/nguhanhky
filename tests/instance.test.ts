import test from "node:test";
import assert from "node:assert/strict";
import { GameInstance, InstanceManager } from "../packages/server/src/instance.ts";
import { World } from "../packages/server/src/world.ts";

test("mob aggroes, chases and leashes back to spawn", () => {
  const instance = new GameInstance("i1", new World());
  const spawn = instance.spawnMob(0, 100, 100);
  const player = { id: "p1", x: 300, y: 100, alive: true };
  instance.tick([player]);
  assert.equal(spawn.targetId, "p1");
  for (let index = 0; index < 10; index += 1) instance.tick([player]);
  const mob = instance.world.entities.get(`mob:${spawn.spawnId}`)!;
  assert.ok(mob.x > 100);

  const far = { id: "p1", x: 1500, y: 100, alive: true };
  for (let index = 0; index < 80; index += 1) instance.tick([far]);
  assert.equal(spawn.targetId, undefined);
  assert.ok(mob.x < 650);
});

test("spawn identity and kill credit are per instance", () => {
  const manager = new InstanceManager();
  const a = manager.create("a");
  const b = manager.create("b");
  const spawnA = a.spawnMob(0, 100, 100);
  const spawnB = b.spawnMob(0, 100, 100);
  assert.notEqual(spawnA.spawnId, spawnB.spawnId);
  assert.equal(a.recordKill("c1", spawnA.spawnId), true);
  assert.equal(a.recordKill("c1", spawnA.spawnId), false);
  assert.equal(a.hasCredit("c1", spawnA.spawnId), true);
  assert.equal(b.hasCredit("c1", spawnA.spawnId), false);
  assert.equal(b.recordKill("c1", spawnB.spawnId), true);
});

test("AOI filters entities by radius", () => {
  const instance = new GameInstance("i1", new World());
  instance.world.addEntity({ id: "near", x: 100, y: 100, radiusWu: 20 });
  instance.world.addEntity({ id: "far", x: 2000, y: 100, radiusWu: 20 });
  const snapshot = instance.snapshot(0, 0, 768);
  assert.deepEqual(snapshot.entities.map((entity) => entity.id), ["near"]);
});

test("instance limit and reset spawn", () => {
  const manager = new InstanceManager(1);
  const a = manager.create("a");
  assert.throws(() => manager.create("b"), /INSTANCE_LIMIT/);
  const spawn = a.spawnMob(0, 100, 100);
  a.world.setTarget(`mob:${spawn.spawnId}`, 500, 500);
  a.resetSpawn(spawn.spawnId);
  const mob = a.world.entities.get(`mob:${spawn.spawnId}`)!;
  assert.equal(mob.x, 100);
  assert.equal(mob.targetX, undefined);
});
