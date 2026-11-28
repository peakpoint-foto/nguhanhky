export interface DamageInput {
  base: number;
  flat: number;
  bp: number;
  def: number;
}

export interface DamageParts {
  numerator: number;
  denominator: number;
  quotient: number;
}

export function damageParts(input: DamageInput): DamageParts {
  const numerator = (input.base + input.flat) * (10000 + input.bp) * 100;
  const denominator = 10000 * (100 + input.def);
  return { numerator, denominator, quotient: Math.floor(numerator / denominator) };
}

export function calcDamage(input: DamageInput): number {
  return Math.max(1, damageParts(input).quotient);
}

export function reduceDurationTicks(baseTicks: number, bp: number): number {
  return Math.ceil((baseTicks * (10000 - Math.min(bp, 8000))) / 10000);
}
