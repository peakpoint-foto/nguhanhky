import { Application, Container, Graphics, Text } from "pixi.js";
import { buildRenderPlan, screenToWorld } from "./render-plan.ts";
import { ItemRpcController, type ItemRpcKind } from "./item-rpc.ts";
import { InventoryController } from "./inventory.ts";
import { decodePacket, encodeCastSkill, encodeMoveTo, type SnapshotDelta } from "../../shared/src/protocol/codec.ts";

const hud = document.querySelector<HTMLDivElement>("#hud")!;
const app = new Application();
await app.init({ background: "#1b2029", resizeTo: window, antialias: false, resolution: window.devicePixelRatio || 1 });
document.body.appendChild(app.canvas);

const worldLayer = new Container();
app.stage.addChild(worldLayer);
const hudText = new Text({ text: "", style: { fill: "#e2e8f0", fontSize: 14, fontFamily: "monospace" } });
hudText.x = 12;
hudText.y = 12;
app.stage.addChild(hudText);

let selfId = 0;
let snapshot: SnapshotDelta | null = null;
let seq = 0;
let status = "connecting…";

const itemParam = new URLSearchParams(window.location.search).get("item");
const validItemId = itemParam !== null && /^[0-9a-f-]{36}$/i.test(itemParam);
const itemButtons = [...document.querySelectorAll<HTMLButtonElement>("[data-item-action]")];
const itemStatusEl = document.querySelector<HTMLDivElement>("#item-status");
const inventoryStatusEl = document.querySelector<HTMLDivElement>("#inventory-status");

const params = new URLSearchParams(window.location.search);
const wsBase = import.meta.env.VITE_WS_URL ?? params.get("ws") ?? "ws://127.0.0.1:8080";
const wsQuery = new URLSearchParams();
for (const key of ["character", "session", "gen"]) {
  const value = params.get(key);
  if (value) wsQuery.set(key, value);
}
const socket = new WebSocket(wsQuery.size > 0 ? `${wsBase}?${wsQuery}` : wsBase);
const itemController = validItemId ? new ItemRpcController(socket, itemParam!) : undefined;

const apiBase = params.get("api");
const characterParam = params.get("character");
const sessionParam = params.get("session");
const genParam = params.get("gen");
const inventoryController = apiBase && characterParam && sessionParam && genParam
  ? new InventoryController({
    baseUrl: apiBase,
    characterId: characterParam,
    sessionId: sessionParam,
    generation: Number(genParam),
  })
  : undefined;

function setInventoryStatus(text: string): void {
  if (inventoryStatusEl) inventoryStatusEl.textContent = text;
}

async function runInventory(action: "refresh" | "claim" | "drop" | "quest"): Promise<void> {
  if (!inventoryController) {
    setInventoryStatus("thiếu ?api=&character=&session=&gen=");
    return;
  }
  try {
    if (action === "refresh") {
      await inventoryController.refresh();
      setInventoryStatus(inventoryController.summary());
      return;
    }
    if (action === "claim") {
      const result = await inventoryController.claimAll();
      setInventoryStatus(`đã nhận ${result.claimed} claim, đặt ${result.placed} item, còn ${result.pending} pending\n${inventoryController.summary()}`);
      return;
    }
    if (action === "drop") {
      const result = await inventoryController.drop("weapon");
      setInventoryStatus(`drop weapon: ${result.hit ? "trúng" : "trượt"}${result.guaranteed ? " (bảo đảm)" : ""}\n${inventoryController.summary()}`);
      return;
    }
    const quest = await inventoryController.advanceQuest("hunt-wolves", 1, 3);
    setInventoryStatus(`quest ${quest.questId}: ${quest.progress} ${quest.state}\n${inventoryController.summary()}`);
  } catch (error) {
    setInventoryStatus(`lỗi: ${String(error)}`);
  }
}

function setItemStatus(text: string): void {
  if (itemStatusEl) itemStatusEl.textContent = text;
}

if (!validItemId) setItemStatus("thiếu ?item=<uuid> để bật tẩy/sửa");

function runItemAction(action: ItemRpcKind): void {
  if (!itemController) {
    setItemStatus("thiếu ?item=<uuid> để bật tẩy/sửa");
    return;
  }
  if (socket.readyState !== WebSocket.OPEN) {
    setItemStatus("chưa kết nối");
    return;
  }
  if (action === "PREVIEW_REROLL") itemController.previewReroll();
  else if (action === "APPLY_REROLL") itemController.applyReroll();
  else if (action === "PREVIEW_REPAIR") itemController.previewRepair();
  else itemController.applyRepair();
  setItemStatus(`gửi ${action.toLowerCase()} · rev ${itemController.revision}`);
}

for (const button of itemButtons) {
  button.disabled = !itemController;
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    const action = button.dataset.itemAction;
    if (!action) return;
    runItemAction(action.toUpperCase() as ItemRpcKind);
  });
}
socket.binaryType = "arraybuffer";
socket.addEventListener("open", () => {
  status = "connected";
  document.body.dataset.ws = "open";
});
socket.addEventListener("close", () => {
  status = "disconnected";
  document.body.dataset.ws = "closed";
});
socket.addEventListener("message", (event) => {
  const packet = decodePacket(new Uint8Array(event.data as ArrayBuffer));
  if (packet.type === "WELCOME") selfId = packet.selfId;
  if (packet.type === "SNAPSHOT_DELTA") snapshot = packet;
  if (packet.type === "COMBAT_EVENT") status = `hit ${packet.damage} on ${packet.targetId}`;
  if (itemController && (packet.type === "ITEM_RESULT" || packet.type === "ACTION_RESULT")) {
    const state = itemController.handle(packet);
    if (state) {
      setItemStatus(state.message);
    }
  }
});

app.canvas.addEventListener("pointerdown", (event) => {
  if (!snapshot) return;
  const plan = buildRenderPlan(snapshot, selfId, { width: app.screen.width, height: app.screen.height });
  const sx = event.clientX - app.screen.width / 2 + plan.cameraX;
  const sy = event.clientY - app.screen.height / 2 + plan.cameraY;
  const target = screenToWorld(sx, sy);
  seq += 1;
  socket.send(encodeMoveTo({ seq, x: Math.round(target.x), y: Math.round(target.y), clientTickLow: 0 }));
});

app.ticker.add(() => {
  if (!snapshot) {
    hudText.text = `${status}\nwaiting for snapshot`;
    return;
  }
  const plan = buildRenderPlan(snapshot, selfId, { width: app.screen.width, height: app.screen.height });
  worldLayer.removeChildren();
  for (const entity of plan.entities) {
    const g = new Graphics();
    g.rect(entity.screenX - entity.width / 2, entity.screenY - entity.height, entity.width, entity.height).fill(entity.color);
    if (entity.entityType === 2) {
      g.rect(entity.screenX - entity.width / 2, entity.screenY - entity.height - 6, entity.width * entity.hpPct, 4).fill("#ef4444");
    }
    worldLayer.addChild(g);
  }
  const self = plan.entities.find((entity) => entity.isSelf);
  hudText.text = `${status}\ntick ${snapshot.serverTick}\nself ${selfId} hp ${self ? Math.round((self.hpPct ?? 1) * 145) : "?"}/145\nclick to move · 1/2/3 cast basic/Trảm/Khinh Công\nR/T xem-tẩy · Y/U xem-sửa · I túi · C nhận · D drop · Q quest`;
});

window.addEventListener("keydown", (event) => {
  const itemKey = { r: "PREVIEW_REROLL", t: "APPLY_REROLL", y: "PREVIEW_REPAIR", u: "APPLY_REPAIR" } as const;
  const action = itemKey[event.key.toLowerCase() as keyof typeof itemKey];
  if (action) runItemAction(action);
  const inventoryKey = { i: "refresh", c: "claim", d: "drop", q: "quest" } as const;
  const inventoryAction = inventoryKey[event.key.toLowerCase() as keyof typeof inventoryKey];
  if (inventoryAction) void runInventory(inventoryAction);
  if (!snapshot || selfId === 0) return;
  if (event.key === "1" || event.key === "2" || event.key === "3") {
    const skillId = Number(event.key);
    socket.send(encodeCastSkill({ seq: ++seq, skillId, aimQ: 0, clientTickLow: 0 }));
  }
});

void hud;
void document.body;
