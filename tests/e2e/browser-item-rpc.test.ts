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

async function setup(pool: pg.Pool) {
  await migrate(pool);
  const store = new PostgresOwnership(pool);
  const character = await store.createCharacter({ name: `e2e-${randomUUID()}`, bagItems: 1 });
  const item = await pool.query<{ id: string }>(
    "select id from items where owner_id=$1 and location='bag' limit 1",
    [character.id],
  );
  const itemId = item.rows[0].id;
  await pool.query("update items set durability=50 where id=$1", [itemId]);
  await pool.query(
    "insert into item_affixes(item_id, affix_index, type, value, reserved) values($1,0,'Atk',3,false),($1,1,'Def',2,false)",
    [itemId],
  );
  const grant = await pool.query<{ id: string }>(
    "insert into operations(id, character_id, request_id, content_hash, result_json, revision) values(gen_random_uuid(),$1,'grant','grant','{}'::jsonb,0) returning id",
    [character.id],
  );
  for (const [asset, delta] of [["tp_locked", 10], ["coin_locked", 100]] as const) {
    await pool.query(
      `insert into ledger_entries(character_id, kind, asset, delta, source, sink, ref_operation_id, revision)
       values($1,'grant',$2,$3,'admin','grant',$4,0)`,
      [character.id, asset, delta, grant.rows[0].id],
    );
  }
  await pool.query("update characters set tp_locked=10, coin_locked=100 where id=$1", [character.id]);
  const session = await store.login(character.id, "s1");
  return { store, character, itemId, session };
}

async function waitText(page: import("playwright").Page, prefix: string, timeout = 5000): Promise<string> {
  try {
    await page.waitForFunction(
      ({ selector, prefix }) => {
        const text = document.querySelector(selector)?.textContent ?? "";
        return text.startsWith(prefix);
      },
      { selector: "#item-status", prefix },
      { timeout },
    );
  } catch (error) {
    const text = (await page.locator("#item-status").textContent()) ?? "";
    const hud = (await page.locator("#hud").textContent()) ?? "";
    throw new Error(`waitText("${prefix}") failed; status="${text}" hud="${hud}"; ${String(error)}`);
  }
  return (await page.locator("#item-status").textContent()) ?? "";
}

test("built client drives reroll and repair RPC through a real browser", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString: url });
  const gateway = new GameGateway();
  let statics: Server | undefined;
  let browser: import("playwright").Browser | undefined;
  try {
    const { store, character, itemId, session } = await setup(pool);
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
    const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(String(error)));
    const params = new URLSearchParams({
      item: itemId,
      character: character.id,
      session: "s1",
      gen: String(session.generation),
      ws: `ws://127.0.0.1:${gatewayPort}`,
    });
    await page.goto(`http://127.0.0.1:${staticServer.port}/?${params.toString()}`);
    await page.waitForSelector("[data-item-action='preview_reroll']:not([disabled])", { timeout: 10000 });
    await page.waitForSelector("body[data-ws='open']", { timeout: 10000 });

    await page.keyboard.press("r");
    const preview = await waitText(page, "xem tẩy:");
    assert.match(preview, /TP \+ 20 coin/);
    assert.match(preview, /rev 0/);

    await page.keyboard.press("t");
    const applied = await waitText(page, "tẩy:");
    assert.match(applied, /rev 1/);
    const balances = await pool.query<any>(
      "select tp_locked, coin_locked, revision from characters where id=$1",
      [character.id],
    );
    assert.equal(Number(balances.rows[0].tp_locked), 9);
    assert.equal(Number(balances.rows[0].coin_locked), 80);
    assert.equal(Number(balances.rows[0].revision), 1);

    await page.keyboard.press("y");
    const repairPreview = await waitText(page, "xem sửa:");
    assert.match(repairPreview, /miễn phí/);
    assert.match(repairPreview, /rev 1/);

    await page.keyboard.press("u");
    const repaired = await waitText(page, "sửa:");
    assert.match(repaired, /bền 100/);
    assert.match(repaired, /rev 2/);
    const itemRow = await pool.query<any>("select durability from items where id=$1", [itemId]);
    assert.equal(Number(itemRow.rows[0].durability), 100);

    assert.deepEqual(pageErrors, []);
  } finally {
    await browser?.close();
    if (statics) await new Promise<void>((resolve) => statics!.close(() => resolve()));
    await gateway.stop();
    await pool.end();
  }
});
