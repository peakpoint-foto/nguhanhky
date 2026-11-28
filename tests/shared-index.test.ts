import test from "node:test";
import assert from "node:assert/strict";
import * as shared from "../packages/shared/src/index.ts";

test("shared index exports content and rules", () => {
  assert.equal(shared.CONFIG_VERSION, "content-0.1.0");
  assert.equal(typeof shared.calcDamage, "function");
  assert.equal(typeof shared.attackCycleTicks, "function");
  assert.equal(typeof shared.selectFrame, "function");
  assert.equal(typeof shared.Pcg32, "function");
  assert.equal(typeof shared.isFunctional, "function");
  assert.equal(typeof shared.isDurabilityFunctional, "function");
  assert.equal(typeof shared.createStreams, "function");
});
