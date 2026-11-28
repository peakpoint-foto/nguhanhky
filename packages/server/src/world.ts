export const TILE = {
  BLOCKED: 1,
  SAFE_ZONE: 2,
  MOB_ZONE: 4,
  LOW_OBS: 8,
} as const;

export interface WorldEntity {
  id: string;
  x: number;
  y: number;
  radiusWu: number;
  speedWuPerTick: number;
  targetX?: number;
  targetY?: number;
}

export interface WorldSnapshot {
  tick: number;
  entities: WorldEntity[];
}

export class World {
  readonly cols: number;
  readonly rows: number;
  readonly tileSizeWu: number;
  readonly flags: Uint8Array;
  readonly entities = new Map<string, WorldEntity>();
  tick = 0;

  constructor(cols = 64, rows = 64, tileSizeWu = 64) {
    this.cols = cols;
    this.rows = rows;
    this.tileSizeWu = tileSizeWu;
    this.flags = new Uint8Array(cols * rows);
  }

  setFlag(col: number, row: number, flag: number): void {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) throw new Error("CELL_OUT_OF_BOUNDS");
    this.flags[row * this.cols + col] |= flag;
  }

  flagAt(col: number, row: number): number {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return TILE.BLOCKED;
    return this.flags[row * this.cols + col];
  }

  addEntity(entity: Omit<WorldEntity, "speedWuPerTick"> & { speedWuPerTick?: number }): WorldEntity {
    const value: WorldEntity = {
      ...entity,
      speedWuPerTick: entity.speedWuPerTick ?? 11,
    };
    this.entities.set(value.id, value);
    return value;
  }

  removeEntity(id: string): void {
    this.entities.delete(id);
  }

  setTarget(id: string, x: number, y: number): void {
    const entity = this.requireEntity(id);
    entity.targetX = x;
    entity.targetY = y;
  }

  tickOnce(): void {
    this.tick += 1;
    const ordered = [...this.entities.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    for (const entity of ordered) {
      if (entity.targetX === undefined || entity.targetY === undefined) continue;
      const dx = entity.targetX - entity.x;
      const dy = entity.targetY - entity.y;
      const distance = Math.hypot(dx, dy);
      const stepX = distance === 0 ? 0 : (dx / distance) * entity.speedWuPerTick;
      const stepY = distance === 0 ? 0 : (dy / distance) * entity.speedWuPerTick;
      if (distance <= entity.speedWuPerTick && !this.collides(entity.targetX, entity.targetY, entity.radiusWu)) {
        entity.x = entity.targetX;
        entity.y = entity.targetY;
        entity.targetX = undefined;
        entity.targetY = undefined;
        continue;
      }
      this.stepEntity(entity, stepX, stepY);
    }
  }

  stepEntity(entity: WorldEntity, stepX: number, stepY: number): void {
    const min = entity.radiusWu;
    const maxX = this.cols * this.tileSizeWu - entity.radiusWu;
    const maxY = this.rows * this.tileSizeWu - entity.radiusWu;
    const nextX = Math.min(maxX, Math.max(min, entity.x + stepX));
    if (!this.collides(nextX, entity.y, entity.radiusWu)) entity.x = round2(nextX);
    const nextY = Math.min(maxY, Math.max(min, entity.y + stepY));
    if (!this.collides(entity.x, nextY, entity.radiusWu)) entity.y = round2(nextY);
  }

  collides(x: number, y: number, radiusWu: number): boolean {
    if (x - radiusWu < 0 || y - radiusWu < 0) return true;
    if (x + radiusWu > this.cols * this.tileSizeWu || y + radiusWu > this.rows * this.tileSizeWu) return true;
    const minCol = Math.floor((x - radiusWu) / this.tileSizeWu);
    const maxCol = Math.floor((x + radiusWu) / this.tileSizeWu);
    const minRow = Math.floor((y - radiusWu) / this.tileSizeWu);
    const maxRow = Math.floor((y + radiusWu) / this.tileSizeWu);
    for (let row = minRow; row <= maxRow; row += 1) {
      for (let col = minCol; col <= maxCol; col += 1) {
        const flag = this.flagAt(col, row);
        if ((flag & (TILE.BLOCKED | TILE.LOW_OBS)) !== 0) return true;
      }
    }
    return false;
  }

  snapshot(): WorldSnapshot {
    return {
      tick: this.tick,
      entities: [...this.entities.values()]
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
        .map((entity) => ({ ...entity })),
    };
  }

  private requireEntity(id: string): WorldEntity {
    const entity = this.entities.get(id);
    if (!entity) throw new Error("ENTITY_NOT_FOUND");
    return entity;
  }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
