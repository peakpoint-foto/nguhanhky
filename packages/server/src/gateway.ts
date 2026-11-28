import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { WebSocketServer, type WebSocket } from "ws";
import { CombatSystem, SKILL } from "./combat.ts";
import { World } from "./world.ts";
import { VitalsSystem } from "./vitals.ts";
import {
  OPCODE,
  PROTOCOL_VERSION,
  decodePacket,
  encodeActionResult,
  encodeCombatEvent,
  encodeItemResult,
  encodePong,
  encodeSnapshotDelta,
  encodeWelcome,
  type EntitySnapshot,
  type ItemRpc,
} from "../../shared/src/protocol/codec.ts";
import { CONFIG_VERSION_FULL } from "../../shared/src/content/index.ts";
import type {
  RepairApplyInput,
  RepairApplyResponse,
  RepairPreviewResponse,
  RerollApplyInput,
  RerollApplyResponse,
  RerollPreviewInput,
  RerollPreviewResponse,
} from "./postgres-ownership.ts";

export interface GatewayOptions {
  autoTick?: boolean;
  tickMs?: number;
  resolveBinding?: (url: string | undefined) => ItemBinding | undefined;
}

interface ClientState {
  id: number;
  socket: WebSocket;
  sessionId: string;
  lastMoveSeq: number;
  lastResolvedMoveSeq: number;
  itemQueue: Promise<void>;
}

export interface ItemRpcStore {
  previewReroll(input: RerollPreviewInput): Promise<RerollPreviewResponse>;
  applyReroll(input: RerollApplyInput): Promise<RerollApplyResponse>;
  previewRepair(input: RerollPreviewInput): Promise<RepairPreviewResponse>;
  applyRepair(input: RepairApplyInput): Promise<RepairApplyResponse>;
}

export interface ItemBinding {
  store: ItemRpcStore;
  characterId: string;
  sessionId: string;
  generation: number;
}

const SPAWN_X = 2048;
const SPAWN_Y = 2048;
const DUMMY_ID = 1000;

export class GameGateway {
  readonly combat: CombatSystem;
  readonly vitals = new VitalsSystem();
  readonly clients = new Map<number, ClientState>();
  readonly bindings = new Map<number, ItemBinding>();
  private resolver?: (url: string | undefined) => ItemBinding | undefined;
  private server?: WebSocketServer;
  private timer?: NodeJS.Timeout;
  private nextId = 1;
  private tick = 0;

  constructor(world = new World()) {
    this.combat = new CombatSystem(world);
    this.combat.addEntity({
      id: DUMMY_ID,
      x: SPAWN_X + 92,
      y: SPAWN_Y,
      hp: 600,
      maxHp: 600,
      defensePercent: 20,
      flat: 8,
      bp: 1000,
    });
  }

  async start(port = 0, options: GatewayOptions = {}): Promise<number> {
    this.resolver = options.resolveBinding;
    this.server = new WebSocketServer({ port });
    this.server.on("connection", (socket, request) => this.attach(socket, request.url));
    await once(this.server, "listening");
    if (options.autoTick ?? true) {
      this.timer = setInterval(() => this.step(), options.tickMs ?? 50);
    }
    return (this.server.address() as AddressInfo).port;
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    for (const client of this.clients.values()) client.socket.close();
    this.clients.clear();
    if (this.server) {
      const closing = this.server;
      this.server = undefined;
      await new Promise<void>((resolve) => closing.close(() => resolve()));
    }
  }

  step(): void {
    this.tick += 1;
    for (const [id, entity] of this.combat.entities) {
      const vitals = this.vitals.states.get(String(id));
      if (vitals) {
        entity.hp = vitals.hp;
        entity.mana = vitals.mana;
      }
    }
    this.combat.world.tickOnce();
    this.combat.syncFromWorld();
    const events = this.combat.tickOnce();
    for (const event of events) {
      if (this.vitals.states.has(String(event.attackerId))) this.vitals.markCombat(String(event.attackerId), this.tick);
      if (this.vitals.states.has(String(event.targetId))) this.vitals.markCombat(String(event.targetId), this.tick);
      const targetVitals = this.vitals.states.get(String(event.targetId));
      const targetEntity = this.combat.entities.get(event.targetId);
      if (targetVitals && targetEntity) {
        targetVitals.hp = targetEntity.hp;
        if (targetEntity.hp === 0) this.vitals.kill(String(event.targetId));
      }
    }
    this.vitals.tick(this.tick, false);
    for (const [id, entity] of this.combat.entities) {
      const vitals = this.vitals.states.get(String(id));
      if (vitals) {
        entity.hp = vitals.hp;
        entity.mana = vitals.mana;
      }
    }
    for (const client of this.clients.values()) {
      client.lastResolvedMoveSeq = client.lastMoveSeq;
      this.send(client, this.snapshotFor(client));
    }
    for (const event of events) {
      const packet = encodeCombatEvent(event);
      for (const client of this.clients.values()) this.send(client, packet);
    }
  }

  private attach(socket: WebSocket, url?: string): void {
    const id = this.nextId++;
    const entity = this.combat.addEntity({
      id,
      x: SPAWN_X,
      y: SPAWN_Y,
      hp: 145,
      maxHp: 145,
      mana: 100,
      maxMana: 100,
      stamina: 100,
      maxStamina: 100,
      flat: 8,
      bp: 1000,
      defensePercent: 20,
      atkSpeedPct: 43,
    });
    const client: ClientState = {
      id,
      socket,
      sessionId: `sess-${id}`,
      lastMoveSeq: 0,
      lastResolvedMoveSeq: 0,
      itemQueue: Promise.resolve(),
    };
    this.clients.set(id, client);
    const binding = this.resolver?.(url);
    if (binding) this.bindings.set(id, binding);
    this.vitals.add(String(id), { hpMax: 145, manaMax: 100, hp: 145, mana: 100, potionHp: 5, potionMana: 5, clockStartTick: this.tick });
    this.send(client, encodeWelcome({
      version: PROTOCOL_VERSION,
      selfId: id,
      serverTick: this.tick,
      mapId: 1,
      x: entity.x,
      y: entity.y,
    }));
    socket.on("message", (data) => this.onMessage(client, data as Buffer));
    socket.on("close", () => {
      this.clients.delete(id);
      this.combat.entities.delete(id);
      this.combat.world.removeEntity(String(id));
      this.vitals.states.delete(String(id));
      this.bindings.delete(id);
    });
    socket.on("error", () => {
      this.clients.delete(id);
    });
  }

  bindCharacter(clientId: number, binding: ItemBinding): void {
    if (!this.clients.has(clientId)) throw new Error("CLIENT_NOT_FOUND");
    this.bindings.set(clientId, binding);
  }

  private onMessage(client: ClientState, data: Buffer): void {
    let packet;
    try {
      packet = decodePacket(new Uint8Array(data));
    } catch {
      client.socket.close(1002, "bad-packet");
      return;
    }
    if (packet.type === "PING") {
      this.send(client, encodePong({ clientTimeMs: packet.clientTimeMs, serverTick: this.tick }));
      return;
    }
    if (packet.type === "MOVE_TO") {
      if (packet.seq <= client.lastMoveSeq) return;
      client.lastMoveSeq = packet.seq;
      this.combat.world.setTarget(String(client.id), packet.x, packet.y);
      const entity = this.combat.entities.get(client.id);
      if (entity) entity.aimRad = Math.atan2(packet.y - entity.y, packet.x - entity.x);
      return;
    }
    if (packet.type === "CAST_SKILL") {
      const result = this.combat.startCast(client.id, packet.skillId, packet.aimQ / 10000);
      this.send(client, encodeActionResult({
        seq: packet.seq,
        resolutionTick: this.tick,
        outcome: result.ok ? 0 : 1,
      }));
      return;
    }
    if (
      packet.type === "PREVIEW_REROLL"
      || packet.type === "APPLY_REROLL"
      || packet.type === "PREVIEW_REPAIR"
      || packet.type === "APPLY_REPAIR"
    ) {
      client.itemQueue = client.itemQueue
        .then(() => this.processItemRpc(client, packet))
        .catch(() => undefined);
      return;
    }
    if (packet.type === "DASH") {
      const result = this.combat.startDash(client.id, packet.dirQ / 10000);
      this.send(client, encodeActionResult({
        seq: packet.seq,
        resolutionTick: this.tick,
        outcome: result.ok ? 0 : 1,
      }));
    }
  }

  private async processItemRpc(client: ClientState, packet: ItemRpc): Promise<void> {
    const binding = this.bindings.get(client.id);
    const requestOpcode = opcodeForItemRpc(packet.type);
    if (!binding) {
      this.replyItem(client, packet, requestOpcode, false, { error: "CHARACTER_NOT_BOUND" }, 0);
      return;
    }
    const base = {
      characterId: binding.characterId,
      sessionId: binding.sessionId,
      generation: binding.generation,
      itemId: packet.itemId,
      affixIndex: packet.affixIndex,
      expectedRevision: packet.expectedRevision,
      configVersion: CONFIG_VERSION_FULL,
    };
    try {
      if (packet.type === "PREVIEW_REROLL") {
        const response = await binding.store.previewReroll(base);
        this.replyItem(client, packet, requestOpcode, response.ok, response.preview ?? { error: response.error }, response.preview?.revision ?? 0);
        return;
      }
      if (packet.type === "PREVIEW_REPAIR") {
        const response = await binding.store.previewRepair(base);
        this.replyItem(client, packet, requestOpcode, response.ok, response.preview ?? { error: response.error }, response.preview?.revision ?? 0);
        return;
      }
      const requestId = `${binding.sessionId}:${packet.seq}`;
      if (packet.type === "APPLY_REROLL") {
        const response = await binding.store.applyReroll({ ...base, requestId, feeSource: packet.feeSource });
        const payload = response.result ? { ...response.result, replayed: response.replayed ?? false } : { error: response.error, replayed: response.replayed ?? false };
        this.replyItem(client, packet, requestOpcode, response.ok, payload, response.revision ?? 0);
        return;
      }
      const response = await binding.store.applyRepair({ ...base, requestId, feeSource: packet.feeSource });
      const payload = response.result ? { ...response.result, replayed: response.replayed ?? false } : { error: response.error, replayed: response.replayed ?? false };
      this.replyItem(client, packet, requestOpcode, response.ok, payload, response.revision ?? 0);
    } catch (error) {
      this.replyItem(client, packet, requestOpcode, false, { error: "INTERNAL", detail: String(error) }, 0);
    }
  }

  private replyItem(
    client: ClientState,
    packet: ItemRpc,
    requestOpcode: number,
    ok: boolean,
    payload: unknown,
    revision: number,
  ): void {
    this.send(client, encodeItemResult({
      seq: packet.seq,
      requestOpcode,
      ok,
      revision,
      payload: JSON.stringify(payload ?? {}),
    }));
    this.send(client, encodeActionResult({
      seq: packet.seq,
      resolutionTick: this.tick,
      outcome: ok ? 0 : 1,
    }));
  }

  private snapshotFor(client: ClientState): Uint8Array {
    const entities: EntitySnapshot[] = [...this.combat.entities.values()]
      .sort((a, b) => a.id - b.id)
      .map((entity) => {
        const isSelf = entity.id === client.id;
        const snapshot: EntitySnapshot = {
          entityId: entity.id,
          x: Math.max(0, Math.min(4095, Math.round(entity.x))),
          y: Math.max(0, Math.min(4095, Math.round(entity.y))),
          dirQ: quantize(entity.aimRad),
          flags: 0,
          hp: entity.hp,
          maxHp: entity.maxHp,
          skillId: entity.skillId,
          phaseTicksLeft: entity.phaseTicksLeft,
          entityType: entity.id === DUMMY_ID ? 2 : 1,
        };
        if (entity.phase !== "IDLE" && entity.phaseDuration > 0) {
          snapshot.phaseStartTick = Math.max(0, this.tick - (entity.phaseDuration - entity.phaseTicksLeft));
          snapshot.phaseDurationTicks = entity.phaseDuration;
        }
        if (isSelf) {
          snapshot.mana = entity.mana;
          snapshot.stamina = entity.stamina;
        }
        return snapshot;
      });
    return encodeSnapshotDelta({
      serverTick: this.tick,
      ackSeq: client.lastResolvedMoveSeq,
      lastResolvedMoveSeq: client.lastResolvedMoveSeq,
      entities,
    });
  }

  private send(client: ClientState, bytes: Uint8Array): void {
    if (client.socket.readyState === 1) client.socket.send(bytes);
  }
}

function opcodeForItemRpc(type: ItemRpc["type"]): number {
  if (type === "PREVIEW_REROLL") return OPCODE.PREVIEW_REROLL;
  if (type === "APPLY_REROLL") return OPCODE.APPLY_REROLL;
  if (type === "PREVIEW_REPAIR") return OPCODE.PREVIEW_REPAIR;
  return OPCODE.APPLY_REPAIR;
}

function quantize(rad: number): number {
  return Math.max(-128, Math.min(127, Math.round(rad * 40)));
}

export { OPCODE, SKILL };
