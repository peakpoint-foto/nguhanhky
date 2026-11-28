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

test("benchmark harness runs a small workload without timing assertions", () => {
  const result = benchmarkTicks({ instances: 2, entitiesPerInstance: 16, ticks: 5, warmupTicks: 1 });
  assert.equal(result.instances, 2);
  assert.equal(result.entitiesPerInstance, 16);
  assert.equal(result.entities, 32);
  assert.equal(result.tick.samples, 5);
  assert.equal(result.snapshot.samples, 5);
  for (const value of [result.tick.p50, result.tick.p99, result.snapshot.p99, result.combinedP99]) {
    assert.ok(Number.isFinite(value) && value >= 0);
  }
  assert.equal(result.tickCpu.samples, 5);
  assert.equal(result.snapshotCpu.samples, 5);
  assert.equal(result.combinedCpuP99, result.tickCpu.p99 + result.snapshotCpu.p99);
  for (const value of [...Object.values(result.tickCpu), ...Object.values(result.snapshotCpu), result.combinedCpuP99]) {
    assert.ok(Number.isFinite(value) && value >= 0);
  }
});
