import { Application, Graphics } from "pixi.js";
import atlas from "../../../assets/atlas/character.json";
import { FACINGS } from "./atlas.ts";
import {
  ART_GROUND, ART_LIGHTS, ART_TELEGRAPH, compositeAdditive, contrastRatio, pivotDriftPx, type ArtMeasurement, type FrameBox,
} from "./art-metrics.ts";

declare global {
  interface Window {
    __nhkArt?: ArtMeasurement;
  }
}

const width = 1280;
const height = 720;
const groundX = width / 2;
const groundY = height / 2;
const ringRadius = 76;
const ringWidth = 6;
const orbit = 112;
const lightRadius = orbit + ringRadius + ringWidth;
const rgb = ([r, g, b]: [number, number, number]) => (r << 16) | (g << 8) | b;
const base = rgb(ART_GROUND);

const app = new Application();
await app.init({
  width, height, background: base, antialias: true, autoDensity: true,
  resolution: window.devicePixelRatio || 1, preference: "webgl", autoStart: false,
});
if (!("gl" in app.renderer)) throw new Error("G0-ART-SHADER requires WebGL");
const gl = app.renderer.gl;
const info = gl.getExtension("WEBGL_debug_renderer_info");
const renderer = String((info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) ?? gl.getParameter(gl.RENDERER));
document.body.appendChild(app.canvas);

const grid = new Graphics();
for (let x = 0; x <= width; x += 40) grid.moveTo(x, 0).lineTo(x, height);
for (let y = 0; y <= height; y += 40) grid.moveTo(0, y).lineTo(width, y);
grid.stroke({ color: 0x303847, width: 1 });
const pad = new Graphics().circle(groundX, groundY, ringRadius + 12).fill(base);
const body = new Graphics();
app.stage.addChild(grid, pad, body);

const lights = ART_LIGHTS.map(({ color, alpha }) => {
  const shape = new Graphics().circle(0, 0, lightRadius).fill(rgb(color));
  shape.alpha = alpha;
  shape.blendMode = "add";
  app.stage.addChild(shape);
  return shape;
});
app.stage.addChild(new Graphics()
  .circle(groundX, groundY, ringRadius).stroke({ color: rgb(ART_TELEGRAPH), width: ringWidth })
  .circle(groundX, groundY, 3).fill(rgb(ART_TELEGRAPH)));

const frames = Object.values(atlas.animations).flatMap(({ frames }) => FACINGS.flatMap((facing) => frames[facing]));
const dpr = app.renderer.resolution;
const halfSample = Math.ceil(60 * dpr);
const sampleSize = halfSample * 2;
const sampleX = Math.floor(groundX * dpr) - halfSample;
const sampleY = Math.floor(groundY * dpr) - halfSample;
const pixels = new Uint8Array(sampleSize * sampleSize * 4);
let framesChecked = 0;
let maxPivotDriftPx = 0;

function renderedPivot(frame: FrameBox): { x: number; y: number } {
  gl.readPixels(sampleX, gl.drawingBufferHeight - sampleY - sampleSize, sampleSize, sampleSize, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  let left = sampleSize, top = sampleSize, right = 0, bottom = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 2] - pixels[i] < 40) continue;
    const x = (i / 4) % sampleSize;
    const y = sampleSize - 1 - Math.floor(i / (4 * sampleSize));
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x + 1);
    bottom = Math.max(bottom, y + 1);
  }
  if (right <= left || bottom <= top) throw new Error(`No rendered body for atlas frame ${framesChecked + 1}`);
  return {
    x: (sampleX + left + (right - left) * frame.pivotX) / dpr,
    y: (sampleY + top + (bottom - top) * frame.pivotY) / dpr,
  };
}

function draw(): void {
  const source = frames[framesChecked];
  const frame = { ...source, w: source.w * 0.5, h: source.h * 0.5 };
  body.clear().rect(0, 0, frame.w, frame.h).fill(0x4d88c4);
  body.position.set(groundX - frame.w * frame.pivotX, groundY - frame.h * frame.pivotY);
  for (const [i, light] of lights.entries()) {
    const phase = i * Math.PI / 4 + framesChecked * 0.008;
    light.position.set(groundX + orbit * Math.cos(phase), groundY + orbit * 0.65 * Math.sin(phase));
  }
  app.render();

  const { dx, dy } = pivotDriftPx(frame, groundX, groundY);
  const pivot = renderedPivot(frame);
  maxPivotDriftPx = Math.max(maxPivotDriftPx, Math.abs(dx), Math.abs(dy), Math.abs(pivot.x - groundX), Math.abs(pivot.y - groundY));
  framesChecked += 1;
  if (framesChecked < frames.length) {
    requestAnimationFrame(draw);
    return;
  }

  const litGround = compositeAdditive(ART_GROUND, ART_LIGHTS);
  const telegraphContrast = contrastRatio(ART_TELEGRAPH, litGround);
  window.__nhkArt = { framesChecked, maxPivotDriftPx, telegraphContrast, lights: lights.length, renderer };
  document.querySelector("#art-results")!.textContent =
    `${framesChecked} frame · lệch pivot ${maxPivotDriftPx} px · tương phản ${telegraphContrast.toFixed(3)}:1 · ${lights.length} đèn additive`;
  document.body.dataset.art = "done";
}

requestAnimationFrame(draw);
