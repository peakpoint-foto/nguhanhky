import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./helpers.ts";
import {
  DIRECTION_ORDER,
  directionIndex,
  selectFrame,
  validateManifest,
  type AnimationDef,
  type Manifest,
} from "../packages/shared/src/contracts/manifest.ts";

function manifestFromFixture(): Manifest {
  const data = fixture<any>("manifest.v0.1.json");
  const animations: Record<string, AnimationDef> = {};
  for (const animation of data.animations.character) {
    animations[animation.name] = {
      drive: animation.drive,
      frames: animation.frames,
      ticksPerFrame: animation.ticksPerFrame,
      phaseFrames: animation.phaseFrames,
      holdLast: animation.holdLast,
    };
  }
  return { schemaVersion: data.schema.schemaVersion, animations };
}

test("manifest fixture validates", () => {
  assert.deepEqual(validateManifest(manifestFromFixture()), []);
});

test("manifest rejects missing, empty, bad index and wrong version", () => {
  const base = manifestFromFixture();
  assert.notDeepEqual(
    validateManifest({ ...base, schemaVersion: "1.1.0" }),
    [],
  );
  assert.notDeepEqual(
    validateManifest({ ...base, animations: { ...base.animations, bad: { drive: "phase" } } }),
    [],
  );
  assert.notDeepEqual(
    validateManifest({ ...base, animations: { ...base.animations, bad: { drive: "phase", phaseFrames: { windup: [] } } } }),
    [],
  );
  assert.notDeepEqual(
    validateManifest({ ...base, animations: { ...base.animations, bad: { drive: "clock", frames: 2 } } }),
    [],
  );
  assert.notDeepEqual(
    validateManifest({ ...base, animations: { ...base.animations, bad: { drive: "clock", frames: 2, ticksPerFrame: 8, phaseFrames: { windup: [0] } } } }),
    [],
  );
  assert.notDeepEqual(
    validateManifest({ ...base, animations: { ...base.animations, bad: { drive: "phase", frameCount: 2, phaseFrames: { windup: [2] } } } }),
    [],
  );
});

test("frame selection follows min(k-1, floor(t*k/L))", () => {
  const data = fixture<any>("manifest.v0.1.json");
  for (const item of data.frameSelection.cases) {
    const frames = Array.from({ length: item.k }, (_, index) => index);
    for (const check of item.checks) {
      assert.equal(selectFrame(frames, check.t, item.L), check.frameIndex, item.id);
    }
  }
});

test("direction index covers all 8 directions", () => {
  const data = fixture<any>("manifest.v0.1.json");
  for (const item of data.directions.checks) {
    assert.equal(directionIndex(item.theta), item.index, `theta ${item.theta}`);
    assert.equal(DIRECTION_ORDER[item.index], item.direction);
  }
});
