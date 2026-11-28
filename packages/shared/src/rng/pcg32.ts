const MASK64 = (1n << 64n) - 1n;
const MULTIPLIER = 6364136223846793005n;

export class Pcg32 {
  private state: bigint;
  private increment: bigint;

  constructor(seed: bigint | string, stream = 1n) {
    const seedValue = typeof seed === "string" ? seedToBigInt(seed) : seed;
    this.increment = ((stream << 1n) | 1n) & MASK64;
    this.state = 0n;
    this.nextUint32();
    this.state = (this.state + seedValue) & MASK64;
    this.nextUint32();
  }

  nextUint32(): number {
    const oldState = this.state;
    this.state = (oldState * MULTIPLIER + this.increment) & MASK64;
    const xorshifted = Number(((oldState >> 18n) ^ oldState) >> 27n) >>> 0;
    const rot = Number(oldState >> 59n);
    return ((xorshifted >>> rot) | (xorshifted << ((-rot) & 31))) >>> 0;
  }

  nextFloat(): number {
    return this.nextUint32() / 0x100000000;
  }

  nextInt(minInclusive: number, maxExclusive: number): number {
    return minInclusive + Math.floor(this.nextFloat() * (maxExclusive - minInclusive));
  }

  snapshot(): { state: bigint; increment: bigint } {
    return { state: this.state, increment: this.increment };
  }

  restore(snapshot: { state: bigint; increment: bigint }): void {
    this.state = snapshot.state;
    this.increment = snapshot.increment;
  }
}

function seedToBigInt(seed: string): bigint {
  if (/^\d+$/.test(seed)) return BigInt(seed);
  let hash = 1469598103934665603n;
  for (const char of seed) {
    hash ^= BigInt(char.codePointAt(0) ?? 0);
    hash = (hash * 1099511628211n) & MASK64;
  }
  return hash;
}
