import { World } from "./world.ts";

export interface InstancePlayer {
  id: string;
  x: number;
  y: number;
  alive: boolean;
}

export interface SpawnOptions {
  aggroRadiusWu?: number;
  leashRadiusWu?: number;
  radiusWu?: number;
}

export interface SpawnState {
  spawnId: string;
  entityId: number;
  x: number;
  y: number;
  aggroRadiusWu: number;
  leashRadiusWu: number;
  targetId?: string;
}

export class GameInstance {
  readonly id: string;
  readonly world: World;
  readonly spawns = new Map<string, SpawnState>();
  private readonly credit = new Map<string, Set<string>>();

  constructor(id: string, world = new World()) {
    this.id = id;
    this.world = world;
  }

  spawnMob(index: number, x: number, y: number, options: SpawnOptions = {}): SpawnState {
    const spawnId = `${this.id}:spawn-${index}`;
    const entityId = 1000 + index;
    if (this.spawns.has(spawnId)) throw new Error("SPAWN_EXISTS");
    const spawn: SpawnState = {
      spawnId,
      entityId,
      x,
      y,
      aggroRadiusWu: options.aggroRadiusWu ?? 300,
      leashRadiusWu: options.leashRadiusWu ?? 512,
    };
    this.spawns.set(spawnId, spawn);
    this.world.addEntity({
      id: mobEntityId(spawnId),
      x,
      y,
      radiusWu: options.radiusWu ?? 24,
      speedWuPerTick: 11,
    });
    return spawn;
  }

  tick(players: readonly InstancePlayer[]): void {
    const ordered = [...this.spawns.values()].sort((a, b) => (a.spawnId < b.spawnId ? -1 : 1));
    for (const spawn of ordered) {
      const mob = this.world.entities.get(mobEntityId(spawn.spawnId));
      if (!mob) continue;
      const distanceFromSpawn = Math.sqrt((mob.x - spawn.x) ** 2 + (mob.y - spawn.y) ** 2);
      const current = spawn.targetId ? players.find((player) => player.id === spawn.targetId) : undefined;
      if (spawn.targetId) {
        if (!current || !current.alive || distanceFromSpawn > spawn.leashRadiusWu) {
          spawn.targetId = undefined;
          this.world.setTarget(mob.id, spawn.x, spawn.y);
        } else {
          this.world.setTarget(mob.id, current.x, current.y);
        }
      } else {
        const nearest = nearestAlive(players, mob.x, mob.y, spawn.aggroRadiusWu);
        if (nearest) {
          spawn.targetId = nearest.id;
          this.world.setTarget(mob.id, nearest.x, nearest.y);
        }
      }
    }
    this.world.tickOnce();
  }

  recordKill(characterId: string, spawnId: string): boolean {
    if (!this.spawns.has(spawnId)) throw new Error("SPAWN_NOT_FOUND");
    const set = this.credit.get(characterId) ?? new Set<string>();
    if (set.has(spawnId)) return false;
    set.add(spawnId);
    this.credit.set(characterId, set);
    return true;
  }

  hasCredit(characterId: string, spawnId: string): boolean {
    return this.credit.get(characterId)?.has(spawnId) ?? false;
  }

  resetSpawn(spawnId: string): void {
    const spawn = this.spawns.get(spawnId);
    if (!spawn) throw new Error("SPAWN_NOT_FOUND");
    const mob = this.world.entities.get(mobEntityId(spawnId));
    if (mob) {
      mob.x = spawn.x;
      mob.y = spawn.y;
      mob.targetX = undefined;
      mob.targetY = undefined;
    }
    spawn.targetId = undefined;
  }

  snapshot(centerX: number, centerY: number, radiusWu = 768): ReturnType<World["snapshot"]> {
    const snapshot = this.world.snapshot();
    return {
      tick: snapshot.tick,
      entities: snapshot.entities.filter((entity) => {
        const distance = Math.sqrt((entity.x - centerX) ** 2 + (entity.y - centerY) ** 2);
        return distance <= radiusWu;
      }),
    };
  }
}

export class InstanceManager {
  readonly instances = new Map<string, GameInstance>();
  readonly maxInstances: number;

  constructor(maxInstances = 16) {
    this.maxInstances = maxInstances;
  }

  create(id: string): GameInstance {
    if (this.instances.has(id)) throw new Error("INSTANCE_EXISTS");
    if (this.instances.size >= this.maxInstances) throw new Error("INSTANCE_LIMIT");
    const instance = new GameInstance(id);
    this.instances.set(id, instance);
    return instance;
  }

  tickAll(playersByInstance: Map<string, readonly InstancePlayer[]>): void {
    const ordered = [...this.instances.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
    for (const instance of ordered) instance.tick(playersByInstance.get(instance.id) ?? []);
  }
}

function mobEntityId(spawnId: string): string {
  return `mob:${spawnId}`;
}

function nearestAlive(players: readonly InstancePlayer[], x: number, y: number, radius: number): InstancePlayer | undefined {
  let best: InstancePlayer | undefined;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const player of players) {
    if (!player.alive) continue;
    const distance = Math.sqrt((player.x - x) ** 2 + (player.y - y) ** 2);
    if (distance <= radius && distance < bestDistance) {
      best = player;
      bestDistance = distance;
    }
  }
  return best;
}
