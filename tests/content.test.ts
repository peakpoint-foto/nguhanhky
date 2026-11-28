import test from "node:test";
import assert from "node:assert/strict";
import { CONFIG_HASH, CONFIG_VERSION, CONFIG_VERSION_FULL, CONTENT, MAP, WIRE } from "../packages/shared/src/content/index.ts";

test("content version and approved constants", () => {
  assert.equal(CONFIG_VERSION, "content-0.1.0");
  assert.equal(CONTENT.configVersion, CONFIG_VERSION);
  assert.equal(CONFIG_HASH.length, 8);
  assert.equal(CONFIG_VERSION_FULL, `content-0.1.0+${CONFIG_HASH}`);
  assert.equal(CONTENT.manifest.schemaVersion, "1.2.0");
  assert.deepEqual(MAP.tilePx, [96, 48]);
  assert.equal(MAP.tileSizeWu, 64);
  assert.equal(WIRE.protocolVersion, 0x0201);
  assert.equal(WIRE.subprotocol, "nhk.v1.2");
  assert.equal(CONTENT.firstWin.tpFromSalvage, 1);
  assert.equal(CONTENT.firstWin.coin, 50);
  assert.equal(CONTENT.tgphReward.total, 15);
  assert.equal(CONTENT.potion.refreshWindowTicks, 60);
  assert.equal(CONTENT.regen.freshSpawnOffsetTicks, 60);
  assert.equal(CONTENT.durability.max, 100);
  assert.equal(CONTENT.durability.repairCoinPerPoint, 1);
});
