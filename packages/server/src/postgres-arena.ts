import { createHash, randomUUID } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { DROP, FIRST_WIN } from "../../shared/src/content/index.ts";
import type { DropRng } from "../../shared/src/rules/drop.ts";
import { createStreams } from "../../shared/src/rng/streams.ts";

export type PgArenaMode = "control" | "reward";
export type PgArenaOutcome = "WON" | "LOST" | "ABANDONED";

export interface PgArenaStartInput {
  characterId: string;
  mode: PgArenaMode;
}

export interface PgArenaRun {
  id: string;
  characterId: string;
  mode: PgArenaMode;
  state: "RUNNING" | PgArenaOutcome;
  startedAt: string;
  endedAt?: string;
}

export interface PgArenaFinishInput {
  characterId: string;
  runId: string;
  outcome: PgArenaOutcome;
  requestId: string;
}

export interface PgArenaFinishResult {
  state: PgArenaOutcome;
  claimId?: string;
  coinsLocked: number;
  itemIds: string[];
}

export interface PgArenaFinishResponse {
  ok: boolean;
  result?: PgArenaFinishResult;
  error?: string;
  replayed?: boolean;
}

export class PostgresArena {
  readonly pool: Pool;
  readonly rng: DropRng;

  constructor(pool: Pool, rng: DropRng = createStreams("pg-arena-loot").loot) {
    this.pool = pool;
    this.rng = rng;
  }

  async start(input: PgArenaStartInput): Promise<{ ok: boolean; run?: PgArenaRun; error?: string }> {
    if (input.mode !== "control" && input.mode !== "reward") return { ok: false, error: "INVALID_MODE" };
    const client = await this.pool.connect();
    try {
      const run = await client.query<any>(
        "insert into arena_runs(character_id, mode, state) values($1,$2,'RUNNING') returning *",
        [input.characterId, input.mode],
      );
      return {
        ok: true,
        run: {
          id: run.rows[0].id,
          characterId: run.rows[0].character_id,
          mode: run.rows[0].mode,
          state: run.rows[0].state,
          startedAt: new Date(run.rows[0].started_at).toISOString(),
        },
      };
    } catch (error: any) {
      if (error?.code === "23505") return { ok: false, error: "RUN_ALREADY_RUNNING" };
      if (error?.code === "23503") return { ok: false, error: "CHARACTER_NOT_FOUND" };
      throw error;
    } finally {
      client.release();
    }
  }

  async finish(input: PgArenaFinishInput): Promise<PgArenaFinishResponse> {
    if (!["WON", "LOST", "ABANDONED"].includes(input.outcome)) return { ok: false, error: "INVALID_OUTCOME" };
    const client = await this.pool.connect();
    try {
      await client.query("begin");
      const runRow = await client.query<any>("select * from arena_runs where id=$1 for update", [input.runId]);
      if (runRow.rowCount === 0) return this.fail(client, "RUN_NOT_FOUND");
      const run = runRow.rows[0];
      if (run.character_id !== input.characterId) return this.fail(client, "RUN_NOT_OWNED");

      const contentHash = `arena-finish:${input.runId}:${input.outcome}`;
      const operation = await client.query<any>(
        "select * from operations where character_id=$1 and request_id=$2",
        [input.characterId, input.requestId],
      );
      if (operation.rowCount > 0) {
        if (operation.rows[0].content_hash !== contentHash) return this.fail(client, "REQUEST_CONFLICT");
        await client.query("commit");
        return { ok: true, result: operation.rows[0].result_json as PgArenaFinishResult, replayed: true };
      }
      if (run.state !== "RUNNING") {
        if (run.state === input.outcome) {
          const claim = await client.query<any>(
            "select id, coins_json, items_json from reward_claims where character_id=$1 and source_key=$2",
            [input.characterId, input.runId],
          );
          await client.query("commit");
          return {
            ok: true,
            replayed: true,
            result: {
              state: input.outcome,
              claimId: claim.rows[0]?.id,
              coinsLocked: Number(claim.rows[0]?.coins_json?.coin_locked ?? 0),
              itemIds: Array.isArray(claim.rows[0]?.items_json) ? claim.rows[0].items_json : [],
            },
          };
        }
        return this.fail(client, "RUN_NOT_RUNNING");
      }

      const character = await client.query<any>("select * from characters where id=$1 for update", [input.characterId]);
      const characterRow = character.rows[0];
      let claimId: string | undefined;
      let coinsLocked = 0;
      let itemIds: string[] = [];
      if (input.outcome === "WON" && run.mode === "reward") {
        const reward = await this.createReward(client, input.characterId, input.runId, characterRow);
        claimId = reward.claimId;
        coinsLocked = reward.coinsLocked;
        itemIds = reward.itemIds;
        if (!characterRow.first_arena_win) {
          await client.query("update characters set first_arena_win=true, updated_at=now() where id=$1", [input.characterId]);
        }
      }

      await client.query("update arena_runs set state=$1, ended_at=now() where id=$2", [input.outcome, input.runId]);
      const result: PgArenaFinishResult = { state: input.outcome, claimId, coinsLocked, itemIds };
      await client.query(
        `insert into operations(id, character_id, request_id, content_hash, result_json, revision)
         values($1,$2,$3,$4,$5::jsonb,$6)`,
        [randomUUID(), input.characterId, input.requestId, contentHash, JSON.stringify(result), Number(characterRow.revision)],
      );
      await client.query("commit");
      return { ok: true, result };
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }

  async abandonRunning(characterId?: string): Promise<number> {
    const result = characterId
      ? await this.pool.query(
        "update arena_runs set state='ABANDONED', ended_at=now() where state='RUNNING' and character_id=$1",
        [characterId],
      )
      : await this.pool.query("update arena_runs set state='ABANDONED', ended_at=now() where state='RUNNING'");
    return result.rowCount ?? 0;
  }

  async findRun(runId: string): Promise<PgArenaRun | undefined> {
    const row = await this.pool.query<any>("select * from arena_runs where id=$1", [runId]);
    if (row.rowCount === 0) return undefined;
    return {
      id: row.rows[0].id,
      characterId: row.rows[0].character_id,
      mode: row.rows[0].mode,
      state: row.rows[0].state,
      startedAt: new Date(row.rows[0].started_at).toISOString(),
      endedAt: row.rows[0].ended_at ? new Date(row.rows[0].ended_at).toISOString() : undefined,
    };
  }

  private async createReward(
    client: PoolClient,
    characterId: string,
    runId: string,
    character: any,
  ): Promise<{ claimId: string; coinsLocked: number; itemIds: string[] }> {
    const slot = pickRewardSlot(runId);
    let coinsLocked = 0;
    let itemIds: string[] = [];
    if (!character.first_arena_win) {
      coinsLocked = FIRST_WIN.coin;
      itemIds = [await this.createPendingItem(client, characterId, slot)];
    } else {
      const drop = await this.rollDropInTransaction(client, characterId, slot);
      if (drop) itemIds = [drop];
    }
    const claim = await client.query<{ id: string }>(
      `insert into reward_claims(character_id, source_key, roll_json, coins_json, items_json, status, revision)
       values($1,$2,$3::jsonb,$4::jsonb,$5::jsonb,'pending',0)
       on conflict (character_id, source_key) do update set status=reward_claims.status
       returning id`,
      [
        characterId,
        runId,
        JSON.stringify({ slot, firstWin: !character.first_arena_win }),
        JSON.stringify({ coin_locked: coinsLocked }),
        JSON.stringify(itemIds),
      ],
    );
    return { claimId: claim.rows[0].id, coinsLocked, itemIds };
  }

  private async createPendingItem(client: PoolClient, characterId: string, slot: string): Promise<string> {
    const item = await client.query<{ id: string }>(
      "insert into items(owner_id, location, slot, template_id) values($1,'pending',0,$2) returning id",
      [characterId, `tier1_${slot}`],
    );
    return item.rows[0].id;
  }

  private async rollDropInTransaction(client: PoolClient, characterId: string, slot: string): Promise<string | undefined> {
    await client.query(
      "insert into pity_counters(character_id, item_slot, misses, guaranteed_next, attempts) values($1,$2,0,false,0) on conflict do nothing",
      [characterId, slot],
    );
    const pity = await client.query<any>(
      "select * from pity_counters where character_id=$1 and item_slot=$2 for update",
      [characterId, slot],
    );
    const state = pity.rows[0];
    const guaranteed = Boolean(state.guaranteed_next);
    const hit = guaranteed || this.rng.nextFloat() < DROP.pDropPerAttempt;
    const misses = hit ? 0 : Math.min(DROP.guaranteeAfterMisses, Number(state.misses) + 1);
    await client.query(
      "update pity_counters set misses=$1, guaranteed_next=$2, attempts=0 where character_id=$3 and item_slot=$4",
      [misses, !hit && misses >= DROP.guaranteeAfterMisses, characterId, slot],
    );
    if (!hit) return undefined;
    return this.createPendingItem(client, characterId, slot);
  }

  private async fail<T extends { ok: boolean; error?: string }>(client: PoolClient, error: string): Promise<T> {
    await client.query("rollback");
    return { ok: false, error } as T;
  }
}

function pickRewardSlot(runId: string): string {
  const slots = Object.keys(DROP.slotWeights);
  const hash = createHash("sha256").update(runId).digest();
  return slots[hash[0] % slots.length];
}
