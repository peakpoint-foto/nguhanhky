import { mkdirSync, writeFileSync } from "node:fs";
import { runEconSim } from "../../packages/server/src/econ-sim.ts";

const result = runEconSim();
mkdirSync("artifacts", { recursive: true });
writeFileSync("artifacts/econ-sim.json", `${JSON.stringify(result, null, 2)}\n`);

for (const [metric, value] of Object.entries(result.metrics)) {
  console.log(`${metric}: ${value}`);
}
console.log(`assumptions: ${result.assumptions.length}`);
