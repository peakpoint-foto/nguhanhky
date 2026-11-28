import test from "node:test";
import assert from "node:assert/strict";
import { InventoryController, type InventoryState } from "../packages/client/src/inventory.ts";

const BASE = "http://api.test";

function state(overrides: Partial<InventoryState> = {}): InventoryState {
  return {
    characterId: "c1",
    revision: 2,
    balances: { coin_locked: 50, tp_locked: 1 },
    firstArenaWin: true,
    claims: [{ id: "claim-1", sourceKey: "run-1", coins: 50, itemCount: 1 }],
    bag: [],
    pendingItems: 1,
    pity: [{ itemSlot: "weapon", misses: 2, attempts: 2, guaranteedNext: true }],
    quests: [{ questId: "hunt-wolves", progress: 2, state: "active" }],
    ...overrides,
  };
}

class FakeApi {
  calls: Array<{ url: string; init?: RequestInit }> = [];
  revision = 2;
  queue = 0;

  async fetch(url: string, init?: RequestInit): Promise<Response> {
    this.calls.push({ url, init });
    const path = new URL(url).pathname;
    if (path === "/api/inventory") return json({ ok: true, ...state({ revision: this.revision }) });
    if (path === "/api/claim") {
      this.revision += 1;
      return json({ ok: true, result: { claimId: "claim-1", coins: 50, placed: 1, pending: 0 }, revision: this.revision });
    }
    if (path === "/api/drop") {
      this.queue += 1;
      return json({ ok: true, result: { hit: true, guaranteed: true, itemId: `item-${this.queue}` } });
    }
    if (path === "/api/quest") {
      return json({ ok: true, progress: { questId: "hunt-wolves", progress: 3, state: "completed", goal: 3 } });
    }
    return json({ ok: false, error: "NOT_FOUND" }, 404);
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function controller(api: FakeApi) {
  return new InventoryController(
    { baseUrl: BASE, characterId: "c1", sessionId: "s1", generation: 3 },
    { fetchImpl: api.fetch.bind(api) },
  );
}

test("refresh loads claims, bag, pity and quests", async () => {
  const api = new FakeApi();
  const ctl = controller(api);
  const loaded = await ctl.refresh();
  assert.equal(loaded.revision, 2);
  assert.equal(loaded.claims[0].sourceKey, "run-1");
  assert.equal(loaded.pity[0].guaranteedNext, true);
  const url = new URL(api.calls[0].url);
  assert.equal(url.pathname, "/api/inventory");
  assert.equal(url.searchParams.get("character"), "c1");
  assert.equal(url.searchParams.get("session"), "s1");
  assert.equal(url.searchParams.get("gen"), "3");
});

test("claimAll sends revision and source key, then refreshes", async () => {
  const api = new FakeApi();
  const ctl = controller(api);
  const result = await ctl.claimAll();
  assert.deepEqual(result, { claimed: 1, placed: 1, pending: 0 });
  const claimCall = api.calls.find((call) => new URL(call.url).pathname === "/api/claim");
  assert.ok(claimCall);
  const body = JSON.parse(String(claimCall.init?.body));
  assert.equal(body.sourceKey, "run-1");
  assert.equal(body.expectedRevision, 2);
  assert.equal(api.calls.at(-1) && new URL(api.calls.at(-1)!.url).pathname, "/api/inventory");
});

test("drop uses an incrementing request id and reports the roll", async () => {
  const api = new FakeApi();
  const ctl = controller(api);
  const first = await ctl.drop("weapon");
  assert.equal(first.hit, true);
  assert.equal(first.guaranteed, true);
  await ctl.drop("armor");
  const drops = api.calls.filter((call) => new URL(call.url).pathname === "/api/drop");
  const bodies = drops.map((call) => JSON.parse(String(call.init?.body)));
  assert.equal(bodies[0].itemSlot, "weapon");
  assert.equal(bodies[0].requestId, "s1:1");
  assert.equal(bodies[1].requestId, "s1:2");
  assert.equal(bodies[1].itemSlot, "armor");
});

test("advanceQuest posts the delta and refreshes", async () => {
  const api = new FakeApi();
  const ctl = controller(api);
  const quest = await ctl.advanceQuest("hunt-wolves", 1, 3);
  assert.equal(quest.progress, 3);
  assert.equal(quest.state, "completed");
  const body = JSON.parse(String(api.calls.find((call) => new URL(call.url).pathname === "/api/quest")?.init?.body));
  assert.deepEqual(body, {
    characterId: "c1",
    sessionId: "s1",
    generation: 3,
    questId: "hunt-wolves",
    delta: 1,
    goal: 3,
  });
});

test("summary is readable and errors surface", async () => {
  const api = new FakeApi();
  const ctl = controller(api);
  assert.equal(ctl.summary(), "inventory chưa tải");
  await ctl.refresh();
  const text = ctl.summary();
  assert.match(text, /pending 1/);
  assert.match(text, /50 coin/);
  assert.match(text, /hunt-wolves 2 active/);
  assert.match(text, /weapon 2 \(bảo đảm\)/);

  const broken = new InventoryController(
    { baseUrl: BASE, characterId: "c1", sessionId: "s1", generation: 3 },
    { fetchImpl: async () => json({ ok: false, error: "SESSION_INVALID" }, 401) },
  );
  await assert.rejects(() => broken.refresh(), /SESSION_INVALID/);
});
