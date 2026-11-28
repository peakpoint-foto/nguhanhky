import { ATTACKS } from "../../shared/src/content/index.ts";
import { attackCycleTicks, hitstunTicks } from "../../shared/src/rules/attack.ts";
import { calcDamage } from "../../shared/src/rules/damage.ts";
import { World } from "./world.ts";

export type CombatPhase = "IDLE" | "WINDUP" | "ACTIVE" | "RECOVERY" | "DASHING" | "HITSTUNNED";

export interface CombatEntityConfig {
  id: number;
  x: number;
  y: number;
  radiusWu?: number;
  hp: number;
  maxHp: number;
  mana?: number;
  maxMana?: number;
  stamina?: number;
  maxStamina?: number;
  flat?: number;
  bp?: number;
  defensePercent?: number;
  atkSpeedPct?: number;
  safeZone?: boolean;
}

export interface CombatEntity extends CombatEntityConfig {
  radiusWu: number;
  mana: number;
  maxMana: number;
  stamina: number;
  maxStamina: number;
  flat: number;
  bp: number;
  defensePercent: number;
  atkSpeedPct: number;
  safeZone: boolean;
  phase: CombatPhase;
  skillId: number;
  castId: number;
  phaseTicksLeft: number;
  phaseDuration: number;
  hitstunTicks: number;
  chillTicks: number;
  aimRad: number;
  moveDirRad: number;
  hitTargets: Set<number>;
  cooldowns: Map<number, number>;
}

export interface CombatEventResult {
  serverTick: number;
  castId: number;
  attackerId: number;
  targetId: number;
  damage: number;
  hitstunTicks: number;
  chillTicks: number;
}

export interface CastResult {
  ok: boolean;
  error?: "HITSTUNNED" | "BUSY" | "NOT_ENOUGH_MANA" | "NOT_ENOUGH_STAMINA" | "COOLDOWN" | "UNKNOWN_SKILL";
}

export const SKILL = {
  BASIC: 1,
  TRAM_PHONG: 2,
  KHINH_CONG: 3,
} as const;

export class CombatSystem {
  readonly world: World;
  readonly entities = new Map<number, CombatEntity>();
  tick = 0;
  private nextCastId = 1;

  constructor(world = new World()) {
    this.world = world;
  }

  addEntity(config: CombatEntityConfig): CombatEntity {
    const entity: CombatEntity = {
      ...config,
      radiusWu: config.radiusWu ?? 20,
      mana: config.mana ?? 100,
      maxMana: config.maxMana ?? 100,
      stamina: config.stamina ?? 100,
      maxStamina: config.maxStamina ?? 100,
      flat: config.flat ?? 8,
      bp: config.bp ?? 1000,
      defensePercent: config.defensePercent ?? 20,
      atkSpeedPct: config.atkSpeedPct ?? 43,
      safeZone: config.safeZone ?? false,
      phase: "IDLE",
      skillId: 0,
      castId: 0,
      phaseTicksLeft: 0,
      phaseDuration: 0,
      hitstunTicks: 0,
      chillTicks: 0,
      aimRad: 0,
      moveDirRad: 0,
      hitTargets: new Set(),
      cooldowns: new Map(),
    };
    this.entities.set(entity.id, entity);
    this.world.addEntity({
      id: String(entity.id),
      x: entity.x,
      y: entity.y,
      radiusWu: entity.radiusWu,
      speedWuPerTick: 11,
    });
    return entity;
  }

  syncFromWorld(): void {
    for (const entity of this.entities.values()) {
      const worldEntity = this.world.entities.get(String(entity.id));
      if (worldEntity) {
        entity.x = worldEntity.x;
        entity.y = worldEntity.y;
      }
    }
  }

  startCast(id: number, skillId: number, aimRad: number): CastResult {
    const entity = this.require(id);
    if (entity.hitstunTicks > 0) return { ok: false, error: "HITSTUNNED" };
    if (entity.phase !== "IDLE") return { ok: false, error: "BUSY" };
    if (skillId !== SKILL.BASIC && skillId !== SKILL.TRAM_PHONG) return { ok: false, error: "UNKNOWN_SKILL" };
    const cooldown = entity.cooldowns.get(skillId) ?? 0;
    if (cooldown > 0) return { ok: false, error: "COOLDOWN" };
    const skill = skillId === SKILL.BASIC ? ATTACKS.basic : ATTACKS.tramPhong;
    if (entity.mana < skill.manaCost) return { ok: false, error: "NOT_ENOUGH_MANA" };

    entity.mana -= skill.manaCost;
    entity.cooldowns.set(skillId, skill.cooldownTicks);
    entity.skillId = skillId;
    entity.castId = this.nextCastId++;
    entity.aimRad = aimRad;
    entity.phase = "WINDUP";
    entity.phaseTicksLeft = skill.windupTicks;
    entity.phaseDuration = skill.windupTicks;
    entity.hitTargets.clear();
    return { ok: true };
  }

  startDash(id: number, dirRad: number): CastResult {
    const entity = this.require(id);
    if (entity.hitstunTicks > 0) return { ok: false, error: "HITSTUNNED" };
    if (entity.phase !== "IDLE") return { ok: false, error: "BUSY" };
    const cooldown = entity.cooldowns.get(SKILL.KHINH_CONG) ?? 0;
    if (cooldown > 0) return { ok: false, error: "COOLDOWN" };
    if (entity.stamina < ATTACKS.khinhCong.staminaCost) return { ok: false, error: "NOT_ENOUGH_STAMINA" };
    entity.stamina -= ATTACKS.khinhCong.staminaCost;
    entity.cooldowns.set(SKILL.KHINH_CONG, ATTACKS.khinhCong.cooldownTicks);
    entity.skillId = SKILL.KHINH_CONG;
    entity.castId = this.nextCastId++;
    entity.moveDirRad = dirRad;
    entity.phase = "DASHING";
    entity.phaseTicksLeft = ATTACKS.khinhCong.activeTicks;
    entity.phaseDuration = ATTACKS.khinhCong.activeTicks;
    return { ok: true };
  }

  tickOnce(): CombatEventResult[] {
    this.tick += 1;
    const events: CombatEventResult[] = [];
    const ordered = [...this.entities.values()].sort((a, b) => a.id - b.id);
    for (const entity of ordered) {
      for (const [skillId, ticks] of [...entity.cooldowns.entries()]) {
        entity.cooldowns.set(skillId, Math.max(0, ticks - 1));
      }
      if (entity.hitstunTicks > 0) {
        entity.hitstunTicks -= 1;
        entity.phase = entity.hitstunTicks > 0 ? "HITSTUNNED" : "IDLE";
        if (entity.phase === "IDLE") {
          entity.skillId = 0;
          entity.phaseTicksLeft = 0;
        }
        continue;
      }
      if (entity.phase === "IDLE") continue;
      if (entity.phase === "DASHING") {
        this.stepDash(entity);
        entity.phaseTicksLeft -= 1;
        if (entity.phaseTicksLeft <= 0) entity.phase = "IDLE";
        continue;
      }
      if (entity.phase === "WINDUP") {
        entity.phaseTicksLeft -= 1;
        if (entity.phaseTicksLeft <= 0) {
          const activeTicks = entity.skillId === SKILL.BASIC ? ATTACKS.basic.activeTicks : ATTACKS.tramPhong.activeTicks;
          entity.phase = "ACTIVE";
          entity.phaseTicksLeft = activeTicks;
          entity.phaseDuration = activeTicks;
          entity.hitTargets.clear();
          events.push(...this.resolveHits(entity));
        }
        continue;
      }
      if (entity.phase === "ACTIVE") {
        entity.phaseTicksLeft -= 1;
        if (entity.phaseTicksLeft <= 0) {
          const recoveryTicks = entity.skillId === SKILL.BASIC
            ? Math.max(0, attackCycleTicks(entity.atkSpeedPct) - ATTACKS.basic.windupTicks - ATTACKS.basic.activeTicks)
            : ATTACKS.tramPhong.recoveryTicks;
          entity.phase = "RECOVERY";
          entity.phaseTicksLeft = recoveryTicks;
          entity.phaseDuration = recoveryTicks;
        } else {
          events.push(...this.resolveHits(entity));
        }
        continue;
      }
      if (entity.phase === "RECOVERY") {
        entity.phaseTicksLeft -= 1;
        if (entity.phaseTicksLeft <= 0) {
          entity.phase = "IDLE";
          entity.skillId = 0;
        }
      }
    }
    return events;
  }

  private resolveHits(attacker: CombatEntity): CombatEventResult[] {
    const skill = attacker.skillId === SKILL.BASIC ? ATTACKS.basic : ATTACKS.tramPhong;
    const events: CombatEventResult[] = [];
    const targets = [...this.entities.values()]
      .filter((target) => target.id !== attacker.id && target.hp > 0 && !target.safeZone)
      .sort((a, b) => a.id - b.id);
    for (const target of targets) {
      if (attacker.hitTargets.has(target.id)) continue;
      if (!this.inArc(attacker, target, skill.arcRadiusWu, skill.arcHalfAngleDeg)) continue;
      attacker.hitTargets.add(target.id);
      const damage = calcDamage({
        base: skill.base,
        flat: attacker.flat,
        bp: attacker.bp,
        def: target.defensePercent,
      });
      const appliedHitstun = hitstunTicks(skill.baseHitstunTicks, 0);
      target.hp = Math.max(0, target.hp - damage);
      target.hitstunTicks = Math.max(target.hitstunTicks, appliedHitstun);
      target.chillTicks = Math.max(target.chillTicks, "chillTicks" in skill ? skill.chillTicks : 0);
      if (target.phase === "WINDUP" || target.phase === "DASHING") {
        target.phase = "HITSTUNNED";
        target.skillId = 0;
        target.phaseTicksLeft = 0;
      }
      events.push({
        serverTick: this.tick,
        castId: attacker.castId,
        attackerId: attacker.id,
        targetId: target.id,
        damage,
        hitstunTicks: appliedHitstun,
        chillTicks: "chillTicks" in skill ? skill.chillTicks : 0,
      });
    }
    return events;
  }

  private inArc(attacker: CombatEntity, target: CombatEntity, radiusWu: number, halfAngleDeg: number): boolean {
    const dx = target.x - attacker.x;
    const dy = target.y - attacker.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance > radiusWu + target.radiusWu) return false;
    if (distance === 0) return true;
    const angle = Math.atan2(dy, dx);
    const delta = Math.atan2(Math.sin(angle - attacker.aimRad), Math.cos(angle - attacker.aimRad));
    return Math.abs(delta) <= (halfAngleDeg * Math.PI) / 180;
  }

  private stepDash(entity: CombatEntity): void {
    const worldEntity = this.world.entities.get(String(entity.id));
    if (!worldEntity) return;
    const step = ATTACKS.khinhCong.stepWu;
    this.world.stepEntity(worldEntity, Math.cos(entity.moveDirRad) * step, Math.sin(entity.moveDirRad) * step);
    entity.x = worldEntity.x;
    entity.y = worldEntity.y;
  }

  private require(id: number): CombatEntity {
    const entity = this.entities.get(id);
    if (!entity) throw new Error("ENTITY_NOT_FOUND");
    return entity;
  }
}
