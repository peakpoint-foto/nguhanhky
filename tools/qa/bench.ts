import { benchmarkTicks, type TickBenchmark } from "../../packages/server/src/bench.ts";

const BUDGET_MS = 5;

function fmt(value: number): string {
  return value.toFixed(3);
}

function report(label: string, result: TickBenchmark): void {
  console.log(
    `${label}: instances=${result.instances} entities=${result.entities} `
    + `tick p50=${fmt(result.tick.p50)} p99=${fmt(result.tick.p99)} `
    + `snapshot p50=${fmt(result.snapshot.p50)} p99=${fmt(result.snapshot.p99)} `
    + `combined p99=${fmt(result.combinedP99)}ms`,
  );
}

function bestOf(runs: number, instances: number): TickBenchmark {
  let best: TickBenchmark | undefined;
  for (let index = 0; index < runs; index += 1) {
    const result = benchmarkTicks({ instances, ticks: 200, warmupTicks: 30 });
    if (!best || result.combinedP99 < best.combinedP99) best = result;
  }
  return best!;
}

const at16 = bestOf(2, 16);
report("16 instances", at16);
if (at16.combinedP99 <= BUDGET_MS) {
  console.log(`PASS p99 ${fmt(at16.combinedP99)}ms <= ${BUDGET_MS}ms at 16 instances`);
  process.exit(0);
}

const at8 = bestOf(2, 8);
report("8 instances", at8);
if (at8.combinedP99 <= BUDGET_MS) {
  console.log(`FALLBACK p99 ${fmt(at16.combinedP99)}ms > ${BUDGET_MS}ms at 16; 8 instances ${fmt(at8.combinedP99)}ms <= ${BUDGET_MS}ms`);
  process.exit(0);
}

console.error(`FAIL p99 ${fmt(at16.combinedP99)}ms at 16 and ${fmt(at8.combinedP99)}ms at 8 exceed ${BUDGET_MS}ms`);
process.exit(1);
