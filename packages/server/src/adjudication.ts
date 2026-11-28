import { createHmac, timingSafeEqual } from "node:crypto";

export function assertAdjudicationSecret(secret: string): void {
  if (typeof secret !== "string" || secret.length < 16 || new Set(secret).size < 8) {
    throw new Error("WEAK_ADJUDICATION_SECRET");
  }
}

export function runTraceDigest(secret: string, runId: string, sequence: number): string {
  assertAdjudicationSecret(secret);
  return createHmac("sha256", secret).update(`${runId}:${sequence}`).digest("hex");
}

export function adjudicationToken(secret: string, runId: string, outcome: string, traceHash: string): string {
  assertAdjudicationSecret(secret);
  return createHmac("sha256", secret).update(`${runId}:${outcome}:${traceHash}`).digest("hex");
}

export function verifyAdjudication(
  secret: string,
  token: string,
  runId: string,
  outcome: string,
  traceHash: string,
): boolean {
  if (typeof token !== "string") return false;
  const expected = adjudicationToken(secret, runId, outcome, traceHash);
  const left = Buffer.from(expected);
  const right = Buffer.from(token);
  return left.length === right.length && timingSafeEqual(left, right);
}
