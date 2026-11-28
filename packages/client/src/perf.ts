import { Application, Graphics } from "pixi.js";
import { projectToScreen } from "./render-plan.ts";

export interface PerfMeasurement {
  frames: number;
  durationMs: number;
  p50Ms: number;
  p99Ms: number;
  fps: number;
  low1Fps: number;
  transferBytes: number;
  renderer: string;
  softwareRenderer: boolean;
}

declare global {
  interface Window {
    __nhkPerf?: PerfMeasurement;
  }
}

const app = new Application();
await app.init({
  background: "#1b2029",
  resizeTo: window,
  antialias: false,
  autoDensity: true,
  resolution: window.devicePixelRatio || 1,
  preference: "webgl",
  autoStart: false,
});
if (!("gl" in app.renderer)) throw new Error("G0-PERF-CLI requires WebGL");
const gl = app.renderer.gl;
const info = gl.getExtension("WEBGL_debug_renderer_info");
const renderer = String((info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) ?? gl.getParameter(gl.RENDERER));
const softwareRenderer = /swiftshader|llvmpipe|software/i.test(renderer);
document.body.appendChild(app.canvas);

const entities = Array.from({ length: 50 }, (_, i) => {
  const col = i % 10 - 4.5;
  const row = Math.floor(i / 10) - 2;
  const shape = new Graphics().rect(-32, -64, 64, 64).fill(i % 2 ? "#c97449" : "#4d88c4");
  app.stage.addChild(shape);
  return { shape, x: col * 62 + row * 90, y: row * 90 - col * 62, phase: i * 0.7 };
});
const lights = Array.from({ length: 8 }, (_, i) => {
  const shape = new Graphics().circle(0, 0, 84).fill(i % 2 ? "#e5a24b" : "#4da6ff");
  shape.blendMode = "add";
  shape.alpha = 0.2;
  app.stage.addChild(shape);
  return { shape, phase: i * Math.PI / 4 };
});

const deltas: number[] = [];
let warmupStart: number | undefined;
let measureStart: number | undefined;
let previous = 0;

function frame(now: number): void {
  warmupStart ??= now;
  const t = (now - warmupStart) / 1000;
  const cx = app.screen.width / 2;
  const cy = app.screen.height / 2;
  for (const { shape, x, y, phase } of entities) {
    const { sx, sy } = projectToScreen(x + 24 * Math.sin(t + phase), y + 24 * Math.cos(t + phase));
    shape.position.set(cx + sx, cy + sy);
  }
  for (const { shape, phase } of lights) {
    shape.position.set(cx + 350 * Math.cos(t * 0.15 + phase), cy + 155 * Math.sin(t * 0.15 + phase));
  }
  app.render();

  if (measureStart === undefined) {
    if (now - warmupStart >= 1000) measureStart = now;
  } else {
    deltas.push(now - previous);
    const durationMs = now - measureStart;
    if (durationMs >= 5000) {
      deltas.sort((a, b) => a - b);
      const frames = deltas.length;
      const p50Ms = deltas[Math.ceil(0.5 * frames) - 1];
      const p99Ms = deltas[Math.ceil(0.99 * frames) - 1];
      const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
      const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
      const transferBytes = resources.reduce((sum, entry) => sum + entry.transferSize, navigation?.transferSize ?? 0);
      window.__nhkPerf = { frames, durationMs, p50Ms, p99Ms, fps: 1000 / p50Ms, low1Fps: 1000 / p99Ms, transferBytes, renderer, softwareRenderer };
      document.body.dataset.perf = "done";
      return;
    }
  }
  previous = now;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
