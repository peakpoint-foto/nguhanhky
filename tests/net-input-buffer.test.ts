import test from "node:test";
import assert from "node:assert/strict";
import { simulateInputBuffer } from "../packages/shared/src/index.ts";

const commands = Array.from({ length: 1000 }, (_, index) => ({ seq: index + 1, intendedTick: index + 1 }));

test("input buffer result and SHA-256 hash are deterministic for a seed", () => {
  const result = simulateInputBuffer(commands, { seed: "net-feel-seed" });
  assert.deepEqual(result, simulateInputBuffer(commands, { seed: "net-feel-seed" }));
  assert.notEqual(result.hash, simulateInputBuffer(commands, { seed: "other-seed" }).hash);
  assert.match(result.hash, /^[0-9a-f]{64}$/);
});

test("default input buffer keeps at least 98% of 1000 commands in window", () => {
  const { samples, inWindow, late, dropped, ratio } = simulateInputBuffer(commands);
  assert.equal(samples, 1000);
  assert.equal(inWindow + late + dropped, samples);
  assert.equal(ratio, inWindow / samples);
  assert.ok(ratio >= 0.98);
});

test("a command sent one tick early executes at its intended tick without jitter or loss", () => {
  const result = simulateInputBuffer([{ seq: 1, intendedTick: 10 }], { jitterMs: 0, lossPct: 0 });
  assert.equal(result.inWindow, 1);
  assert.equal(result.p50DelayTicks, 0);
  assert.equal(result.p99DelayTicks, 0);
});

test("a retry can arrive late, and a second loss counts only as dropped", () => {
  const profile = { baseRttMs: 102, jitterMs: 0, lossPct: 50, seed: "1" };
  const command = [{ seq: 1, intendedTick: 10 }];
  const retried = simulateInputBuffer(command, profile);
  assert.equal(retried.late, 1);
  assert.equal(retried.p50DelayTicks, 2);
  assert.equal(retried.dropped, 0);

  const lost = simulateInputBuffer(command, { ...profile, lossPct: 100 });
  assert.equal(lost.dropped, 1);
  assert.equal(lost.late, 0);
  assert.equal(lost.ratio, 0);
});
