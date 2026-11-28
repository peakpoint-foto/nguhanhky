import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { runEconSim } from "../packages/server/src/econ-sim.ts";
import { runRehearsal } from "../packages/server/src/rehearsal.ts";

const small = { characters: 50, runsPerCharacter: 20, seed: "econ-test" };

test("T-ECON is deterministic and hashes the result body only", () => {
  const result = runEconSim(small);
  assert.deepEqual(runEconSim(small), result);
  assert.notEqual(runEconSim({ ...small, seed: "econ-test-other" }).hash, result.hash);
  const { hash, ...body } = result;
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.equal(hash, createHash("sha256").update(JSON.stringify(body)).digest("hex"));
});

test("T-ECON small run stays provisional with nonnegative, ordered percentiles and a bounded unreached count", () => {
  const result = runEconSim(small);
  const fixture = JSON.parse(readFileSync(new URL("../fixtures/economy.v0.1.json", import.meta.url), "utf8"));
  assert.equal(result.provisional, true);
  assert.deepEqual(result.blockedBy, fixture.simulation.blockedBy);
  assert.deepEqual(result.hardChecks, { noNegative: true, percentileOrder: true, unreachedInRange: true });
  const { metrics, characters } = result;
  for (const key of ["balance", "tp", "affordableRerolls", "runsToTgph25"] as const) {
    const p10 = metrics[`${key}_p10`];
    const p50 = metrics[`${key}_p50`];
    const p90 = metrics[`${key}_p90`];
    assert.ok(0 <= p10 && p10 <= p50 && p50 <= p90, key);
  }
  assert.ok(metrics.unreachedAfter20 >= 0 && metrics.unreachedAfter20 <= characters);
});

test("T-ECON uses zero TGPH percentiles when nobody reaches 25", () => {
  const { metrics } = runEconSim({ ...small, runsPerCharacter: 1 });
  assert.deepEqual([metrics.runsToTgph25_p10, metrics.runsToTgph25_p50, metrics.runsToTgph25_p90], [0, 0, 0]);
  assert.equal(metrics.unreachedAfter20, small.characters);
  assert.deepEqual([metrics.affordableRerolls_p10, metrics.affordableRerolls_p50, metrics.affordableRerolls_p90], [1, 1, 1]);
});

test("T-ECON defaults reproduce the provisional 1000×20 metrics within three seconds", () => {
  const started = performance.now();
  const result = runEconSim();
  const elapsed = performance.now() - started;
  assert.ok(elapsed < 3000, `default simulation took ${elapsed.toFixed(1)} ms`);
  assert.equal(result.seed, "tcon-1000x20-v1");
  assert.equal(result.characters, 1000);
  assert.equal(result.runsPerCharacter, 20);
  assert.deepEqual(result.metrics, {
    balance_p10: 50, balance_p50: 50, balance_p90: 50,
    tp_p10: 9, tp_p50: 11, tp_p90: 14,
    affordableRerolls_p10: 2, affordableRerolls_p50: 2, affordableRerolls_p90: 2,
    runsToTgph25_p10: 6, runsToTgph25_p50: 14, runsToTgph25_p90: 20,
    unreachedAfter20: 787,
  });
});

test("W09 rehearsal attaches only valid provisional T-ECON metadata without changing gate statuses", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "nhk-econ-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const run = () => runRehearsal({ buildHash: "test-head", root, perfTicks: 1, perfWarmup: 0 });
  const baseline = run();
  assert.equal(baseline.extras, undefined);

  const artifact = "artifacts/econ-sim.json";
  const outFile = path.join(root, artifact);
  mkdirSync(path.dirname(outFile));
  const result = runEconSim(small);
  for (const contents of ["{", JSON.stringify({ ...result, provisional: false }), JSON.stringify({ provisional: true })]) {
    writeFileSync(outFile, contents);
    assert.equal(run().extras, undefined);
  }
  writeFileSync(outFile, JSON.stringify(result));
  const record = run();
  assert.deepEqual(record.extras?.econSim, {
    provisional: true,
    unreachedAfter20: result.metrics.unreachedAfter20,
    hash: result.hash,
    artifact,
  });
  assert.equal(record.schema, "nhk.w09-rehearsal/v1");
  assert.equal(record.gates.length, 7);
  assert.deepEqual(record.gates.map(({ id, status }) => [id, status]), baseline.gates.map(({ id, status }) => [id, status]));
  assert.deepEqual(record.summary, baseline.summary);
});
