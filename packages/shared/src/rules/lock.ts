export type LockOperation = "reroll" | "repair" | "salvage";
export type LockFeeSource = "tp_locked" | "tp_open" | "coin_locked" | "coin_open";

export interface LockInput {
  itemLocked: boolean;
  operation: LockOperation;
  feeSource?: LockFeeSource;
  tpLocked?: number;
  tpOpen?: number;
}

export interface LockResult {
  itemLockedAfter: boolean;
  tpGained?: "tp_locked" | "tp_open";
  requiresExplicitFeeSource?: boolean;
}

export function resultLocked(components: readonly boolean[]): boolean {
  return components.some(Boolean);
}

export function resolveLock(input: LockInput): LockResult {
  if (input.operation === "salvage") {
    return {
      itemLockedAfter: input.itemLocked,
      tpGained: input.itemLocked ? "tp_locked" : "tp_open",
    };
  }
  const feeLocked = input.feeSource?.endsWith("_locked") ?? false;
  const hasLocked = (input.tpLocked ?? 0) > 0;
  const hasOpen = (input.tpOpen ?? 0) > 0;
  return {
    itemLockedAfter: input.itemLocked || feeLocked,
    requiresExplicitFeeSource: hasLocked && hasOpen && input.feeSource === undefined,
  };
}

export function canAffordLocked(balance: number, price: number): boolean {
  return balance >= price;
}

export interface SpendResult {
  ok: boolean;
  balance: number;
  error?: "NOT_ENOUGH_FUNDS";
}

export function spendLocked(balance: number, price: number): SpendResult {
  if (balance < price) return { ok: false, balance, error: "NOT_ENOUGH_FUNDS" };
  return { ok: true, balance: balance - price };
}
