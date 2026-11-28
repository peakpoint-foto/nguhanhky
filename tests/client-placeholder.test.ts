import test from "node:test";
import assert from "node:assert/strict";
import { PLACEHOLDER_COLORS, placeholderEntity, placeholderMapCell, placeholderTelegraph } from "../packages/client/src/placeholder.ts";

test("placeholder uses approved palette", () => {
  assert.equal(PLACEHOLDER_COLORS.enemyTelegraph, "#ef4444");
  assert.equal(PLACEHOLDER_COLORS.selfTelegraph, "#e0f2fe");
  assert.equal(placeholderMapCell("blocked"), "#1b2029");
  assert.equal(placeholderMapCell("lowObs"), "#574a3c");
});

test("placeholder entity and telegraph geometry", () => {
  const player = placeholderEntity("player", 10, 20);
  assert.deepEqual(player, { x: 10, y: 20, width: 64, height: 64, color: "#4d88c4" });
  const elite = placeholderEntity("elite", 0, 0);
  assert.equal(elite.width, 96);
  const self = placeholderTelegraph("self");
  assert.equal(self.fillAlpha, 0);
  const enemy = placeholderTelegraph("enemy", 180, 45);
  assert.deepEqual(enemy, { radiusWu: 180, halfAngleDeg: 45, color: "#ef4444", fillAlpha: 0.42 });
});
