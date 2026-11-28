export interface InventoryClaim {
  id: string;
  sourceKey: string;
  coins: number;
  itemCount: number;
}

export interface InventoryItem {
  id: string;
  templateId: string;
  slot: number;
  location: string;
}

export interface InventoryQuest {
  questId: string;
  progress: number;
  state: string;
}

export interface InventoryPity {
  itemSlot: string;
  misses: number;
  attempts: number;
  guaranteedNext: boolean;
}

export interface InventoryState {
  characterId: string;
  revision: number;
  balances: { coin_locked: number; tp_locked: number };
  firstArenaWin: boolean;
  claims: InventoryClaim[];
  bag: InventoryItem[];
  pendingItems: number;
  pity: InventoryPity[];
  quests: InventoryQuest[];
}

export interface InventoryIdentity {
  baseUrl: string;
  characterId: string;
  sessionId: string;
  generation: number;
}

export interface InventoryControllerOptions {
  fetchImpl?: typeof fetch;
}

export class InventoryController {
  readonly identity: InventoryIdentity;
  readonly fetchImpl: typeof fetch;
  state?: InventoryState;
  private dropSeq = 0;

  constructor(identity: InventoryIdentity, options: InventoryControllerOptions = {}) {
    this.identity = identity;
    this.fetchImpl = options.fetchImpl ?? fetch.bind(globalThis);
  }

  async refresh(): Promise<InventoryState> {
    const query = new URLSearchParams({
      character: this.identity.characterId,
      session: this.identity.sessionId,
      gen: String(this.identity.generation),
    });
    const response = await this.fetchImpl(`${this.identity.baseUrl}/api/inventory?${query}`);
    const body = await response.json() as { ok: boolean; error?: string } & InventoryState;
    if (!response.ok || !body.ok) throw new Error(body.error ?? "INVENTORY_FAILED");
    this.state = body;
    return body;
  }

  async claimAll(): Promise<{ claimed: number; placed: number; pending: number }> {
    const current = this.state ?? await this.refresh();
    let claimed = 0;
    let placed = 0;
    let pending = 0;
    for (const claim of current.claims) {
      const response = await this.post("/api/claim", {
        characterId: this.identity.characterId,
        sessionId: this.identity.sessionId,
        generation: this.identity.generation,
        sourceKey: claim.sourceKey,
        expectedRevision: this.state?.revision ?? current.revision,
      }) as { ok: boolean; error?: string; result?: { placed: number; pending: number }; revision?: number };
      if (!response.ok) throw new Error(response.error ?? "CLAIM_FAILED");
      claimed += 1;
      placed += response.result?.placed ?? 0;
      pending += response.result?.pending ?? 0;
      if (this.state && typeof response.revision === "number") this.state.revision = response.revision;
    }
    await this.refresh();
    return { claimed, placed, pending };
  }

  async drop(itemSlot = "weapon"): Promise<{ hit: boolean; guaranteed: boolean; itemId?: string }> {
    this.dropSeq += 1;
    const response = await this.post("/api/drop", {
      characterId: this.identity.characterId,
      sessionId: this.identity.sessionId,
      generation: this.identity.generation,
      itemSlot,
      requestId: `${this.identity.sessionId}:${this.dropSeq}`,
    }) as { ok: boolean; error?: string; result?: { hit: boolean; guaranteed: boolean; itemId?: string } };
    if (!response.ok) throw new Error(response.error ?? "DROP_FAILED");
    await this.refresh();
    return response.result ?? { hit: false, guaranteed: false };
  }

  async advanceQuest(questId = "hunt-wolves", delta = 1, goal = 3): Promise<InventoryQuest> {
    const response = await this.post("/api/quest", {
      characterId: this.identity.characterId,
      sessionId: this.identity.sessionId,
      generation: this.identity.generation,
      questId,
      delta,
      goal,
    }) as { ok: boolean; error?: string; progress?: InventoryQuest };
    if (!response.ok || !response.progress) throw new Error(response.error ?? "QUEST_FAILED");
    await this.refresh();
    return response.progress;
  }

  summary(): string {
    if (!this.state) return "inventory chưa tải";
    const { bag, pendingItems, claims, balances, quests, pity } = this.state;
    const lines = [
      `túi ${bag.length} · pending ${pendingItems} · ${balances.coin_locked} coin · ${balances.tp_locked} TP`,
      `claim chờ: ${claims.length}${claims.length > 0 ? ` (${claims.map((claim) => `${claim.sourceKey}: ${claim.coins} coin/${claim.itemCount} item`).join("; ")})` : ""}`,
      `quest: ${quests.length === 0 ? "—" : quests.map((quest) => `${quest.questId} ${quest.progress} ${quest.state}`).join("; ")}`,
      `pity: ${pity.length === 0 ? "—" : pity.map((entry) => `${entry.itemSlot} ${entry.misses}${entry.guaranteedNext ? " (bảo đảm)" : ""}`).join("; ")}`,
    ];
    return lines.join("\n");
  }

  private async post(path: string, body: unknown): Promise<unknown> {
    const response = await this.fetchImpl(`${this.identity.baseUrl}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return response.json();
  }
}
