import assert from "node:assert/strict";
import test from "node:test";
import {
  ART_GROUND, ART_LIGHTS, ART_TELEGRAPH, compositeAdditive, contrastRatio, pivotDriftPx, relativeLuminance,
} from "../packages/client/src/art-metrics.ts";

test("art luminance and contrast match known WCAG values", () => {
  assert.equal(relativeLuminance([0, 0, 0]), 0);
  assert.equal(relativeLuminance([255, 0, 0]), 0.2126);
  assert.equal(contrastRatio([0, 0, 0], [255, 255, 255]), 21);
  assert.equal(contrastRatio([255, 255, 255], [0, 0, 0]), 21);
  assert.ok(Math.abs(contrastRatio([119, 119, 119], [255, 255, 255]) - 4.478089) < 1e-6);
});

test("art pivot stays on the ground across frame sizes and odd pivots", () => {
  for (const frame of [
    { x: 0, y: 0, w: 48, h: 48, pivotX: 0.5, pivotY: 1 },
    { x: 96, y: 192, w: 47.5, h: 45.5, pivotX: 0.13, pivotY: 0.92 },
    { x: 192, y: 0, w: 53, h: 71, pivotX: 0.875, pivotY: 0.2 },
  ]) {
    assert.deepEqual(pivotDriftPx(frame, 640, 360), { dx: 0, dy: 0 });
  }
});

test("additive compositing applies alpha and clamps channels", () => {
  assert.deepEqual(compositeAdditive([240, -10, 50], [
    { color: [40, 10, 30], alpha: 0.5 }, { color: [16, 0, 10], alpha: 0.25 },
  ]), [255, 0, 67.5]);
});

test("the art telegraph maintains 4.5:1 contrast over all eight warm lights", () => {
  assert.equal(ART_LIGHTS.length, 8);
  const litGround = compositeAdditive(ART_GROUND, ART_LIGHTS);
  assert.ok(contrastRatio(ART_TELEGRAPH, litGround) >= 4.5);
});
