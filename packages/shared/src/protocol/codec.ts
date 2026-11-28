export const OPCODE = {
  MOVE_TO: 0x01,
  CAST_SKILL: 0x02,
  DASH: 0x03,
  PING: 0x04,
  PREVIEW_REROLL: 0x05,
  APPLY_REROLL: 0x06,
  PREVIEW_REPAIR: 0x07,
  APPLY_REPAIR: 0x08,
  WELCOME: 0x10,
  SNAPSHOT_DELTA: 0x11,
  TELEGRAPH_SPAWN: 0x12,
  COMBAT_EVENT: 0x13,
  PONG: 0x14,
  TELEGRAPH_CANCEL: 0x15,
  ACTION_RESULT: 0x16,
  SNAPSHOT_FULL: 0x17,
  ITEM_RESULT: 0x18,
} as const;

export const PROTOCOL_VERSION = 0x0201;
export const SUBPROTOCOL = "nhk.v1.2";
export const MAX_COORD = 4095;

export interface MoveTo {
  type: "MOVE_TO";
  seq: number;
  x: number;
  y: number;
  clientTickLow: number;
}

export interface CastSkill {
  type: "CAST_SKILL";
  seq: number;
  skillId: number;
  aimQ: number;
  clientTickLow: number;
}

export interface Dash {
  type: "DASH";
  seq: number;
  dirQ: number;
  clientTickLow: number;
}

export interface Ping {
  type: "PING";
  clientTimeMs: number;
}

export interface Welcome {
  type: "WELCOME";
  version: number;
  selfId: number;
  serverTick: number;
  mapId: number;
  x: number;
  y: number;
}

export interface TelegraphSpawn {
  type: "TELEGRAPH_SPAWN";
  castId: number;
  startTick: number;
  impactTick: number;
  casterId: number;
  skillId: number;
  originX: number;
  originY: number;
  dirQ: number;
}

export interface CombatEvent {
  type: "COMBAT_EVENT";
  serverTick: number;
  castId: number;
  attackerId: number;
  targetId: number;
  damage: number;
  hitstunTicks: number;
  chillTicks: number;
}

export interface Pong {
  type: "PONG";
  clientTimeMs: number;
  serverTick: number;
}

export interface TelegraphCancel {
  type: "TELEGRAPH_CANCEL";
  castId: number;
  serverTick: number;
}

export interface ActionResult {
  type: "ACTION_RESULT";
  seq: number;
  resolutionTick: number;
  outcome: number;
}

export type ItemRpcType = "PREVIEW_REROLL" | "APPLY_REROLL" | "PREVIEW_REPAIR" | "APPLY_REPAIR";

export interface ItemRpc {
  type: ItemRpcType;
  seq: number;
  itemId: string;
  affixIndex: number;
  expectedRevision: number;
  feeSource: "locked" | "open";
}

export interface ItemResult {
  type: "ITEM_RESULT";
  seq: number;
  requestOpcode: number;
  ok: boolean;
  revision: number;
  payload: string;
}

export interface EntitySnapshot {
  entityId: number;
  x?: number;
  y?: number;
  dirQ?: number;
  flags?: number;
  hp?: number;
  maxHp?: number;
  stamina?: number;
  skillId?: number;
  phaseTicksLeft?: number;
  despawn?: boolean;
  mana?: number;
  entityType?: number;
  phaseStartTick?: number;
  phaseDurationTicks?: number;
}

export interface SnapshotDelta {
  type: "SNAPSHOT_DELTA";
  serverTick: number;
  ackSeq: number;
  lastResolvedMoveSeq: number;
  entities: EntitySnapshot[];
}

export interface SnapshotFull {
  type: "SNAPSHOT_FULL";
  serverTick: number;
  ackSeq: number;
  lastResolvedMoveSeq: number;
  entities: EntitySnapshot[];
}

export type Packet =
  | MoveTo
  | CastSkill
  | Dash
  | Ping
  | Welcome
  | TelegraphSpawn
  | CombatEvent
  | Pong
  | TelegraphCancel
  | ActionResult
  | ItemRpc
  | ItemResult
  | SnapshotDelta
  | SnapshotFull;

const ENTITY_BITS = {
  POSITION: 0,
  DIRECTION: 1,
  FLAGS: 2,
  HP: 3,
  STAMINA: 4,
  ACTION: 5,
  DESPAWN: 6,
  MANA: 7,
  ENTITY_TYPE: 8,
  PHASE_START: 9,
  PHASE_DURATION: 10,
} as const;

export function encodeMoveTo(packet: Omit<MoveTo, "type">): Uint8Array {
  const bytes = new Uint8Array(11);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, OPCODE.MOVE_TO);
  view.setUint32(1, packet.seq, true);
  view.setUint16(5, assertCoord(packet.x), true);
  view.setUint16(7, assertCoord(packet.y), true);
  view.setUint16(9, packet.clientTickLow & 0xffff, true);
  return bytes;
}

export function encodeCastSkill(packet: Omit<CastSkill, "type">): Uint8Array {
  const bytes = new Uint8Array(10);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, OPCODE.CAST_SKILL);
  view.setUint32(1, packet.seq, true);
  view.setUint8(5, packet.skillId);
  view.setInt16(6, packet.aimQ, true);
  view.setUint16(8, packet.clientTickLow & 0xffff, true);
  return bytes;
}

export function encodeDash(packet: Omit<Dash, "type">): Uint8Array {
  const bytes = new Uint8Array(9);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, OPCODE.DASH);
  view.setUint32(1, packet.seq, true);
  view.setInt16(5, packet.dirQ, true);
  view.setUint16(7, packet.clientTickLow & 0xffff, true);
  return bytes;
}

export function encodePing(packet: Omit<Ping, "type">): Uint8Array {
  const bytes = new Uint8Array(9);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, OPCODE.PING);
  view.setFloat64(1, packet.clientTimeMs, true);
  return bytes;
}

export function encodeWelcome(packet: Omit<Welcome, "type">): Uint8Array {
  const bytes = new Uint8Array(15);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, OPCODE.WELCOME);
  view.setUint16(1, packet.version, true);
  view.setUint16(3, packet.selfId, true);
  view.setUint32(5, packet.serverTick, true);
  view.setUint16(9, packet.mapId, true);
  view.setUint16(11, assertCoord(packet.x), true);
  view.setUint16(13, assertCoord(packet.y), true);
  return bytes;
}

export function encodeTelegraphSpawn(packet: Omit<TelegraphSpawn, "type">): Uint8Array {
  const bytes = new Uint8Array(22);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, OPCODE.TELEGRAPH_SPAWN);
  view.setUint32(1, packet.castId, true);
  view.setUint32(5, packet.startTick, true);
  view.setUint32(9, packet.impactTick, true);
  view.setUint16(13, packet.casterId, true);
  view.setUint8(15, packet.skillId);
  view.setUint16(16, assertCoord(packet.originX), true);
  view.setUint16(18, assertCoord(packet.originY), true);
  view.setInt16(20, packet.dirQ, true);
  return bytes;
}

export function encodeCombatEvent(packet: Omit<CombatEvent, "type">): Uint8Array {
  const bytes = new Uint8Array(19);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, OPCODE.COMBAT_EVENT);
  view.setUint32(1, packet.serverTick, true);
  view.setUint32(5, packet.castId, true);
  view.setUint16(9, packet.attackerId, true);
  view.setUint16(11, packet.targetId, true);
  view.setUint16(13, packet.damage, true);
  view.setUint16(15, packet.hitstunTicks, true);
  view.setUint16(17, packet.chillTicks, true);
  return bytes;
}

export function encodePong(packet: Omit<Pong, "type">): Uint8Array {
  const bytes = new Uint8Array(13);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, OPCODE.PONG);
  view.setFloat64(1, packet.clientTimeMs, true);
  view.setUint32(9, packet.serverTick, true);
  return bytes;
}

export function encodeTelegraphCancel(packet: Omit<TelegraphCancel, "type">): Uint8Array {
  const bytes = new Uint8Array(9);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, OPCODE.TELEGRAPH_CANCEL);
  view.setUint32(1, packet.castId, true);
  view.setUint32(5, packet.serverTick, true);
  return bytes;
}

export function encodeActionResult(packet: Omit<ActionResult, "type">): Uint8Array {
  const bytes = new Uint8Array(10);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, OPCODE.ACTION_RESULT);
  view.setUint32(1, packet.seq, true);
  view.setUint32(5, packet.resolutionTick, true);
  view.setUint8(9, packet.outcome);
  return bytes;
}

const ITEM_RPC_OPCODES: Record<ItemRpcType, number> = {
  PREVIEW_REROLL: OPCODE.PREVIEW_REROLL,
  APPLY_REROLL: OPCODE.APPLY_REROLL,
  PREVIEW_REPAIR: OPCODE.PREVIEW_REPAIR,
  APPLY_REPAIR: OPCODE.APPLY_REPAIR,
};

export function encodeItemRpc(packet: Omit<ItemRpc, "type"> & { type: ItemRpcType }): Uint8Array {
  if (!/^[0-9a-f-]{36}$/i.test(packet.itemId)) throw new Error("INVALID_ITEM_ID");
  const bytes = new Uint8Array(47);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, ITEM_RPC_OPCODES[packet.type]);
  view.setUint32(1, packet.seq, true);
  for (let index = 0; index < 36; index += 1) view.setUint8(5 + index, packet.itemId.charCodeAt(index));
  view.setUint8(41, packet.affixIndex);
  view.setUint32(42, packet.expectedRevision, true);
  view.setUint8(46, packet.feeSource === "open" ? 1 : 0);
  return bytes;
}

export function encodeItemResult(packet: Omit<ItemResult, "type">): Uint8Array {
  const payload = new TextEncoder().encode(packet.payload);
  const bytes = new Uint8Array(13 + payload.length);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, OPCODE.ITEM_RESULT);
  view.setUint32(1, packet.seq, true);
  view.setUint8(5, packet.requestOpcode);
  view.setUint8(6, packet.ok ? 1 : 0);
  view.setUint32(7, packet.revision, true);
  view.setUint16(11, payload.length, true);
  bytes.set(payload, 13);
  return bytes;
}

export function encodeEntity(entity: EntitySnapshot): Uint8Array {
  const bytes = new Uint8Array(4 + entityPayloadSize(entity));
  writeEntity(new DataView(bytes.buffer), 0, entity);
  return bytes;
}

function writeEntity(view: DataView, offset: number, entity: EntitySnapshot): number {
  let mask = 0;
  if (entity.x !== undefined && entity.y !== undefined) mask |= 1 << ENTITY_BITS.POSITION;
  if (entity.dirQ !== undefined) mask |= 1 << ENTITY_BITS.DIRECTION;
  if (entity.flags !== undefined) mask |= 1 << ENTITY_BITS.FLAGS;
  if (entity.hp !== undefined && entity.maxHp !== undefined) mask |= 1 << ENTITY_BITS.HP;
  if (entity.stamina !== undefined) mask |= 1 << ENTITY_BITS.STAMINA;
  if (entity.skillId !== undefined && entity.phaseTicksLeft !== undefined) mask |= 1 << ENTITY_BITS.ACTION;
  if (entity.despawn) mask |= 1 << ENTITY_BITS.DESPAWN;
  if (entity.mana !== undefined) mask |= 1 << ENTITY_BITS.MANA;
  if (entity.entityType !== undefined) mask |= 1 << ENTITY_BITS.ENTITY_TYPE;
  if (entity.phaseStartTick !== undefined) mask |= 1 << ENTITY_BITS.PHASE_START;
  if (entity.phaseDurationTicks !== undefined) mask |= 1 << ENTITY_BITS.PHASE_DURATION;

  view.setUint16(offset, entity.entityId, true);
  offset += 2;
  view.setUint16(offset, mask, true);
  offset += 2;

  if (entity.x !== undefined && entity.y !== undefined) {
    view.setUint16(offset, assertCoord(entity.x), true);
    offset += 2;
    view.setUint16(offset, assertCoord(entity.y), true);
    offset += 2;
  }
  if (entity.dirQ !== undefined) {
    view.setInt8(offset, entity.dirQ);
    offset += 1;
  }
  if (entity.flags !== undefined) {
    view.setUint16(offset, entity.flags, true);
    offset += 2;
  }
  if (entity.hp !== undefined && entity.maxHp !== undefined) {
    view.setUint16(offset, entity.hp, true);
    offset += 2;
    view.setUint16(offset, entity.maxHp, true);
    offset += 2;
  }
  if (entity.stamina !== undefined) {
    view.setUint16(offset, entity.stamina, true);
    offset += 2;
  }
  if (entity.skillId !== undefined && entity.phaseTicksLeft !== undefined) {
    view.setUint8(offset, entity.skillId);
    offset += 1;
    view.setUint8(offset, entity.phaseTicksLeft);
    offset += 1;
  }
  if (entity.mana !== undefined) {
    view.setUint16(offset, entity.mana, true);
    offset += 2;
  }
  if (entity.entityType !== undefined) {
    view.setUint8(offset, entity.entityType);
    offset += 1;
  }
  if (entity.phaseStartTick !== undefined) {
    view.setUint32(offset, entity.phaseStartTick, true);
    offset += 4;
  }
  if (entity.phaseDurationTicks !== undefined) {
    view.setUint16(offset, entity.phaseDurationTicks, true);
    offset += 2;
  }
  return offset;
}

export function encodeSnapshotDelta(packet: Omit<SnapshotDelta, "type">, opcode = OPCODE.SNAPSHOT_DELTA): Uint8Array {
  let total = 15 + 4 * packet.entities.length;
  for (const entity of packet.entities) total += entityPayloadSize(entity);
  const bytes = new Uint8Array(total);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, opcode);
  view.setUint32(1, packet.serverTick, true);
  view.setUint32(5, packet.ackSeq, true);
  view.setUint32(9, packet.lastResolvedMoveSeq, true);
  view.setUint16(13, packet.entities.length, true);
  let offset = 15;
  for (const entity of packet.entities) offset = writeEntity(view, offset, entity);
  return bytes;
}

export function encodeSnapshotFull(packet: Omit<SnapshotFull, "type">): Uint8Array {
  return encodeSnapshotDelta(packet, OPCODE.SNAPSHOT_FULL);
}

export function decodePacket(bytes: Uint8Array): Packet {
  if (bytes.length < 1) throw new Error("EMPTY_PACKET");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const opcode = view.getUint8(0);
  switch (opcode) {
    case OPCODE.MOVE_TO:
      return { type: "MOVE_TO", seq: view.getUint32(1, true), x: view.getUint16(5, true), y: view.getUint16(7, true), clientTickLow: view.getUint16(9, true) };
    case OPCODE.CAST_SKILL:
      return { type: "CAST_SKILL", seq: view.getUint32(1, true), skillId: view.getUint8(5), aimQ: view.getInt16(6, true), clientTickLow: view.getUint16(8, true) };
    case OPCODE.DASH:
      return { type: "DASH", seq: view.getUint32(1, true), dirQ: view.getInt16(5, true), clientTickLow: view.getUint16(7, true) };
    case OPCODE.PING:
      return { type: "PING", clientTimeMs: view.getFloat64(1, true) };
    case OPCODE.WELCOME:
      return { type: "WELCOME", version: view.getUint16(1, true), selfId: view.getUint16(3, true), serverTick: view.getUint32(5, true), mapId: view.getUint16(9, true), x: view.getUint16(11, true), y: view.getUint16(13, true) };
    case OPCODE.TELEGRAPH_SPAWN:
      return { type: "TELEGRAPH_SPAWN", castId: view.getUint32(1, true), startTick: view.getUint32(5, true), impactTick: view.getUint32(9, true), casterId: view.getUint16(13, true), skillId: view.getUint8(15), originX: view.getUint16(16, true), originY: view.getUint16(18, true), dirQ: view.getInt16(20, true) };
    case OPCODE.COMBAT_EVENT:
      return { type: "COMBAT_EVENT", serverTick: view.getUint32(1, true), castId: view.getUint32(5, true), attackerId: view.getUint16(9, true), targetId: view.getUint16(11, true), damage: view.getUint16(13, true), hitstunTicks: view.getUint16(15, true), chillTicks: view.getUint16(17, true) };
    case OPCODE.PONG:
      return { type: "PONG", clientTimeMs: view.getFloat64(1, true), serverTick: view.getUint32(9, true) };
    case OPCODE.TELEGRAPH_CANCEL:
      return { type: "TELEGRAPH_CANCEL", castId: view.getUint32(1, true), serverTick: view.getUint32(5, true) };
    case OPCODE.ACTION_RESULT:
      return { type: "ACTION_RESULT", seq: view.getUint32(1, true), resolutionTick: view.getUint32(5, true), outcome: view.getUint8(9) };
    case OPCODE.PREVIEW_REROLL:
    case OPCODE.APPLY_REROLL:
    case OPCODE.PREVIEW_REPAIR:
    case OPCODE.APPLY_REPAIR:
      return decodeItemRpc(bytes, view, opcode);
    case OPCODE.ITEM_RESULT: {
      const payloadLength = view.getUint16(11, true);
      return {
        type: "ITEM_RESULT",
        seq: view.getUint32(1, true),
        requestOpcode: view.getUint8(5),
        ok: view.getUint8(6) === 1,
        revision: view.getUint32(7, true),
        payload: new TextDecoder().decode(bytes.subarray(13, 13 + payloadLength)),
      };
    }
    case OPCODE.SNAPSHOT_DELTA:
    case OPCODE.SNAPSHOT_FULL:
      return decodeSnapshot(bytes, view, opcode);
    default:
      throw new Error(`UNKNOWN_OPCODE:${opcode}`);
  }
}

export function decodeSnapshot(bytes: Uint8Array, view: DataView, opcode = view.getUint8(0)): SnapshotDelta | SnapshotFull {  const serverTick = view.getUint32(1, true);
  const ackSeq = view.getUint32(5, true);
  const lastResolvedMoveSeq = view.getUint32(9, true);
  const count = view.getUint16(13, true);
  let offset = 15;
  const entities: EntitySnapshot[] = [];
  for (let index = 0; index < count; index += 1) {
    const entityId = view.getUint16(offset, true);
    offset += 2;
    const mask = view.getUint16(offset, true);
    offset += 2;
    const entity: EntitySnapshot = { entityId };
    if (mask & (1 << ENTITY_BITS.POSITION)) {
      entity.x = view.getUint16(offset, true);
      offset += 2;
      entity.y = view.getUint16(offset, true);
      offset += 2;
    }
    if (mask & (1 << ENTITY_BITS.DIRECTION)) {
      entity.dirQ = view.getInt8(offset);
      offset += 1;
    }
    if (mask & (1 << ENTITY_BITS.FLAGS)) {
      entity.flags = view.getUint16(offset, true);
      offset += 2;
    }
    if (mask & (1 << ENTITY_BITS.HP)) {
      entity.hp = view.getUint16(offset, true);
      offset += 2;
      entity.maxHp = view.getUint16(offset, true);
      offset += 2;
    }
    if (mask & (1 << ENTITY_BITS.STAMINA)) {
      entity.stamina = view.getUint16(offset, true);
      offset += 2;
    }
    if (mask & (1 << ENTITY_BITS.ACTION)) {
      entity.skillId = view.getUint8(offset);
      offset += 1;
      entity.phaseTicksLeft = view.getUint8(offset);
      offset += 1;
    }
    if (mask & (1 << ENTITY_BITS.DESPAWN)) {
      entity.despawn = true;
    }
    if (mask & (1 << ENTITY_BITS.MANA)) {
      entity.mana = view.getUint16(offset, true);
      offset += 2;
    }
    if (mask & (1 << ENTITY_BITS.ENTITY_TYPE)) {
      entity.entityType = view.getUint8(offset);
      offset += 1;
    }
    if (mask & (1 << ENTITY_BITS.PHASE_START)) {
      entity.phaseStartTick = view.getUint32(offset, true);
      offset += 4;
    }
    if (mask & (1 << ENTITY_BITS.PHASE_DURATION)) {
      entity.phaseDurationTicks = view.getUint16(offset, true);
      offset += 2;
    }
    entities.push(entity);
  }
  if (offset !== bytes.length) throw new Error(`SNAPSHOT_LENGTH:${offset}/${bytes.length}`);
  const type = opcode === OPCODE.SNAPSHOT_FULL ? "SNAPSHOT_FULL" : "SNAPSHOT_DELTA";
  return { type, serverTick, ackSeq, lastResolvedMoveSeq, entities };
}

function entityPayloadSize(entity: EntitySnapshot): number {
  let size = 0;
  if (entity.x !== undefined && entity.y !== undefined) size += 4;
  if (entity.dirQ !== undefined) size += 1;
  if (entity.flags !== undefined) size += 2;
  if (entity.hp !== undefined && entity.maxHp !== undefined) size += 4;
  if (entity.stamina !== undefined) size += 2;
  if (entity.skillId !== undefined && entity.phaseTicksLeft !== undefined) size += 2;
  if (entity.mana !== undefined) size += 2;
  if (entity.entityType !== undefined) size += 1;
  if (entity.phaseStartTick !== undefined) size += 4;
  if (entity.phaseDurationTicks !== undefined) size += 2;
  return size;
}

function assertCoord(value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > MAX_COORD) throw new Error(`INVALID_COORD:${value}`);
  return value;
}

function decodeItemRpc(bytes: Uint8Array, view: DataView, opcode: number): ItemRpc {
  let itemId = "";
  for (let index = 0; index < 36; index += 1) itemId += String.fromCharCode(view.getUint8(5 + index));
  if (!/^[0-9a-f-]{36}$/i.test(itemId)) throw new Error("INVALID_ITEM_ID");
  const type: ItemRpcType =
    opcode === OPCODE.PREVIEW_REROLL ? "PREVIEW_REROLL"
      : opcode === OPCODE.APPLY_REROLL ? "APPLY_REROLL"
        : opcode === OPCODE.PREVIEW_REPAIR ? "PREVIEW_REPAIR"
          : "APPLY_REPAIR";
  return {
    type,
    seq: view.getUint32(1, true),
    itemId,
    affixIndex: view.getUint8(41),
    expectedRevision: view.getUint32(42, true),
    feeSource: view.getUint8(46) === 1 ? "open" : "locked",
  };
}
