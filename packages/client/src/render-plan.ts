import type { EntitySnapshot, SnapshotDelta, SnapshotFull } from "../../shared/src/protocol/codec.ts";

export interface RenderEntity {
  entityId: number;
  screenX: number;
  screenY: number;
  width: number;
  height: number;
  color: string;
  hpPct: number;
  isSelf: boolean;
  entityType: number;
  phaseTicksLeft?: number;
  phaseStartTick?: number;
  phaseDurationTicks?: number;
}

export interface RenderPlan {
  cameraX: number;
  cameraY: number;
  entities: RenderEntity[];
}

export interface Viewport {
  width: number;
  height: number;
}

export function projectToScreen(x: number, y: number): { sx: number; sy: number } {
  return { sx: (x - y) * 0.75, sy: (x + y) * 0.375 };
}

export function screenToWorld(sx: number, sy: number): { x: number; y: number } {
  return {
    x: sx / 1.5 + sy / 0.75,
    y: sy / 0.75 - sx / 1.5,
  };
}

export function buildRenderPlan(
  snapshot: SnapshotDelta | SnapshotFull,
  selfId: number,
  viewport: Viewport = { width: 1280, height: 720 },
): RenderPlan {
  const self = snapshot.entities.find((entity) => entity.entityId === selfId);
  const camera = self ? projectToScreen(self.x ?? 0, self.y ?? 0) : { sx: 0, sy: 0 };
  const centerX = viewport.width / 2;
  const centerY = viewport.height / 2;
  const entities = snapshot.entities
    .map((entity) => toRenderEntity(entity, selfId, camera, centerX, centerY))
    .sort((a, b) => (a.screenY === b.screenY ? a.entityId - b.entityId : a.screenY - b.screenY));
  return { cameraX: camera.sx, cameraY: camera.sy, entities };
}

function toRenderEntity(
  entity: EntitySnapshot,
  selfId: number,
  camera: { sx: number; sy: number },
  centerX: number,
  centerY: number,
): RenderEntity {
  const projected = projectToScreen(entity.x ?? 0, entity.y ?? 0);
  const isSelf = entity.entityId === selfId;
  return {
    entityId: entity.entityId,
    screenX: projected.sx - camera.sx + centerX,
    screenY: projected.sy - camera.sy + centerY,
    width: entity.entityType === 3 ? 96 : 64,
    height: entity.entityType === 3 ? 96 : 64,
    color: isSelf ? "#4d88c4" : entity.entityType === 2 ? "#c97449" : "#992626",
    hpPct: entity.hp !== undefined && entity.maxHp ? Math.max(0, entity.hp / entity.maxHp) : 1,
    isSelf,
    entityType: entity.entityType ?? 1,
    phaseTicksLeft: entity.phaseTicksLeft,
    phaseStartTick: entity.phaseStartTick,
    phaseDurationTicks: entity.phaseDurationTicks,
  };
}
