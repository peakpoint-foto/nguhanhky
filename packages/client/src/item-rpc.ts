import {
  OPCODE,
  decodePacket,
  encodeItemRpc,
  type ItemResult,
  type ItemRpcType,
  type Packet,
} from "../../shared/src/protocol/codec.ts";

export interface ItemRpcSocket {
  send(data: Uint8Array): void;
  readyState?: number;
}

export type ItemRpcKind = ItemRpcType;

export interface ItemRpcRequestOptions {
  affixIndex?: number;
  expectedRevision?: number;
  feeSource?: "locked" | "open";
}

export interface ItemRpcUiState {
  seq: number;
  kind: ItemRpcKind | null;
  ok: boolean;
  revision: number;
  payload: Record<string, unknown>;
  error?: string;
  message: string;
}

export const ITEM_SEQ_BASE = 0x80000000;

const KIND_LABEL: Record<ItemRpcKind, string> = {
  PREVIEW_REROLL: "xem tẩy",
  APPLY_REROLL: "tẩy",
  PREVIEW_REPAIR: "xem sửa",
  APPLY_REPAIR: "sửa",
};

export class ItemRpcController {
  readonly socket: ItemRpcSocket;
  readonly itemId: string;
  revision: number;
  private seq = 0;
  private readonly pending = new Map<number, ItemRpcKind>();
  last?: ItemRpcUiState;

  constructor(socket: ItemRpcSocket, itemId: string, revision = 0) {
    this.socket = socket;
    this.itemId = itemId;
    this.revision = revision;
  }

  request(kind: ItemRpcKind, options: ItemRpcRequestOptions = {}): number {
    const seq = ITEM_SEQ_BASE + ++this.seq;
    this.pending.set(seq, kind);
    this.socket.send(encodeItemRpc({
      type: kind,
      seq,
      itemId: this.itemId,
      affixIndex: options.affixIndex ?? 0,
      expectedRevision: options.expectedRevision ?? this.revision,
      feeSource: options.feeSource ?? "locked",
    }));
    return seq;
  }

  previewReroll(options: ItemRpcRequestOptions = {}): number {
    return this.request("PREVIEW_REROLL", options);
  }

  applyReroll(options: ItemRpcRequestOptions = {}): number {
    return this.request("APPLY_REROLL", options);
  }

  previewRepair(options: ItemRpcRequestOptions = {}): number {
    return this.request("PREVIEW_REPAIR", options);
  }

  applyRepair(options: ItemRpcRequestOptions = {}): number {
    return this.request("APPLY_REPAIR", options);
  }

  handle(bytes: Uint8Array | Packet): ItemRpcUiState | null {
    const packet = bytes instanceof Uint8Array ? decodePacket(bytes) : bytes;
    if (packet.type === "ITEM_RESULT") return this.onItemResult(packet);
    if (packet.type === "ACTION_RESULT") {
      const kind = this.pending.get(packet.seq) ?? null;
      if (!kind) return null;
      if (this.last && this.last.seq === packet.seq) {
        this.last = { ...this.last, ok: this.last.ok && packet.outcome === 0 };
      } else {
        this.last = {
          seq: packet.seq,
          kind,
          ok: packet.outcome === 0,
          revision: this.revision,
          payload: {},
          message: `${KIND_LABEL[kind]} ${packet.outcome === 0 ? "xong" : "bị từ chối"}`,
        };
      }
      this.pending.delete(packet.seq);
      return this.last;
    }
    return null;
  }

  private onItemResult(packet: ItemResult): ItemRpcUiState {
    const kind = this.pending.get(packet.seq) ?? null;
    const payload = parsePayload(packet.payload);
    const error = typeof payload.error === "string" ? payload.error : undefined;
    if (packet.ok) {
      const revision = typeof payload.revision === "number" ? payload.revision : packet.revision;
      if (revision > this.revision) this.revision = revision;
    }
    const state: ItemRpcUiState = {
      seq: packet.seq,
      kind,
      ok: packet.ok,
      revision: this.revision,
      payload,
      error,
      message: formatMessage(kind, packet.ok, error, payload, this.revision),
    };
    this.last = state;
    return state;
  }
}

export function formatMessage(
  kind: ItemRpcKind | null,
  ok: boolean,
  error: string | undefined,
  payload: Record<string, unknown>,
  revision: number,
): string {
  const label = kind ? KIND_LABEL[kind] : "item";
  if (!ok) return `${label} lỗi: ${error ?? "UNKNOWN"}`;
  if (kind === "PREVIEW_REROLL") {
    const price = payload.price as { tp?: number; coin?: number } | undefined;
    const types = Array.isArray(payload.validTypes) ? payload.validTypes.join(", ") : "?";
    return `${label}: ${types} · ${price?.tp ?? "?"} TP + ${price?.coin ?? "?"} coin · rev ${revision}`;
  }
  if (kind === "APPLY_REROLL") {
    return `${label}: ${String(payload.type ?? "?")} +${String(payload.value ?? "?")} · rev ${revision}`;
  }
  if (kind === "PREVIEW_REPAIR") {
    return `${label}: ${payload.points ?? "?"} điểm · ${payload.cost ?? "?"} coin${payload.free ? " (miễn phí)" : ""} · rev ${revision}`;
  }
  if (kind === "APPLY_REPAIR") {
    return `${label}: bền ${payload.durability ?? "?"} · phí ${payload.cost ?? "?"} · rev ${revision}`;
  }
  return `${label}: ok · rev ${revision}`;
}

export function opcodeForKind(kind: ItemRpcKind): number {
  if (kind === "PREVIEW_REROLL") return OPCODE.PREVIEW_REROLL;
  if (kind === "APPLY_REROLL") return OPCODE.APPLY_REROLL;
  if (kind === "PREVIEW_REPAIR") return OPCODE.PREVIEW_REPAIR;
  return OPCODE.APPLY_REPAIR;
}

function parsePayload(text: string): Record<string, unknown> {
  try {
    const value = JSON.parse(text);
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}
