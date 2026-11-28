import test from "node:test";
import assert from "node:assert/strict";
import { benchmarkTicks, percentiles } from "../packages/server/src/bench.ts";

test("percentiles pick nearest-rank values", () => {
  const values = Array.from({ length: 100 }, (_, index) => index + 1);
  const stats = percentiles(values);
  assert.equal(stats.p50, 50);
  assert.equal(stats.p90, 90);
  assert.equal(stats.p99, 99);
  assert.equal(stats.max, 100);
  assert.equal(stats.samples, 100);
  assert.equal(stats.mean, 50.5);
  assert.equal(percentiles([7]).p99, 7);
  assert.throws(() => percentiles([]), /NO_SAMPLES/);
});

test("world tick and snapshot benchmark stay within a regression guard", () => {
  const result = benchmarkTicks({ instances: 16, ticks: 40, warmupTicks: 10 });
  assert.equal(result.instances, 16);
  assert.equal(result.entitiesPerInstance, 256);
  assert.equal(result.entities, 4096);
  assert.equal(result.tick.samples, 40);
  assert.equal(result.snapshot.samples, 40);
  for (const value of [result.tick.p50, result.tick.p99, result.snapshot.p99, result.combinedP99]) {
    assert.ok(Number.isFinite(value) && value >= 0);
  }
  assert.ok(result.tick.p99 <= 50, `tick p99 ${result.tick.p99}ms`);
  assert.ok(result.snapshot.p99 <= 50, `snapshot p99 ${result.snapshot.p99}ms`);
  assert.ok(result.combinedP99 <= 100, `combined p99 ${result.combinedP99}ms`);
});
