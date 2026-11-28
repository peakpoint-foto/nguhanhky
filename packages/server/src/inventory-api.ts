import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { Pool } from "pg";
import { CONFIG_VERSION_FULL } from "../../shared/src/content/index.ts";
import type { PostgresOwnership } from "./postgres-ownership.ts";
import type { PostgresDropPipeline } from "./postgres-drop.ts";

export interface InventoryServerOptions {
  pool: Pool;
  store: PostgresOwnership;
  drops: PostgresDropPipeline;
}

export interface InventoryServer {
  server: Server;
  port: number;
  close(): Promise<void>;
}

interface SessionQuery {
  characterId: string;
  sessionId: string;
  generation: number;
  revision: number;
}

export async function createInventoryServer(options: InventoryServerOptions, port = 0): Promise<InventoryServer> {
  const server = createServer((request, response) => {
    void handle(options, request, response).catch((error) => {
      send(response, 500, { ok: false, error: "INTERNAL", detail: String(error) });
    });
  });
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("NO_PORT");
  return {
    server,
    port: address.port,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

async function handle(options: InventoryServerOptions, request: IncomingMessage, response: ServerResponse): Promise<void> {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  if (request.method === "OPTIONS") {
    response.writeHead(204, corsHeaders());
    response.end();
    return;
  }
  if (request.method === "GET" && url.pathname === "/api/inventory") {
    const session = await resolveSession(options.pool, url.searchParams);
    if (!session) return send(response, 401, { ok: false, error: "SESSION_INVALID" });
    const state = await readInventory(options, session);
    return send(response, 200, { ok: true, ...state });
  }
  if (request.method === "POST" && url.pathname === "/api/claim") {
    const body = await readJson(request);
    const session = await resolveSession(options.pool, new URLSearchParams({
      character: String(body.characterId ?? ""),
      session: String(body.sessionId ?? ""),
      gen: String(body.generation ?? ""),
    }));
    if (!session) return send(response, 401, { ok: false, error: "SESSION_INVALID" });
    const claim = await options.store.claim({
      characterId: session.characterId,
      sessionId: session.sessionId,
      generation: session.generation,
      requestId: `${session.sessionId}:claim:${String(body.sourceKey)}`,
      expectedRevision: Number(body.expectedRevision ?? session.revision),
      configVersion: CONFIG_VERSION_FULL,
      sourceKey: String(body.sourceKey),
    });
    return send(response, claim.ok ? 200 : 409, claim);
  }
  if (request.method === "POST" && url.pathname === "/api/drop") {
    const body = await readJson(request);
    const session = await resolveSession(options.pool, new URLSearchParams({
      character: String(body.characterId ?? ""),
      session: String(body.sessionId ?? ""),
      gen: String(body.generation ?? ""),
    }));
    if (!session) return send(response, 401, { ok: false, error: "SESSION_INVALID" });
    const result = await options.drops.attempt({
      characterId: session.characterId,
      itemSlot: String(body.itemSlot ?? "weapon"),
      requestId: `${session.sessionId}:drop:${String(body.requestId)}`,
    });
    return send(response, result.ok ? 200 : 409, result);
  }
  if (request.method === "POST" && url.pathname === "/api/quest") {
    const body = await readJson(request);
    const session = await resolveSession(options.pool, new URLSearchParams({
      character: String(body.characterId ?? ""),
      session: String(body.sessionId ?? ""),
      gen: String(body.generation ?? ""),
    }));
    if (!session) return send(response, 401, { ok: false, error: "SESSION_INVALID" });
    const progress = await options.drops.advanceQuest({
      characterId: session.characterId,
      questId: String(body.questId ?? "hunt-wolves"),
      delta: Number(body.delta ?? 1),
      goal: Number(body.goal ?? 3),
    });
    return send(response, 200, { ok: true, progress });
  }
  return send(response, 404, { ok: false, error: "NOT_FOUND" });
}

async function readInventory(options: InventoryServerOptions, session: SessionQuery) {
  const character = await options.pool.query<any>(
    "select revision, coin_locked, tp_locked, first_arena_win from characters where id=$1",
    [session.characterId],
  );
  const claims = await options.pool.query<any>(
    "select id, source_key, coins_json, items_json, status from reward_claims where character_id=$1 and status='pending' order by created_at",
    [session.characterId],
  );
  const bag = await options.pool.query<any>(
    "select id, template_id, slot, location from items where owner_id=$1 and location in ('bag','equip') order by slot",
    [session.characterId],
  );
  const pending = await options.pool.query<any>(
    "select count(*)::int as count from items where owner_id=$1 and location='pending'",
    [session.characterId],
  );
  const pity = await options.pool.query<any>(
    "select item_slot, misses, attempts, guaranteed_next from pity_counters where character_id=$1 order by item_slot",
    [session.characterId],
  );
  const quests = await options.pool.query<any>(
    "select quest_id, progress, state from quest_progress where character_id=$1 order by quest_id",
    [session.characterId],
  );
  return {
    characterId: session.characterId,
    revision: Number(character.rows[0]?.revision ?? 0),
    balances: {
      coin_locked: Number(character.rows[0]?.coin_locked ?? 0),
      tp_locked: Number(character.rows[0]?.tp_locked ?? 0),
    },
    firstArenaWin: Boolean(character.rows[0]?.first_arena_win),
    claims: claims.rows.map((row) => ({
      id: row.id,
      sourceKey: row.source_key,
      coins: Number(row.coins_json?.coin_locked ?? 0),
      itemCount: Array.isArray(row.items_json) ? row.items_json.length : 0,
    })),
    bag: bag.rows.map((row) => ({
      id: row.id,
      templateId: row.template_id,
      slot: Number(row.slot),
      location: row.location,
    })),
    pendingItems: Number(pending.rows[0]?.count ?? 0),
    pity: pity.rows.map((row) => ({
      itemSlot: row.item_slot,
      misses: Number(row.misses),
      attempts: Number(row.attempts),
      guaranteedNext: Boolean(row.guaranteed_next),
    })),
    quests: quests.rows.map((row) => ({
      questId: row.quest_id,
      progress: Number(row.progress),
      state: row.state,
    })),
  };
}

async function resolveSession(pool: Pool, params: URLSearchParams): Promise<SessionQuery | undefined> {
  const characterId = params.get("character");
  const sessionId = params.get("session");
  const generation = Number(params.get("gen"));
  if (!characterId || !sessionId || !Number.isInteger(generation)) return undefined;
  const row = await pool.query<any>(
    "select revision, lease_until > now() as valid from characters where id=$1 and session_owner=$2 and lease_generation=$3",
    [characterId, sessionId, generation],
  );
  if (row.rowCount === 0 || !row.rows[0].valid) return undefined;
  return { characterId, sessionId, generation, revision: Number(row.rows[0].revision) };
}

function send(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json", ...corsHeaders() });
  response.end(JSON.stringify(body));
}

function corsHeaders(): Record<string, string> {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type",
  };
}

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  let raw = "";
  for await (const chunk of request) raw += String(chunk);
  if (!raw) return {};
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}
