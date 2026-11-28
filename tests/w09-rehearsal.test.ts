import test from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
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
  assert.equal(art.checks.find((check) => check.id === "normal-map-visual")?.status, "pending");
});

const perfMeasurement = {
  frames: 300,
  durationMs: 5000,
  p50Ms: 1000 / 60,
  p99Ms: 1000 / 55,
  fps: 60,
  low1Fps: 55,
  transferBytes: 4 * 1024 * 1024 - 1,
  renderer: "Reference GPU",
  softwareRenderer: false,
};

function perfClientAt(root: string) {
  return runRehearsal({ buildHash: "test-head", root, perfTicks: 1, perfWarmup: 0 })
    .gates.find((gate) => gate.id === "G0-PERF-CLI")!;
}

test("client perf enforces all three measured thresholds on a hardware renderer", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "nhk-perf-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(path.join(root, "artifacts"));
  const artifact = path.join(root, "artifacts", "perf-client.json");
  writeFileSync(artifact, JSON.stringify(perfMeasurement));
  const measured = perfClientAt(root);
  assert.ok(measured.checks.every((check) => check.status === "pass"));
  assert.equal(measured.checks.find((check) => check.id === "cold-load-budget")?.value, perfMeasurement.transferBytes);
  assert.match(measured.checks.find((check) => check.id === "fps-60")!.detail, /p50 16\.667 ms, p99 18\.182 ms/);
  for (const [id, override] of [
    ["fps-60", { fps: 59.99, p50Ms: 1000 / 59.99 }],
    ["low-1pct", { low1Fps: 54.99, p99Ms: 1000 / 54.99 }],
    ["cold-load-budget", { transferBytes: 4 * 1024 * 1024 }],
  ] as const) {
    writeFileSync(artifact, JSON.stringify({ ...perfMeasurement, ...override }));
    const fail = perfClientAt(root);
    assert.equal(fail.status, "fail");
    assert.deepEqual(fail.checks.filter((check) => check.status === "fail").map((check) => check.id), [id]);
  }
});

test("client perf treats software renderer FPS as advisory and still reports the transfer budget", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "nhk-perf-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(path.join(root, "artifacts"));
  const artifact = path.join(root, "artifacts", "perf-client.json");
  for (const [transferBytes, budgetStatus] of [[1024, "pass"], [4 * 1024 * 1024, "fail"]] as const) {
    writeFileSync(artifact, JSON.stringify({
      ...perfMeasurement, fps: 50, p50Ms: 20, low1Fps: 25, p99Ms: 40,
      transferBytes, renderer: "SwiftShader", softwareRenderer: true,
    }));
    const gate = perfClientAt(root);
    assert.equal(gate.status, "pending");
    const budget = gate.checks.find((check) => check.id === "cold-load-budget");
    assert.equal(budget?.status, budgetStatus);
    assert.equal(budget?.value, transferBytes);
    for (const [id, fps] of [["fps-60", 50], ["low-1pct", 25]] as const) {
      const check = gate.checks.find((entry) => entry.id === id)!;
      assert.equal(check.status, "pending");
      assert.equal(check.value, fps);
      assert.ok(check.detail.includes(fps.toFixed(3)));
      assert.ok(check.detail.includes("software renderer (not reference GPU)"));
    }
  }
});

test("client perf gate falls back to dist for missing transfer data", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "nhk-perf-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dist = path.join(root, "packages", "client", "dist");
  mkdirSync(dist, { recursive: true });
  writeFileSync(path.join(dist, "index.html"), "test");
  function assertPendingFps() {
    const gate = perfClientAt(root);
    assert.equal(gate.status, "pending");
    assert.equal(gate.checks.find((check) => check.id === "cold-load-budget")?.value, 4);
    assert.equal(gate.checks.find((check) => check.id === "fps-60")?.status, "pending");
  }
  assertPendingFps();
  mkdirSync(path.join(root, "artifacts"));
  const artifact = path.join(root, "artifacts", "perf-client.json");
  writeFileSync(artifact, "{");
  assertPendingFps();
  writeFileSync(artifact, JSON.stringify({ ...perfMeasurement, fps: "60" }));
  assertPendingFps();
  writeFileSync(artifact, JSON.stringify({ ...perfMeasurement, softwareRenderer: undefined }));
  assertPendingFps();
  writeFileSync(artifact, JSON.stringify({ ...perfMeasurement, transferBytes: 0 }));
  const gate = perfClientAt(root);
  assert.equal(gate.checks.find((check) => check.id === "cold-load-budget")?.value, 4);
  assert.equal(gate.checks.find((check) => check.id === "cold-load-budget")?.status, "pass");
});

test("art gate consumes valid browser measurements and keeps normal-map sign-off pending", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "nhk-art-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(path.join(root, "assets", "atlas"), { recursive: true });
  copyFileSync(new URL("../assets/atlas/character.json", import.meta.url), path.join(root, "assets", "atlas", "character.json"));
  mkdirSync(path.join(root, "artifacts"));
  const artifact = path.join(root, "artifacts", "art-shader.json");
  const measurement = { framesChecked: 30, maxPivotDriftPx: 0, telegraphContrast: 4.5, lights: 8, renderer: "WebGL" };
  const artGate = () => runRehearsal({ buildHash: "test-head", root, perfTicks: 1, perfWarmup: 0 })
    .gates.find((gate) => gate.id === "G0-ART-SHADER")!;
  const nonPass = (gate: ReturnType<typeof artGate>) => gate.checks.filter((check) => check.status !== "pass").map((check) => check.id);
  assert.equal(artGate().status, "pending");
  writeFileSync(artifact, JSON.stringify({ ...measurement, telegraphContrast: "4.5" }));
  assert.deepEqual(artGate().checks.map((check) => check.id), ["atlas-schema", "pivot-bottom-center", "normal-map-visual"]);

  writeFileSync(artifact, JSON.stringify(measurement));
  const missingScreenshot = artGate();
  assert.equal(missingScreenshot.status, "fail");
  assert.deepEqual(nonPass(missingScreenshot), ["screenshot", "normal-map-visual"]);
  const screenshot = path.join(root, "artifacts", "art-shader.png");
  writeFileSync(screenshot, "");
  assert.deepEqual(nonPass(artGate()), ["screenshot", "normal-map-visual"]);
  writeFileSync(screenshot, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=", "base64"));
  const measured = artGate();
  assert.equal(measured.status, "pending");
  assert.deepEqual(nonPass(measured), ["normal-map-visual"]);
  assert.match(measured.checks.find((check) => check.id === "pivot-drift")!.detail, /30 frame/);
  assert.match(measured.checks.find((check) => check.id === "telegraph-readability")!.detail, /4\.5:1.*8 additive lights/);

  for (const [id, override] of [
    ["pivot-drift", { maxPivotDriftPx: 0.01 }],
    ["telegraph-readability", { telegraphContrast: 4.49 }],
  ] as const) {
    writeFileSync(artifact, JSON.stringify({ ...measurement, ...override }));
    const gate = artGate();
    assert.equal(gate.status, "fail");
    assert.deepEqual(nonPass(gate), [id, "normal-map-visual"]);
  }
});
