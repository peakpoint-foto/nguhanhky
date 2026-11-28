export const PLACEHOLDER_COLORS = {
  blocked: "#1b2029",
  lowObs: "#574a3c",
  safeZone: "#38bdf8",
  enemyTelegraph: "#ef4444",
  selfTelegraph: "#e0f2fe",
  player: "#4d88c4",
  monster: "#c97449",
  elite: "#992626",
  hitstun: "#facc15",
} as const;

export interface PlaceholderRect {
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
}

export interface PlaceholderTelegraph {
  radiusWu: number;
  halfAngleDeg: number;
  color: string;
  fillAlpha: number;
}

export function placeholderEntity(kind: "player" | "monster" | "elite", x: number, y: number): PlaceholderRect {
  const size = kind === "elite" ? 96 : 64;
  const color = PLACEHOLDER_COLORS[kind];
  return { x, y, width: size, height: size, color };
}

export function placeholderTelegraph(owner: "self" | "enemy", radiusWu = 96, halfAngleDeg = 60): PlaceholderTelegraph {
  if (owner === "self") {
    return { radiusWu, halfAngleDeg, color: PLACEHOLDER_COLORS.selfTelegraph, fillAlpha: 0 };
  }
  return { radiusWu, halfAngleDeg, color: PLACEHOLDER_COLORS.enemyTelegraph, fillAlpha: 0.42 };
}

export function placeholderMapCell(flag: "blocked" | "lowObs" | "safeZone" | "mob"): string {
  if (flag === "blocked") return PLACEHOLDER_COLORS.blocked;
  if (flag === "lowObs") return PLACEHOLDER_COLORS.lowObs;
  if (flag === "safeZone") return PLACEHOLDER_COLORS.safeZone;
  return "#2d3d31";
}
