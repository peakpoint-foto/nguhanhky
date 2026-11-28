export interface FrameBox {
  x: number;
  y: number;
  w: number;
  h: number;
  pivotX: number;
  pivotY: number;
}

type RGB = [number, number, number];

export const ART_GROUND: RGB = [24, 29, 39];
export const ART_TELEGRAPH: RGB = [224, 242, 254];
const warmPalette: RGB[] = [[229, 162, 75], [255, 130, 80], [245, 182, 103], [239, 148, 106]];
export const ART_LIGHTS = [...warmPalette, ...warmPalette].map((color) => ({ color, alpha: 0.05 }));

export function pivotDriftPx(frame: FrameBox, groundX: number, groundY: number): { dx: number; dy: number } {
  const pivotX = frame.w * frame.pivotX;
  const pivotY = frame.h * frame.pivotY;
  const bodyX = groundX - pivotX;
  const bodyY = groundY - pivotY;
  return { dx: bodyX + pivotX - groundX, dy: bodyY + pivotY - groundY };
}

export function relativeLuminance(rgb: RGB): number {
  const [r, g, b] = rgb.map((channel) => {
    const s = channel / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: RGB, b: RGB): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function compositeAdditive(base: RGB, lights: Array<{ color: RGB; alpha: number }>): RGB {
  const blend = (index: number) => Math.min(255, Math.max(0,
    lights.reduce((channel, { color, alpha }) => channel + color[index] * alpha, base[index]),
  ));
  return [blend(0), blend(1), blend(2)];
}

export interface ArtMeasurement {
  framesChecked: number;
  maxPivotDriftPx: number;
  telegraphContrast: number;
  lights: number;
  renderer: string;
}

export function isArtMeasurement(value: unknown): value is ArtMeasurement {
  if (!value || typeof value !== "object") return false;
  const { framesChecked, maxPivotDriftPx, telegraphContrast, lights, renderer } = value as ArtMeasurement;
  return Number.isSafeInteger(framesChecked) && framesChecked > 0
    && Number.isFinite(maxPivotDriftPx) && maxPivotDriftPx >= 0
    && Number.isFinite(telegraphContrast) && telegraphContrast >= 1 && telegraphContrast <= 21
    && lights === 8 && typeof renderer === "string" && renderer.trim().length > 0;
}
