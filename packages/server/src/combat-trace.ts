import { createHash } from "node:crypto";
import { calcDamage } from "../../shared/src/rules/damage.ts";
import { baiAHits } from "../../shared/src/rules/attack.ts";
import { Pcg32 } from "../../shared/src/rng/pcg32.ts";

export interface BaiAInput {
  targetHp: number;
  base: number;
  flat: number;
  bp: number;
  def: number;
  cycleTicks: number;
}

export interface BaiAHit {
  n: number;
  startTick: number;
  activeTick: number;
  damage: number;
  hpAfter: number;
}

export interface BaiAResult {
  damagePerHit: number;
  hitCount: number;
  finalHp: number;
  lastActiveTick: number;
  hits: BaiAHit[];
  hash: string;
}

export interface BaiBInput {
  hitCount: number;
  cycleTicks: number;
  playerHp: number;
  counterDamage: number;
}

export interface BaiBWindow {
  windowIndex: number;
  hitTick: number;
  telegraphStartTick: number;
  impactTick: number;
  damage: number;
  valid: boolean;
  playerHpAfter: number;
}

export interface BaiBResult {
  windows: BaiBWindow[];
  damageTaken: number;
  playerHpAfter: number;
  survived: boolean;
  hash: string;
}

export function runBaiA(input: BaiAInput): BaiAResult {
  const damagePerHit = calcDamage({
    base: input.base,
    flat: input.flat,
    bp: input.bp,
    def: input.def,
  });
  const { hitCount, hits } = baiAHits(input.targetHp, damagePerHit, input.cycleTicks);
  let hp = input.targetHp;
  const trace: BaiAHit[] = hits.map((hit) => {
    hp = Math.max(0, hp - damagePerHit);
    return { ...hit, damage: damagePerHit, hpAfter: hp };
  });
  const lastActiveTick = trace.length > 0 ? trace[trace.length - 1].activeTick : 0;
  const body = { damagePerHit, hitCount, finalHp: hp, lastActiveTick, hits: trace };
  return { ...body, hash: hashObject(body) };
}

export function runBaiB(input: BaiBInput): BaiBResult {
  let hp = input.playerHp;
  const windows: BaiBWindow[] = [];
  for (let index = 0; index < input.hitCount; index += 1) {
    const hitTick = index * input.cycleTicks;
    hp = Math.max(0, hp - input.counterDamage);
    windows.push({
      windowIndex: index + 1,
      hitTick,
      telegraphStartTick: hitTick + 20,
      impactTick: hitTick + 30,
      damage: input.counterDamage,
      valid: true,
      playerHpAfter: hp,
    });
    if (hp === 0) break;
  }
  const damageTaken = windows.reduce((total, window) => total + window.damage, 0);
  const body = { windows, damageTaken, playerHpAfter: hp, survived: hp > 0 };
  return { ...body, hash: hashObject(body) };
}

export interface BaiBBuildInput extends BaiAInput {
  playerHp: number;
  counterDamage: number;
}

export function runBaiBForBuild(input: BaiBBuildInput): BaiBResult {
  const baiA = runBaiA(input);
  return runBaiB({
    hitCount: baiA.hitCount,
    cycleTicks: input.cycleTicks,
    playerHp: input.playerHp,
    counterDamage: input.counterDamage,
  });
}

export function compareBaiB(fast: BaiBResult, heavy: BaiBResult): "fast" | "heavy" | "tie" {
  if (fast.playerHpAfter === heavy.playerHpAfter) return "tie";
  if (!fast.survived && heavy.survived) return "heavy";
  if (fast.survived && !heavy.survived) return "fast";
  return fast.playerHpAfter > heavy.playerHpAfter ? "fast" : "heavy";
}

export interface SeedReplay {
  seed: string;
  values: number[];
  hash: string;
}

export interface BaiBReplayInput extends BaiBBuildInput {
  seed: string;
  hitstunTicks?: number;
}

export interface BaiBReplayWindowLog {
  windowIndex: number;
  inputA: number;
  inputB: number;
  blockedByHitstun: boolean;
}

export interface BaiBReplayResult {
  seed: string;
  trace: BaiBResult;
  inputLog: BaiBReplayWindowLog[];
  inputLogHash: string;
  delayedWindows: number;
  hash: string;
}

export function runBaiBReplay(input: BaiBReplayInput): BaiBReplayResult {
  const rng = new Pcg32(input.seed);
  const hitstunTicks = input.hitstunTicks ?? 3;
  const trace = runBaiBForBuild(input);
  let stunnedUntil = -1;
  let delayedWindows = 0;
  const inputLog = trace.windows.map((window) => {
    const inputA = rng.nextUint32();
    const inputB = rng.nextUint32();
    const blockedByHitstun = window.telegraphStartTick < stunnedUntil;
    if (blockedByHitstun) delayedWindows += 1;
    stunnedUntil = window.impactTick + hitstunTicks;
    return { windowIndex: window.windowIndex, inputA, inputB, blockedByHitstun };
  });
  const inputLogHash = hashObject({ seed: input.seed, inputLog });
  return {
    seed: input.seed,
    trace,
    inputLog,
    inputLogHash,
    delayedWindows,
    hash: hashObject({ traceHash: trace.hash, inputLogHash }),
  };
}

export function runSeedReplay(seed: string, count = 16): SeedReplay {
  const rng = new Pcg32(seed);
  const values = Array.from({ length: count }, () => rng.nextUint32());
  return { seed, values, hash: hashObject({ seed, values }) };
}

function hashObject(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
