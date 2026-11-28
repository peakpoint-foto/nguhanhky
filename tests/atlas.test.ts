import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FACINGS, frameAt, validateAtlas, type Atlas } from "../packages/client/src/atlas.ts";

const atlas = JSON.parse(readFileSync("assets/atlas/character.json", "utf8")) as Atlas;

test("shipped atlas is valid and covers every facing", () => {
  assert.deepEqual(validateAtlas(atlas), []);
  for (const animation of Object.values(atlas.animations)) {
    assert.deepEqual(Object.keys(animation.frames).sort(), [...FACINGS].sort());
  }
});

test("idle and run frame timing is deterministic and loops", () => {
  const idle = atlas.animations.idle;
  assert.equal(frameAt(idle, "S", 0).x, 0);
  assert.equal(frameAt(idle, "S", 23).x, 0);
  assert.equal(frameAt(idle, "S", 24).x, 96);
  assert.equal(frameAt(idle, "S", 48).x, 0);
  const run = atlas.animations.run;
  assert.equal(frameAt(run, "N", 0).x, 576);
  assert.equal(frameAt(run, "N", 2).x, 672);
  assert.equal(frameAt(run, "N", 8).x, 576);
});

test("validator reports broken pivots and missing facings", () => {
  const broken: Atlas = JSON.parse(JSON.stringify(atlas));
  broken.animations.idle.frames.W![0].pivotX = 1.5;
  delete broken.animations.run.frames.N;
  const issues = validateAtlas(broken);
  assert.ok(issues.some((issue) => issue.path.endsWith("pivotX must be within 0..1") || issue.message.includes("pivotX")));
  assert.ok(issues.some((issue) => issue.path.includes("animations.run.frames.N")));
  assert.equal(validateAtlas(broken).length, 2);
});
