export type Facing = "S" | "SW" | "W" | "NW" | "N";

export const FACINGS: readonly Facing[] = ["S", "SW", "W", "NW", "N"];

export interface AtlasFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  pivotX: number;
  pivotY: number;
  durationTicks: number;
}

export interface AtlasAnimation {
  loop: boolean;
  frames: Partial<Record<Facing, AtlasFrame[]>>;
}

export interface Atlas {
  image: string;
  frameWidth: number;
  frameHeight: number;
  tileWidth: number;
  tileHeight: number;
  animations: Record<string, AtlasAnimation>;
}

export interface AtlasIssue {
  path: string;
  message: string;
}

export function validateAtlas(atlas: Atlas): AtlasIssue[] {
  const issues: AtlasIssue[] = [];
  if (!Number.isInteger(atlas.frameWidth) || atlas.frameWidth <= 0) {
    issues.push({ path: "frameWidth", message: "must be a positive integer" });
  }
  if (!Number.isInteger(atlas.frameHeight) || atlas.frameHeight <= 0) {
    issues.push({ path: "frameHeight", message: "must be a positive integer" });
  }
  if (atlas.tileWidth !== 96 || atlas.tileHeight !== 48) {
    issues.push({ path: "tile", message: `expected 96x48, got ${atlas.tileWidth}x${atlas.tileHeight}` });
  }
  const animationNames = Object.keys(atlas.animations);
  if (animationNames.length === 0) issues.push({ path: "animations", message: "at least one animation is required" });
  for (const name of animationNames) {
    const animation = atlas.animations[name];
    if (animation.frames === undefined) {
      issues.push({ path: `animations.${name}.frames`, message: "frames are required" });
      continue;
    }
    for (const facing of FACINGS) {
      const frames = animation.frames[facing];
      if (!frames || frames.length === 0) {
        issues.push({ path: `animations.${name}.frames.${facing}`, message: "facing is missing or empty" });
        continue;
      }
      frames.forEach((frame, index) => {
        const path = `animations.${name}.frames.${facing}[${index}]`;
        if (frame.w <= 0 || frame.h <= 0) issues.push({ path, message: "frame size must be positive" });
        if (frame.w > atlas.frameWidth || frame.h > atlas.frameHeight) {
          issues.push({ path, message: "frame exceeds declared frame size" });
        }
        if (frame.x < 0 || frame.y < 0) issues.push({ path, message: "frame offset must be non-negative" });
        if (frame.pivotX < 0 || frame.pivotX > 1) issues.push({ path, message: "pivotX must be within 0..1" });
        if (frame.pivotY < 0 || frame.pivotY > 1) issues.push({ path, message: "pivotY must be within 0..1" });
        if (!Number.isInteger(frame.durationTicks) || frame.durationTicks <= 0) {
          issues.push({ path, message: "durationTicks must be a positive integer" });
        }
      });
    }
  }
  return issues;
}

export function frameAt(animation: AtlasAnimation, facing: Facing, tick: number): AtlasFrame {
  const frames = animation.frames[facing];
  if (!frames || frames.length === 0) throw new Error(`NO_FRAMES:${facing}`);
  const total = frames.reduce((sum, frame) => sum + frame.durationTicks, 0);
  let local = animation.loop ? ((tick % total) + total) % total : Math.min(tick, total - 1);
  for (const frame of frames) {
    if (local < frame.durationTicks) return frame;
    local -= frame.durationTicks;
  }
  return frames[frames.length - 1];
}
