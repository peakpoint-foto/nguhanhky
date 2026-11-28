import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { chromium } from "playwright";
import { GameGateway } from "../../packages/server/src/gateway.ts";
import { migrate } from "../../packages/server/src/migrate.ts";
import { PostgresOwnership } from "../../packages/server/src/postgres-ownership.ts";
import { PostgresDropPipeline } from "../../packages/server/src/postgres-drop.ts";
import { createInventoryServer } from "../../packages/server/src/inventory-api.ts";

const url = process.env.DATABASE_URL;
const enabled = Boolean(url);
const DIST = path.join(process.cwd(), "packages", "client", "dist");
const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
};

class FixedRng {
  readonly value: number;
  constructor(value: number) {
    this.value = value;
  }
  nextFloat(): number {
    return this.value;
  }
}

async function serveDist(): Promise<{ server: Server; port: number }> {
  const server = createServer(async (request, response) => {
    const requestPath = (request.url ?? "/").split("?")[0];
    const filePath = requestPath === "/" ? path.join(DIST, "index.html") : path.join(DIST, requestPath);
    try {
      const body = await readFile(filePath);
      response.writeHead(200, { "content-type": MIME[path.extname(filePath)] ?? "application/octet-stream" });
      response.end(body);
    } catch {
      response.writeHead(404);
      response.end("not found");
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("no port");
  return { server, port: address.port };
}

async function waitFor(page: import("playwright").Page, includes: string, timeout = 5000): Promise<string> {
  try {
    await page.waitForFunction(
      (needle) => (document.querySelector("#inventory-status")?.textContent ?? "").includes(needle),
      includes,
      { timeout },
    );
  } catch (error) {
    const text = (await page.locator("#inventory-status").textContent()) ?? "";
    throw new Error(`waitFor("${includes}") failed; status="${text}"; ${String(error)}`);
  }
  return (await page.locator("#inventory-status").textContent()) ?? "";
}

test("inventory UI drives drop, claim and quest through the postgres api", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  const gateway = new GameGateway();
  let statics: Server | undefined;
  let api: Awaited<ReturnType<typeof createInventoryServer>> | undefined;
  let browser: import("playwright").Browser | undefined;
  try {
    await migrate(pool);
    const store = new PostgresOwnership(pool);
    const character = await store.createCharacter({ name: `inv-${randomUUID()}`, bagItems: 0 });
    const session = await store.login(character.id, "s1");
    await pool.query(
      `insert into pity_counters(character_id, item_slot, misses, guaranteed_next, attempts)
       values($1,'weapon',2,true,2)`,
      [character.id],
    );
    await pool.query(
      `insert into quest_progress(character_id, quest_id, progress, state)
       values($1,'hunt-wolves',2,'active')`,
      [character.id],
    );

    const drops = new PostgresDropPipeline(pool, new FixedRng(0.9));
    api = await createInventoryServer({ pool, store, drops });
    const gatewayPort = await gateway.start(0, {
      autoTick: false,
      resolveBinding: (requestUrl) => {
        if (!requestUrl) return undefined;
        const query = new URL(requestUrl, "ws://127.0.0.1").searchParams;
        if (query.get("character") !== character.id) return undefined;
        if (query.get("session") !== "s1") return undefined;
        if (Number(query.get("gen")) !== session.generation) return undefined;
        return { store, characterId: character.id, sessionId: "s1", generation: session.generation };
      },
    });
    const staticServer = await serveDist();
    statics = staticServer.server;

    browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1100, height: 720 } });
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(String(error)));
    const params = new URLSearchParams({
      api: `http://127.0.0.1:${api.port}`,
      character: character.id,
      session: "s1",
      gen: String(session.generation),
      ws: `ws://127.0.0.1:${gatewayPort}`,
    });
    await page.goto(`http://127.0.0.1:${staticServer.port}/?${params.toString()}`);
    await page.waitForSelector("body[data-ws='open']", { timeout: 10000 });

    await page.keyboard.press("i");
    const initial = await waitFor(page, "túi 0");
    assert.match(initial, /pending 0/);

    await page.keyboard.press("d");
    const dropped = await waitFor(page, "drop weapon: trúng (bảo đảm)");
    assert.match(dropped, /pending 1/);

    await page.keyboard.press("c");
    const claimed = await waitFor(page, "đã nhận 1 claim, đặt 1 item");
    assert.match(claimed, /túi 1/);
    assert.match(claimed, /pending 0/);

    await page.keyboard.press("q");
    const quest = await waitFor(page, "hunt-wolves: 3 completed");
    assert.match(quest, /hunt-wolves 3 completed/);

    const item = await pool.query<any>("select location from items where owner_id=$1", [character.id]);
    assert.equal(item.rowCount, 1);
    assert.equal(item.rows[0].location, "bag");
    const questRow = await pool.query<any>(
      "select progress, state from quest_progress where character_id=$1 and quest_id='hunt-wolves'",
      [character.id],
    );
    assert.equal(Number(questRow.rows[0].progress), 3);
    assert.equal(questRow.rows[0].state, "completed");
    const pity = await pool.query<any>(
      "select misses, attempts, guaranteed_next from pity_counters where character_id=$1 and item_slot='weapon'",
      [character.id],
    );
    assert.equal(Number(pity.rows[0].misses), 0);
    assert.equal(Number(pity.rows[0].attempts), 0);
    assert.equal(pity.rows[0].guaranteed_next, false);

    await pool.query(
      "update pity_counters set attempts=3 where character_id=$1 and item_slot='weapon'",
      [character.id],
    );
    await page.keyboard.press("d");
    const failed = await waitFor(page, "ITEM_ATTEMPTS_EXHAUSTED");
    assert.match(failed, /lỗi:/);
    const afterFailure = await pool.query<any>("select count(*)::int as count from items where owner_id=$1", [character.id]);
    assert.equal(afterFailure.rows[0].count, 1);
    assert.deepEqual(pageErrors, []);
  } finally {
    await browser?.close();
    if (statics) await new Promise<void>((resolve) => statics!.close(() => resolve()));
    if (api) await api.close();
    await gateway.stop();
    await pool.end();
  }
});
