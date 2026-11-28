import { Application, Container, Graphics, Text } from "pixi.js";
import { buildRenderPlan, screenToWorld } from "./render-plan.ts";
import { decodePacket, encodeMoveTo, type SnapshotDelta } from "../../shared/src/protocol/codec.ts";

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

const socket = new WebSocket(import.meta.env.VITE_WS_URL ?? "ws://127.0.0.1:8080");
socket.binaryType = "arraybuffer";
socket.addEventListener("open", () => {
  status = "connected";
});
socket.addEventListener("close", () => {
  status = "disconnected";
});
socket.addEventListener("message", (event) => {
  const packet = decodePacket(new Uint8Array(event.data as ArrayBuffer));
  if (packet.type === "WELCOME") selfId = packet.selfId;
  if (packet.type === "SNAPSHOT_DELTA") snapshot = packet;
  if (packet.type === "COMBAT_EVENT") status = `hit ${packet.damage} on ${packet.targetId}`;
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
  hudText.text = `${status}\ntick ${snapshot.serverTick}\nself ${selfId} hp ${self ? Math.round((self.hpPct ?? 1) * 145) : "?"}/145\nclick to move · 1/2/3 cast basic/Trảm/Khinh Công`;
});

window.addEventListener("keydown", (event) => {
  if (!snapshot || selfId === 0) return;
  if (event.key === "1" || event.key === "2" || event.key === "3") {
    const skillId = Number(event.key);
    const packet = new Uint8Array(10);
    const view = new DataView(packet.buffer);
    view.setUint8(0, 0x02);
    view.setUint32(1, ++seq, true);
    view.setUint8(5, skillId);
    view.setInt16(6, 0, true);
    view.setUint16(8, 0, true);
    socket.send(packet);
  }
});

void hud;
void document.body;
