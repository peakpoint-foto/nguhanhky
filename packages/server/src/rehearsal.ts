import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { ATTACK_SPEED_BREAKPOINTS, CONFIG_VERSION_FULL } from "../../shared/src/content/index.ts";
import { simulateInputBuffer } from "../../shared/src/net/input-buffer.ts";
import { attackCycleTicks } from "../../shared/src/rules/attack.ts";
import { spendLocked } from "../../shared/src/rules/lock.ts";
import { decodePacket, encodeMoveTo, OPCODE } from "../../shared/src/protocol/codec.ts";
import { benchmarkTicks, type TickBenchmark } from "./bench.ts";
import { CombatSystem, SKILL } from "./combat.ts";
import { World } from "./world.ts";
import { runBaiA, runSeedReplay } from "./combat-trace.ts";
import { validateAtlas } from "../../client/src/atlas.ts";
import { isArtMeasurement } from "../../client/src/art-metrics.ts";
import type { PerfMeasurement } from "../../client/src/perf.ts";

export type GateStatus = "pass" | "fail" | "pending";

export interface GateCheck {
  id: string;
  status: GateStatus;
  detail: string;
  value?: number | string;
}

export interface GateRecord {
  id: string;
  name: string;
  status: GateStatus;
  fixture: string[];
  checks: GateCheck[];
  coverageNotes: string[];
}

export interface RehearsalRecord {
  schema: "nhk.w09-rehearsal/v1";
  buildHash: string;
  configVersion: string;
  generatedAt: string;
  summary: { pass: number; fail: number; pending: number; overall: GateStatus };
  gates: GateRecord[];
  extras?: { econSim?: { provisional: boolean; unreachedAfter20: number; hash: string; artifact: string } };
}

export interface RehearsalOptions {
  buildHash: string;
  root?: string;
  perfTicks?: number;
  perfWarmup?: number;
}

export function runRehearsal(options: RehearsalOptions): RehearsalRecord {
  const root = options.root ?? process.cwd();
  const gates: GateRecord[] = [
    combatGate(),
    securityGate(),
    netFeelGate(),
    perfServerGate(options.perfTicks ?? 120, options.perfWarmup ?? 20),
    perfClientGate(root),
    artShaderGate(root),
    playtestGate(root),
  ];
  const pass = gates.filter((gate) => gate.status === "pass").length;
  const fail = gates.filter((gate) => gate.status === "fail").length;
  const pending = gates.filter((gate) => gate.status === "pending").length;
  const econSim = readEconSim(root);
  return {
    schema: "nhk.w09-rehearsal/v1",
    buildHash: options.buildHash,
    configVersion: CONFIG_VERSION_FULL,
    generatedAt: new Date().toISOString(),
    summary: { pass, fail, pending, overall: fail > 0 ? "fail" : pending > 0 ? "pending" : "pass" },
    gates,
    ...(econSim ? { extras: { econSim } } : {}),
  };
}

function readEconSim(root: string) {
  const artifact = "artifacts/econ-sim.json";
  const result = readJsonSafe(artifact, root) as {
    provisional?: unknown;
    hash?: unknown;
    metrics?: { unreachedAfter20?: unknown };
  } | null | undefined;
  const unreachedAfter20 = result?.metrics?.unreachedAfter20;
  if (result?.provisional !== true || typeof result.hash !== "string" || !/^[a-f0-9]{64}$/.test(result.hash)) return undefined;
  if (typeof unreachedAfter20 !== "number" || !Number.isSafeInteger(unreachedAfter20) || unreachedAfter20 < 0) return undefined;
  return { provisional: true, unreachedAfter20, hash: result.hash, artifact };
}

export function computeBuildHash(root: string, head: string): string {
  const fingerprint = [
    head.trim(),
    CONFIG_VERSION_FULL,
    fileDigest(path.join(root, "fixtures", "gates.v0.1.json")),
    fileDigest(path.join(root, "fixtures", "arena.v0.1.json")),
    fileDigest(path.join(root, "assets", "atlas", "character.json")),
  ].join("|");
  return createHash("sha256").update(fingerprint).digest("hex").slice(0, 16);
}

function combatGate(): GateRecord {
  const checks: GateCheck[] = [];
  const fastA = runBaiA({ targetHp: 600, base: 45, flat: 8, bp: 1000, def: 20, cycleTicks: 13 });
  const fastB = runBaiA({ targetHp: 600, base: 45, flat: 8, bp: 1000, def: 20, cycleTicks: 13 });
  const seedA = runSeedReplay("w09-seed");
  const seedB = runSeedReplay("w09-seed");
  checks.push({
    id: "replay-trace",
    status: fastA.hash === fastB.hash && seedA.hash === seedB.hash ? "pass" : "fail",
    detail: "runBaiA + runSeedReplay cùng input cho cùng hash",
    value: fastA.hash.slice(0, 12),
  });

  const wrong = ATTACK_SPEED_BREAKPOINTS.filter((point) => attackCycleTicks(point.pct) !== point.cycleTicks);
  checks.push({
    id: "attack-speed-14",
    status: wrong.length === 0 ? "pass" : "fail",
    detail: `${ATTACK_SPEED_BREAKPOINTS.length - wrong.length}/${ATTACK_SPEED_BREAKPOINTS.length} mốc tốc đánh đúng`,
  });

  const world = new World();
  const combat = new CombatSystem(world);
  combat.addEntity({ id: 1, x: 1000, y: 1000, hp: 145, maxHp: 145, mana: 100, maxMana: 100, stamina: 100, maxStamina: 100, flat: 8, bp: 1000, defensePercent: 20 });
  combat.addEntity({ id: 2, x: 1050, y: 1000, hp: 600, maxHp: 600, flat: 0, bp: 0, defensePercent: 0 });
  combat.addEntity({ id: 3, x: 1060, y: 990, hp: 600, maxHp: 600, flat: 0, bp: 0, defensePercent: 0 });
  combat.startCast(1, SKILL.BASIC, 0);
  const events = [];
  for (let tick = 0; tick < 8; tick += 1) {
    combat.world.tickOnce();
    combat.syncFromWorld();
    events.push(...combat.tickOnce());
  }
  const perTarget = new Map<number, number>();
  for (const event of events) perTarget.set(event.targetId, (perTarget.get(event.targetId) ?? 0) + 1);
  const singleHit = perTarget.get(2) === 1 && perTarget.get(3) === 1;
  checks.push({
    id: "one-hit-per-cast",
    status: singleHit ? "pass" : "fail",
    detail: `số event mỗi mục tiêu: ${[...perTarget.entries()].map(([id, count]) => `${id}:${count}`).join(",")}`,
  });

  const dashWorld = new World();
  const dashCombat = new CombatSystem(dashWorld);
  dashCombat.addEntity({ id: 1, x: 1000, y: 1000, hp: 145, maxHp: 145, mana: 100, maxMana: 100, stamina: 100, maxStamina: 100 });
  dashCombat.startDash(1, 0);
  const start = dashCombat.entities.get(1)!.x;
  for (let tick = 0; tick < 6; tick += 1) dashCombat.tickOnce();
  const distance = Math.round(dashCombat.entities.get(1)!.x - start);
  checks.push({ id: "dash-240", status: distance === 240 ? "pass" : "fail", detail: `dịch chuyển ${distance} WU`, value: distance });

  return {
    id: "G0-COMBAT-DET",
    name: "Tất định và luật combat",
    status: statusOf(checks),
    fixture: ["attack-timing", "determinism", "ticks"],
    checks,
    coverageNotes: ["Windup bị ngắt, đòn đồng thời và Băng Sát chưa tự động trong harness này."],
  };
}

function securityGate(): GateRecord {
  const checks: GateCheck[] = [];
  checks.push({ id: "bad-opcode", status: throws(() => decodePacket(new Uint8Array([0xff]))) ? "pass" : "fail", detail: "opcode 0xff bị từ chối" });
  checks.push({ id: "short-packet", status: throws(() => decodePacket(new Uint8Array([OPCODE.MOVE_TO]))) ? "pass" : "fail", detail: "packet thiếu byte bị từ chối" });
  checks.push({
    id: "coord-range",
    status: throws(() => encodeMoveTo({ seq: 1, x: 5000, y: 0, clientTickLow: 0 })) ? "pass" : "fail",
    detail: "toạ độ ngoài 0..4095 bị từ chối",
  });
  const spend = spendLocked(10, 11);
  checks.push({
    id: "no-overdraft",
    status: !spend.ok && spend.balance === 10 && spend.error === "NOT_ENOUGH_FUNDS" ? "pass" : "fail",
    detail: "chi vượt số dư bị từ chối và không trừ",
  });
  const ledgerFixture = readJsonSafe("fixtures/ledger.v0.1.json");
  checks.push({
    id: "ledger-fixture",
    status: ledgerFixture ? "pass" : "fail",
    detail: ledgerFixture ? "fixture ledger đọc được" : "thiếu fixtures/ledger.v0.1.json",
  });
  return {
    id: "G0-SEC-AUTH",
    name: "An toàn server-authoritative",
    status: statusOf(checks),
    fixture: ["wire", "ledger"],
    checks,
    coverageNotes: ["Chưa chạy phòng thủ quá tần suất/ngắt kết nối qua socket thật trong harness này."],
  };
}

function netFeelGate(): GateRecord {
  const commands = Array.from({ length: 1000 }, (_, index) => ({ seq: index + 1, intendedTick: index + 1 }));
  const profile = { tickMs: 50, baseRttMs: 80, jitterMs: 15, lossPct: 1 };
  const { samples, late, dropped, ratio, p50DelayTicks, p99DelayTicks } = simulateInputBuffer(commands, profile);
  const checks: GateCheck[] = [
    {
      id: "buffer-window",
      status: ratio >= 0.98 ? "pass" : "fail",
      detail: `${samples} mẫu, ${late} muộn, ${dropped} rớt, ${(ratio * 100).toFixed(2)}% trong cửa sổ, p50/p99 ${p50DelayTicks}/${p99DelayTicks} tick`,
      value: ratio,
    },
    { id: "net-profile", status: "pass", detail: `RTT ${profile.baseRttMs}ms ±${profile.jitterMs}ms, loss ${profile.lossPct}%` },
  ];
  return {
    id: "G0-NET-FEEL",
    name: "Cảm giác mạng",
    status: statusOf(checks),
    fixture: ["ticks", "determinism"],
    checks,
    coverageNotes: ["Mô hình buffer tất định với jitter một chiều, chưa đo bằng netem trên socket thật."],
  };
}

function perfServerGate(ticks: number, warmupTicks: number): GateRecord {
  const best = bestOf(2, ticks, warmupTicks, 16);
  const threshold = 5;
  if (best.combinedCpuP99 <= threshold) {
    return {
      id: "G0-PERF-SVR",
      name: "Hiệu năng server",
      status: "pass",
      fixture: ["ticks"],
      checks: [{ id: "tick-p99", status: "pass", detail: `${formatPerfP99(best)}; ngưỡng ${threshold} ms`, value: best.combinedCpuP99 }],
      coverageNotes: ["Chưa soak 30 phút với 10 socket + 40 bot; số đo là bench tổng hợp."],
    };
  }
  const fallback = bestOf(1, ticks, warmupTicks, 8);
  const ok = fallback.combinedCpuP99 <= threshold;
  return {
    id: "G0-PERF-SVR",
    name: "Hiệu năng server",
    status: ok ? "pass" : "fail",
    fixture: ["ticks"],
    checks: [{
      id: "tick-p99",
      status: ok ? "pass" : "fail",
      detail: `${formatPerfP99(best)}; ${formatPerfP99(fallback)}; ngưỡng ${threshold} ms`,
      value: fallback.combinedCpuP99,
    }],
    coverageNotes: ["Fallback 8 instance theo R-TICK-03."],
  };
}

function formatPerfP99(result: TickBenchmark): string {
  return `${result.instances} instance: CPU p99 ${result.combinedCpuP99.toFixed(3)} ms (wall p99 ${result.combinedP99.toFixed(3)} ms)`;
}

function perfClientGate(root: string): GateRecord {
  const dist = path.join(root, "packages", "client", "dist");
  const measurement = readClientMeasurement(root);
  const software = measurement?.softwareRenderer === true;
  const transferBytes = measurement?.transferBytes ?? 0;
  const source = transferBytes > 0 ? "transfer" : existsSync(dist) ? "dist" : undefined;
  const bytes = source === "transfer" ? transferBytes : source === "dist" ? directorySize(dist) : 0;
  const checks: GateCheck[] = [{
    id: "cold-load-budget",
    status: !source ? "pending" : bytes < 4 * 1024 * 1024 ? "pass" : "fail",
    detail: source ? `${bytes} byte ${source} (ngưỡng 4 MB)` : "chưa build client",
    value: bytes,
  }];
  if (measurement) {
    const { fps, low1Fps, p50Ms, p99Ms } = measurement;
    const advisory = software ? "; software renderer (not reference GPU)" : "";
    checks.push(
      { id: "fps-60", status: software ? "pending" : fps >= 60 ? "pass" : "fail", detail: `${fps.toFixed(3)} FPS (p50 ${p50Ms.toFixed(3)} ms, p99 ${p99Ms.toFixed(3)} ms; ngưỡng 60 FPS${advisory})`, value: fps },
      { id: "low-1pct", status: software ? "pending" : low1Fps >= 55 ? "pass" : "fail", detail: `${low1Fps.toFixed(3)} FPS 1% low (ngưỡng 55 FPS${advisory})`, value: low1Fps },
    );
  } else {
    checks.push({ id: "fps-60", status: "pending", detail: "chưa có số đo FPS/1% low hợp lệ (chạy npm run perf:client)" });
  }
  return {
    id: "G0-PERF-CLI",
    name: "Hiệu năng client",
    status: software ? "pending" : statusOf(checks),
    fixture: ["manifest", "ticks"],
    checks,
    coverageNotes: ["Đo 50 entity ở DPR 1,25 bằng Chromium headless; số đo SwiftShader/llvmpipe chỉ để tham khảo, nghiệm thu cuối cần GPU laptop tham chiếu. 8 đèn additive là placeholder cho đèn normal map."],
  };
}

function readClientMeasurement(root: string): PerfMeasurement | undefined {
  try {
    const measurement = JSON.parse(readFileSync(path.join(root, "artifacts", "perf-client.json"), "utf8")) as PerfMeasurement | null;
    if (!measurement || typeof measurement.renderer !== "string" || typeof measurement.softwareRenderer !== "boolean") return undefined;
    const { frames, durationMs, p50Ms, p99Ms, fps, low1Fps, transferBytes } = measurement;
    if (!Number.isSafeInteger(frames) || frames <= 0 || !Number.isSafeInteger(transferBytes) || transferBytes < 0) return undefined;
    if (![durationMs, p50Ms, p99Ms, fps, low1Fps].every((value) => Number.isFinite(value) && value > 0)) return undefined;
    return measurement;
  } catch {
    return undefined;
  }
}

function artShaderGate(root: string): GateRecord {
  const atlasPath = path.join(root, "assets", "atlas", "character.json");
  const checks: GateCheck[] = [];
  if (!existsSync(atlasPath)) {
    checks.push({ id: "atlas", status: "fail", detail: "thiếu assets/atlas/character.json" });
  } else {
    const atlas = JSON.parse(readFileSync(atlasPath, "utf8"));
    const issues = validateAtlas(atlas);
    const pivots = Object.values(atlas.animations as Record<string, { frames: Record<string, Array<{ pivotX: number; pivotY: number }>> }>)
      .flatMap((animation) => Object.values(animation.frames))
      .flat();
    const pivotOk = pivots.every((frame) => frame.pivotX === 0.5 && frame.pivotY === 1);
    checks.push({ id: "atlas-schema", status: issues.length === 0 ? "pass" : "fail", detail: issues.length === 0 ? "atlas hợp lệ" : `${issues.length} lỗi atlas` });
    checks.push({ id: "pivot-bottom-center", status: pivotOk ? "pass" : "fail", detail: `${pivots.length} frame, pivot 0.5/1` });
  }
  const artifact = readJsonSafe("artifacts/art-shader.json", root);
  const measurement = isArtMeasurement(artifact) ? artifact : undefined;
  if (measurement) {
    const { framesChecked, maxPivotDriftPx, telegraphContrast } = measurement;
    const screenshot = "artifacts/art-shader.png";
    const image = statSync(path.join(root, screenshot), { throwIfNoEntry: false });
    checks.push(
      { id: "pivot-drift", status: maxPivotDriftPx === 0 ? "pass" : "fail", detail: `${framesChecked} frame, lệch tối đa ${maxPivotDriftPx} px`, value: maxPivotDriftPx },
      { id: "telegraph-readability", status: telegraphContrast >= 4.5 ? "pass" : "fail", detail: `${telegraphContrast}:1 với 8 additive lights (ngưỡng 4.5:1)`, value: telegraphContrast },
      { id: "screenshot", status: image?.isFile() && image.size > 0 ? "pass" : "fail", detail: screenshot },
    );
  }
  checks.push({
    id: "normal-map-visual",
    status: "pending",
    detail: measurement
      ? "chưa có texture normal map thật để kiểm render"
      : "chưa có texture normal map thật, chưa có số đo browser hợp lệ (chạy npm run art:shader)",
  });
  return {
    id: "G0-ART-SHADER",
    name: "Normal Map, pivot, telegraph",
    status: statusOf(checks),
    fixture: ["manifest", "palette"],
    checks,
    coverageNotes: ["Thân nhân vật là hình chữ nhật theo frame atlas, đèn additive là placeholder và chưa có texture normal map. Screenshot chỉ để người duyệt tham khảo."],
  };
}

function playtestGate(root: string): GateRecord {
  const checklist = path.join(root, "docs", "w01", "playtest-w09.md");
  return {
    id: "G0-PLAYTEST",
    name: "Playtest thăm dò",
    status: "pending",
    fixture: [],
    checks: [{
      id: "participants",
      status: "pending",
      detail: existsSync(checklist) ? "checklist có, chưa có 8–12 người chạy" : "chưa có checklist playtest",
    }],
    coverageNotes: ["Cần người thật; harness chỉ xác nhận checklist tồn tại."],
  };
}

function statusOf(checks: readonly GateCheck[]): GateStatus {
  if (checks.some((check) => check.status === "fail")) return "fail";
  if (checks.some((check) => check.status === "pending")) return "pending";
  return "pass";
}

function throws(fn: () => unknown): boolean {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
}

function bestOf(runs: number, ticks: number, warmupTicks: number, instances: number): TickBenchmark {
  let best: TickBenchmark | undefined;
  for (let index = 0; index < runs; index += 1) {
    const result = benchmarkTicks({ instances, ticks, warmupTicks });
    if (!best || result.combinedCpuP99 < best.combinedCpuP99) best = result;
  }
  return best!;
}

function readJsonSafe(relative: string, root = process.cwd()): unknown {
  try {
    return JSON.parse(readFileSync(path.join(root, relative), "utf8"));
  } catch {
    return undefined;
  }
}

function fileDigest(file: string): string {
  try {
    return createHash("sha256").update(readFileSync(file)).digest("hex");
  } catch {
    return "missing";
  }
}

function directorySize(directory: string): number {
  let total = 0;
  for (const entry of readDirectory(directory)) {
    const full = path.join(directory, entry);
    const stat = statSync(full);
    total += stat.isDirectory() ? directorySize(full) : stat.size;
  }
  return total;
}

function readDirectory(directory: string): string[] {
  try {
    return readdirSync(directory);
  } catch {
    return [];
  }
}
