export type Drive = "clock" | "phase";
export type PhaseName = "windup" | "active" | "recovery" | "hitstun" | "dash";

export interface PhaseFrames {
  windup?: readonly number[];
  active?: readonly number[];
  recovery?: readonly number[];
  hitstun?: readonly number[];
  dash?: readonly number[];
}

export interface AnimationDef {
  drive: Drive;
  frames?: number;
  ticksPerFrame?: number;
  phaseFrames?: PhaseFrames;
  holdLast?: boolean;
  frameCount?: number;
}

export interface Manifest {
  schemaVersion: string;
  animations: Record<string, AnimationDef>;
}

const PHASE_NAMES: readonly PhaseName[] = ["windup", "active", "recovery", "hitstun", "dash"];

export function validateManifest(manifest: Manifest, expectedVersion = "1.2.0"): string[] {
  const errors: string[] = [];
  if (manifest.schemaVersion !== expectedVersion) {
    errors.push(`schemaVersion must be ${expectedVersion}`);
  }
  const entries = Object.entries(manifest.animations ?? {});
  if (entries.length === 0) errors.push("animations must not be empty");

  for (const [name, animation] of entries) {
    if (animation.drive !== "clock" && animation.drive !== "phase") {
      errors.push(`${name}: drive must be clock or phase`);
      continue;
    }
    if (animation.drive === "clock") {
      if (!Number.isInteger(animation.frames) || (animation.frames ?? 0) < 1) {
        errors.push(`${name}: clock frames must be a positive integer`);
      }
      if (!Number.isInteger(animation.ticksPerFrame) || (animation.ticksPerFrame ?? 0) < 1) {
        errors.push(`${name}: clock ticksPerFrame must be a positive integer`);
      }
      if (animation.phaseFrames) errors.push(`${name}: clock must not have phaseFrames`);
      continue;
    }

    if (!animation.phaseFrames || Object.keys(animation.phaseFrames).length === 0) {
      errors.push(`${name}: phase must have phaseFrames`);
      continue;
    }
    if (animation.frames !== undefined || animation.ticksPerFrame !== undefined) {
      errors.push(`${name}: phase must not have frames/ticksPerFrame`);
    }
    for (const [phase, indices] of Object.entries(animation.phaseFrames)) {
      if (!PHASE_NAMES.includes(phase as PhaseName)) {
        errors.push(`${name}: unknown phase ${phase}`);
        continue;
      }
      if (!Array.isArray(indices) || indices.length === 0) {
        errors.push(`${name}: phase ${phase} must not be empty`);
        continue;
      }
      for (const index of indices) {
        if (!Number.isInteger(index) || index < 0) {
          errors.push(`${name}: phase ${phase} has invalid frame index ${index}`);
        }
        if (animation.frameCount !== undefined && index >= animation.frameCount) {
          errors.push(`${name}: phase ${phase} frame ${index} >= frameCount ${animation.frameCount}`);
        }
      }
    }
  }
  return errors;
}

export function selectFrame(frames: readonly number[], phaseTicks: number, phaseDuration: number): number {
  if (frames.length === 0) throw new Error("frames must not be empty");
  if (phaseDuration <= 0) throw new Error("phaseDuration must be positive");
  const t = Math.max(0, Math.min(phaseDuration - 1, phaseTicks));
  const index = Math.min(frames.length - 1, Math.floor((t * frames.length) / phaseDuration));
  return frames[index];
}

export function directionIndex(thetaDeg: number): number {
  return ((Math.round(thetaDeg / 45) % 8) + 8) % 8;
}

export const DIRECTION_ORDER = ["SE", "S", "SW", "W", "NW", "N", "NE", "E"] as const;
