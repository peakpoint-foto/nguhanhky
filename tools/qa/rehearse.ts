import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { computeBuildHash, runRehearsal } from "../../packages/server/src/rehearsal.ts";

const root = process.cwd();
let head = "unknown";
try {
  head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
} catch {
  head = "no-git";
}
const record = runRehearsal({
  buildHash: computeBuildHash(root, head),
  root,
  perfTicks: 200,
  perfWarmup: 30,
});
const outDir = path.join(root, "artifacts");
mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, "w09-rehearsal.json");
writeFileSync(outFile, `${JSON.stringify(record, null, 2)}\n`);

console.log(`build ${record.buildHash} · config ${record.configVersion} · ${record.summary.overall}`);
for (const gate of record.gates) {
  console.log(`${gate.status.padEnd(7)} ${gate.id.padEnd(16)} ${gate.name}`);
  for (const check of gate.checks) {
    console.log(`        ${check.status.padEnd(7)} ${check.id}: ${check.detail}`);
  }
}
console.log(`record: ${path.relative(root, outFile)}`);
process.exit(record.summary.fail > 0 ? 1 : 0);
