import { performance } from "node:perf_hooks";
import { InstanceManager, type InstancePlayer } from "./instance.ts";
import { encodeSnapshotDelta, type EntitySnapshot } from "../../shared/src/protocol/codec.ts";

export interface Percentiles {
  samples: number;
  mean: number;
  p50: number;
  p90: number;
  p99: number;
  max: number;
}

export interface BenchOptions {
  instances?: number;
  entitiesPerInstance?: number;
  clients?: number;
  ticks?: number;
  warmupTicks?: number;
}

export interface TickBenchmark {
  instances: number;
  entitiesPerInstance: number;
  entities: number;
  tick: Percentiles;
  snapshot: Percentiles;
  combinedP99: number;
  tickCpu: Percentiles;
  snapshotCpu: Percentiles;
  combinedCpuP99: number;
}

export function percentiles(values: readonly number[]): Percentiles {
  if (values.length === 0) throw new Error("NO_SAMPLES");
  const sorted = [...values].sort((a, b) => a - b);
  const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))];
  const mean = sorted.reduce((sum, value) => sum + value, 0) / sorted.length;
  return { samples: sorted.length, mean, p50: at(0.5), p90: at(0.9), p99: at(0.99), max: sorted[sorted.length - 1] };
}

export function benchmarkTicks(options: BenchOptions = {}): TickBenchmark {
  const instances = options.instances ?? 16;
  const entitiesPerInstance = options.entitiesPerInstance ?? 256;
  const clients = options.clients ?? instances;
  const ticks = options.ticks ?? 300;
  const warmupTicks = options.warmupTicks ?? 50;

  const manager = new InstanceManager(instances);
  const players = new Map<string, readonly InstancePlayer[]>();
  for (let index = 0; index < instances; index += 1) {
    const id = `bench-${index}`;
    const instance = manager.create(id);
    for (let entity = 0; entity < entitiesPerInstance; entity += 1) {
      instance.spawnMob(entity, 200 + (entity % 16) * 48, 200 + Math.floor(entity / 16) * 48);
    }
    players.set(id, [{ id: "p1", x: 512, y: 512, alive: true }]);
  }

  const tickSamples: number[] = [];
  const tickCpuSamples: number[] = [];
  for (let tick = 0; tick < warmupTicks + ticks; tick += 1) {
    const cpuStart = tick >= warmupTicks ? process.cpuUsage() : undefined;
    const start = performance.now();
    manager.tickAll(players);
    const elapsed = performance.now() - start;
    if (cpuStart) {
      const { user, system } = process.cpuUsage(cpuStart);
      tickSamples.push(elapsed);
      tickCpuSamples.push((user + system) / 1000);
    }
  }

  const snapshotEntities: EntitySnapshot[] = Array.from({ length: entitiesPerInstance }, (_, entity) => ({
    entityId: entity + 1,
    x: 512 + (entity % 16) * 32,
    y: 512 + Math.floor(entity / 16) * 32,
    dirQ: 0,
    flags: 0,
    hp: 145,
    maxHp: 145,
    mana: 100,
    entityType: 1,
  }));
  const snapshotSamples: number[] = [];
  const snapshotCpuSamples: number[] = [];
  for (let tick = 0; tick < warmupTicks + ticks; tick += 1) {
    const cpuStart = tick >= warmupTicks ? process.cpuUsage() : undefined;
    const start = performance.now();
    for (let client = 0; client < clients; client += 1) {
      encodeSnapshotDelta({
        serverTick: tick,
        ackSeq: tick,
        lastResolvedMoveSeq: tick,
        entities: snapshotEntities,
      });
    }
    const elapsed = performance.now() - start;
    if (cpuStart) {
      const { user, system } = process.cpuUsage(cpuStart);
      snapshotSamples.push(elapsed);
      snapshotCpuSamples.push((user + system) / 1000);
    }
  }

  const tickStats = percentiles(tickSamples);
  const snapshotStats = percentiles(snapshotSamples);
  const tickCpu = percentiles(tickCpuSamples);
  const snapshotCpu = percentiles(snapshotCpuSamples);
  return {
    instances,
    entitiesPerInstance,
    entities: instances * entitiesPerInstance,
    tick: tickStats,
    snapshot: snapshotStats,
    combinedP99: tickStats.p99 + snapshotStats.p99,
    tickCpu,
    snapshotCpu,
    combinedCpuP99: tickCpu.p99 + snapshotCpu.p99,
  };
}

export function decideInstanceLimit(budgetMs = 5): 16 | 8 {
  const at16 = benchmarkTicks({ instances: 16 });
  if (at16.combinedCpuP99 <= budgetMs) return 16;
  const at8 = benchmarkTicks({ instances: 8 });
  if (at8.combinedCpuP99 <= budgetMs) return 8;
  return 8;
}
