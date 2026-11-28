export const CONFIG_VERSION = "content-0.1.0";

export const TICK = {
  rate: 20,
  ms: 50,
} as const;

export const LEVELS = [
  { level: 1, expToNext: 60, cumulativeExp: 0, hpMax: 100, manaMax: 46, staminaMax: 1000, potentialPoints: 0 },
  { level: 2, expToNext: 80, cumulativeExp: 60, hpMax: 105, manaMax: 52, staminaMax: 1000, potentialPoints: 3 },
  { level: 3, expToNext: 100, cumulativeExp: 140, hpMax: 110, manaMax: 58, staminaMax: 1000, potentialPoints: 6 },
  { level: 4, expToNext: 120, cumulativeExp: 240, hpMax: 115, manaMax: 64, staminaMax: 1000, potentialPoints: 9 },
  { level: 5, expToNext: 140, cumulativeExp: 360, hpMax: 120, manaMax: 70, staminaMax: 1000, potentialPoints: 12 },
  { level: 6, expToNext: 170, cumulativeExp: 500, hpMax: 125, manaMax: 76, staminaMax: 1000, potentialPoints: 15 },
  { level: 7, expToNext: 180, cumulativeExp: 670, hpMax: 130, manaMax: 82, staminaMax: 1000, potentialPoints: 18 },
  { level: 8, expToNext: 190, cumulativeExp: 850, hpMax: 135, manaMax: 88, staminaMax: 1000, potentialPoints: 21 },
  { level: 9, expToNext: 240, cumulativeExp: 1040, hpMax: 140, manaMax: 94, staminaMax: 1000, potentialPoints: 24 },
  { level: 10, expToNext: 300, cumulativeExp: 1280, hpMax: 145, manaMax: 100, staminaMax: 1000, potentialPoints: 27 },
  { level: 11, expToNext: 360, cumulativeExp: 1580, hpMax: 150, manaMax: 106, staminaMax: 1000, potentialPoints: 30 },
  { level: 12, expToNext: 0, cumulativeExp: 1940, hpMax: 155, manaMax: 112, staminaMax: 1000, potentialPoints: 33 },
] as const;

export const MAX_LEVEL = 12;

export const BUILDS = {
  fast: { attackSpeedPct: 43, flat: 8 },
  heavy: { attackSpeedPct: 1, flat: 22 },
} as const;

export const ATTACKS = {
  basic: {
    base: 45,
    windupTicks: 3,
    activeTicks: 1,
    arcRadiusWu: 96,
    arcHalfAngleDeg: 60,
    baseHitstunTicks: 4,
    manaCost: 0,
    cooldownTicks: 0,
  },
  tramPhong: {
    base: 140,
    windupTicks: 10,
    activeTicks: 2,
    recoveryTicks: 4,
    totalTicks: 16,
    arcRadiusWu: 180,
    arcHalfAngleDeg: 45,
    baseHitstunTicks: 6,
    chillTicks: 60,
    manaCost: 25,
    cooldownTicks: 80,
  },
  khinhCong: {
    windupTicks: 0,
    activeTicks: 5,
    recoveryTicks: 1,
    totalTicks: 6,
    stepWu: 48,
    totalWu: 240,
    staminaCost: 40,
    cooldownTicks: 30,
    iFrames: false,
  },
} as const;

export const ATTACK_SPEED_BREAKPOINTS = [
  { pct: 0, cycleTicks: 20 },
  { pct: 1, cycleTicks: 19 },
  { pct: 6, cycleTicks: 18 },
  { pct: 12, cycleTicks: 17 },
  { pct: 18, cycleTicks: 16 },
  { pct: 26, cycleTicks: 15 },
  { pct: 34, cycleTicks: 14 },
  { pct: 43, cycleTicks: 13 },
  { pct: 54, cycleTicks: 12 },
  { pct: 67, cycleTicks: 11 },
  { pct: 82, cycleTicks: 10 },
  { pct: 101, cycleTicks: 9 },
  { pct: 123, cycleTicks: 8 },
  { pct: 151, cycleTicks: 7 },
] as const;

export const REGEN = {
  combatWindowTicks: 100,
  delayAfterCombatTicks: 60,
  firstRegenOffsetTicks: 160,
  freshSpawnOffsetTicks: 60,
  intervalTicks: 20,
  percent: 5,
  minAmount: 1,
} as const;

export const POTION = {
  durationTicks: 60,
  tickValue: 1,
  slotMax: 5,
  startCount: 5,
  safeZoneRefill: 5,
  refreshWindowTicks: 60,
} as const;

export const ELEMENTS = ["Kim", "Thủy", "Mộc", "Hỏa", "Thổ"] as const;
export type Element = (typeof ELEMENTS)[number];

export const GENERATES: Record<Element, Element> = {
  Kim: "Thủy",
  Thủy: "Mộc",
  Mộc: "Hỏa",
  Hỏa: "Thổ",
  Thổ: "Kim",
};

export const PAIRS = [
  { pair: 1, slots: ["armor", "amulet"], element: "Hỏa", receivesFromPair: 5, requiredSourceElement: "Mộc" },
  { pair: 2, slots: ["helm", "heart_mirror"], element: "Thổ", receivesFromPair: 1, requiredSourceElement: "Hỏa" },
  { pair: 3, slots: ["boots", "ring_top"], element: "Kim", receivesFromPair: 2, requiredSourceElement: "Thổ" },
  { pair: 4, slots: ["bracer", "pendant"], element: "Thủy", receivesFromPair: 3, requiredSourceElement: "Kim" },
  { pair: 5, slots: ["belt", "ring_bottom"], element: "Mộc", receivesFromPair: 4, requiredSourceElement: "Thủy" },
] as const;

export const STAT_CAPS = {
  resistanceMaxPct: 75,
  resistanceMinPct: -50,
  attackSpeedMinPct: 0,
  attackSpeedMaxPct: 200,
  effectDurationReductionMaxPct: 80,
} as const;

export const STAMINA = {
  storageScale: 10,
  max: 1000,
  regenPerTick: 15,
  chillRegenPattern: [7, 8] as const,
} as const;

export const AFFIX_POOLS = {
  weapon: [
    { type: "Atk", min: 2, max: 6 },
    { type: "Def", min: 2, max: 6 },
    { type: "MaxHp", min: 10, max: 30 },
    { type: "Speed", min: 1, max: 3 },
    { type: "Accuracy", min: 2, max: 5 },
  ],
  armor: [
    { type: "MaxHp", min: 10, max: 30 },
    { type: "Def", min: 2, max: 6 },
    { type: "MaxMana", min: 3, max: 8 },
    { type: "Dodge", min: 1, max: 3 },
    { type: "Tgph", min: 5, max: 15 },
  ],
  helm: [
    { type: "MaxHp", min: 10, max: 30 },
    { type: "Def", min: 2, max: 6 },
    { type: "MaxMana", min: 3, max: 8 },
    { type: "Dodge", min: 1, max: 3 },
    { type: "Tgph", min: 5, max: 15 },
  ],
  heart_mirror: [
    { type: "MaxHp", min: 10, max: 30 },
    { type: "Def", min: 2, max: 6 },
    { type: "MaxMana", min: 3, max: 8 },
    { type: "Dodge", min: 1, max: 3 },
    { type: "Tgph", min: 5, max: 15 },
  ],
  amulet: [
    { type: "MaxHp", min: 10, max: 30 },
    { type: "MaxMana", min: 3, max: 8 },
    { type: "Accuracy", min: 2, max: 5 },
    { type: "Luck", min: 1, max: 3 },
    { type: "AllResist", min: 1, max: 3 },
  ],
} as const;

export const DURABILITY = {
  max: 100,
  hitsPerPoint: 10,
  lossOnDeath: 0,
  repairCoinPerPoint: 1,
  freeUntilFirstArenaWin: true,
} as const;

export const REROLL = {
  tpBase: 1,
  tpStepEvery: 2,
  tpMax: 8,
  coinBase: 20,
  coinStep: 10,
  coinMax: 160,
  capTurn: 15,
} as const;

export const DROP = {
  pDropPerAttempt: 0.5,
  guaranteeAfterMisses: 2,
  maxAttemptsPerItem: 3,
  slotWeights: {
    weapon: 0.2,
    armor: 0.2,
    helm: 0.2,
    amulet: 0.2,
    heart_mirror: 0.2,
  },
  guaranteedFirstWinItem: true,
  salvageTpTier1: 1,
} as const;

export const FIRST_WIN = {
  coin: 50,
  guaranteedItem: true,
  tpFromSalvage: 1,
} as const;

export const ARENA_PRESETS = [
  { id: "fast", attackSpeedPct: 43, baseDamage: 48, hiddenPct: 10, damageAfterHidden: 53 },
  { id: "heavy", attackSpeedPct: 1, baseDamage: 61, hiddenPct: 10, damageAfterHidden: 67 },
] as const;

export const TGPH_REWARD = {
  items: 3,
  perItem: 5,
  total: 15,
} as const;

export const WIRE = {
  protocolVersion: 0x0201,
  subprotocol: "nhk.v1.2",
  rpcRequest: 0x20,
  rpcResponse: 0x21,
} as const;

export const MAP = {
  cols: 64,
  rows: 64,
  tileSizeWu: 64,
  worldMin: 0,
  worldMax: 4095,
  tilePx: [96, 48] as const,
  projection: {
    x: 0.75,
    y: 0.375,
    z: 0.6495,
  },
} as const;

export const MANIFEST = {
  schemaVersion: "1.2.0",
  directions: ["SE", "S", "SW", "W", "NW", "N", "NE", "E"] as const,
  frameSizes: {
    character: { width: 64, height: 64, pivotX: 32, pivotY: 52 },
    monster: { width: 64, height: 64, pivotX: 32, pivotY: 52 },
    elite: { width: 96, height: 96, pivotX: 48, pivotY: 76 },
    tile: { width: 96, height: 48, pivotX: 48, pivotY: 24 },
    icon: { width: 32, height: 32, pivotX: 0, pivotY: 0 },
  },
} as const;

const FINGERPRINT = JSON.stringify({
  TICK,
  LEVELS,
  MAX_LEVEL,
  BUILDS,
  ATTACKS,
  ATTACK_SPEED_BREAKPOINTS,
  REGEN,
  POTION,
  ELEMENTS,
  GENERATES,
  PAIRS,
  STAT_CAPS,
  STAMINA,
  DURABILITY,
  AFFIX_POOLS,
  REROLL,
  DROP,
  FIRST_WIN,
  ARENA_PRESETS,
  TGPH_REWARD,
  WIRE,
  MAP,
  MANIFEST,
});

function fnv1a(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

export const CONFIG_HASH = fnv1a(FINGERPRINT).toString(16).padStart(8, "0");
export const CONFIG_VERSION_FULL = `${CONFIG_VERSION}+${CONFIG_HASH}`;

export const CONTENT = {
  configVersion: CONFIG_VERSION,
  configVersionFull: CONFIG_VERSION_FULL,
  tick: TICK,
  levels: LEVELS,
  maxLevel: MAX_LEVEL,
  builds: BUILDS,
  attacks: ATTACKS,
  attackSpeedBreakpoints: ATTACK_SPEED_BREAKPOINTS,
  regen: REGEN,
  potion: POTION,
  elements: ELEMENTS,
  generates: GENERATES,
  pairs: PAIRS,
  statCaps: STAT_CAPS,
  stamina: STAMINA,
  durability: DURABILITY,
  reroll: REROLL,
  drop: DROP,
  firstWin: FIRST_WIN,
  arenaPresets: ARENA_PRESETS,
  tgphReward: TGPH_REWARD,
  wire: WIRE,
  map: MAP,
  manifest: MANIFEST,
} as const;
