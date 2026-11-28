import { createHash } from "node:crypto";
import { Pcg32 } from "../rng/pcg32.ts";

export interface InputCommand {
  seq: number;
  intendedTick: number;
}

export interface NetProfile {
  tickMs?: number;
  baseRttMs?: number;
  jitterMs?: number;
  lossPct?: number;
  seed?: string;
}

export interface InputBufferResult {
  samples: number;
  inWindow: number;
  late: number;
  dropped: number;
  ratio: number;
  p50DelayTicks: number;
  p99DelayTicks: number;
  hash: string;
}

export function simulateInputBuffer(commands: readonly InputCommand[], profile: NetProfile = {}): InputBufferResult {
  const { tickMs = 50, baseRttMs = 80, jitterMs = 15, lossPct = 1 } = profile;
  const rng = new Pcg32(profile.seed ?? "net-feel-seed");
  const loss = lossPct / 100;
  const delays: number[] = [];
  let inWindow = 0;
  let late = 0;
  let dropped = 0;

  for (const { intendedTick } of commands) {
    const sendMs = intendedTick * tickMs - tickMs;
    const delayMs = baseRttMs / 2 + (2 * rng.nextFloat() - 1) * jitterMs;
    let arrivalMs = sendMs + delayMs;
    if (rng.nextFloat() < loss) {
      arrivalMs += tickMs;
      if (rng.nextFloat() < loss) {
        dropped += 1;
        continue;
      }
    }
    const execTick = Math.max(0, Math.ceil(arrivalMs / tickMs));
    if (execTick <= intendedTick + 1) inWindow += 1;
    else late += 1;
    delays.push(execTick - intendedTick);
  }

  delays.sort((a, b) => a - b);
  const at = (q: number) => delays[Math.ceil(q * delays.length) - 1] ?? 0;
  const samples = commands.length;
  const body = {
    samples,
    inWindow,
    late,
    dropped,
    ratio: samples === 0 ? 0 : inWindow / samples,
    p50DelayTicks: at(0.5),
    p99DelayTicks: at(0.99),
  };
  return { ...body, hash: createHash("sha256").update(JSON.stringify(body)).digest("hex") };
}
