import test from "node:test";
import assert from "node:assert/strict";
import { computeBuildHash, runRehearsal } from "../packages/server/src/rehearsal.ts";
import { CONFIG_VERSION_FULL } from "../packages/shared/src/content/index.ts";

test("W09 rehearsal emits seven machine-checkable gate records", () => {
  const record = runRehearsal({
    buildHash: computeBuildHash(process.cwd(), "test-head"),
    perfTicks: 10,
    perfWarmup: 2,
  });
  assert.equal(record.schema, "nhk.w09-rehearsal/v1");
  assert.equal(record.buildHash, computeBuildHash(process.cwd(), "test-head"));
  assert.equal(record.configVersion, CONFIG_VERSION_FULL);
  assert.deepEqual(record.gates.map((gate) => gate.id), [
    "G0-COMBAT-DET",
    "G0-SEC-AUTH",
    "G0-NET-FEEL",
    "G0-PERF-SVR",
    "G0-PERF-CLI",
    "G0-ART-SHADER",
    "G0-PLAYTEST",
  ]);
  assert.equal(record.summary.pass + record.summary.fail + record.summary.pending, 7);
  assert.equal(record.summary.overall, record.summary.fail > 0 ? "fail" : record.summary.pending > 0 ? "pending" : "pass");
  for (const gate of record.gates) {
    assert.ok(gate.checks.length > 0, gate.id);
    for (const check of gate.checks) {
      assert.ok(["pass", "fail", "pending"].includes(check.status));
      assert.ok(check.detail.length > 0);
    }
  }
});

test("combat, security, and net feel gates pass with measured evidence", () => {
  const record = runRehearsal({
    buildHash: computeBuildHash(process.cwd(), "test-head"),
    perfTicks: 10,
    perfWarmup: 2,
  });
  const combat = record.gates.find((gate) => gate.id === "G0-COMBAT-DET")!;
  assert.equal(combat.status, "pass");
  const replay = combat.checks.find((check) => check.id === "replay-trace")!;
  assert.equal(replay.status, "pass");
  assert.ok(String(replay.value).length >= 8);
  assert.equal(combat.checks.find((check) => check.id === "attack-speed-14")?.status, "pass");
  assert.equal(combat.checks.find((check) => check.id === "one-hit-per-cast")?.status, "pass");
  assert.equal(combat.checks.find((check) => check.id === "dash-240")?.status, "pass");

  const security = record.gates.find((gate) => gate.id === "G0-SEC-AUTH")!;
  assert.equal(security.status, "pass");
  assert.equal(security.checks.filter((check) => check.status === "pass").length, security.checks.length);

  const netFeel = record.gates.find((gate) => gate.id === "G0-NET-FEEL")!;
  assert.equal(netFeel.status, "pass");
  const bufferWindow = netFeel.checks.find((check) => check.id === "buffer-window");
  assert.equal(bufferWindow?.status, "pass");
  assert.ok(typeof bufferWindow?.value === "number" && bufferWindow.value >= 0.98);
  assert.equal(netFeel.checks.find((check) => check.id === "net-profile")?.status, "pass");
});

test("pending gates are explicit and the record is JSON serializable", () => {
  const record = runRehearsal({
    buildHash: computeBuildHash(process.cwd(), "test-head"),
    perfTicks: 10,
    perfWarmup: 2,
  });
  const pending = record.gates.filter((gate) => gate.status === "pending").map((gate) => gate.id);
  assert.ok(pending.includes("G0-PLAYTEST"));
  const parsed = JSON.parse(JSON.stringify(record));
  assert.deepEqual(parsed.gates.map((gate: any) => gate.id), record.gates.map((gate) => gate.id));
  const art = record.gates.find((gate) => gate.id === "G0-ART-SHADER")!;
  assert.ok(["pass", "pending"].includes(art.status));
  if (art.status === "pending") {
    assert.ok(art.checks.some((check) => check.id === "normal-map-visual" && check.status === "pending"));
  }
});
