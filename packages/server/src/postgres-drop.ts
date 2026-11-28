import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { Pcg32 } from "../../shared/src/rng/pcg32.ts";
import { createStreams } from "../../shared/src/rng/streams.ts";
import { DROP } from "../../shared/src/content/index.ts";
import type { DropRng } from "../../shared/src/rules/drop.ts";

export interface PgDropInput {
  characterId: string;
  itemSlot: string;
  requestId: string;
}

export interface PgDropResult {
  hit: boolean;
  guaranteed: boolean;
  itemSlot: string;
  attempt: number;
  misses: number;
  guaranteedNext: boolean;
  itemId?: string;
  claimId?: string;
}

export interface PgDropResponse {
  ok: boolean;
  result?: PgDropResult;
  error?: string;
  replayed?: boolean;
}

export interface PgQuestProgress {
  questId: string;
  progress: number;
  goal: number;
  state: "active" | "completed";
}

export class PostgresDropPipeline {
  readonly pool: Pool;
  readonly rng: DropRng;

  constructor(pool: Pool, rng: DropRng = createStreams("pg-drop-seed").loot) {
    this.pool = pool;
    this.rng = rng;
  }

  async attempt(input: PgDropInput): Promise<PgDropResponse> {
    if (!/^[a-z_]+$/.test(input.itemSlot)) return { ok: false, error: "INVALID_ITEM_SLOT" };
    const client = await this.pool.connect();
    try {
      await client.query("begin");
      const character = await client.query<any>("select id from characters where id=$1 for update", [input.characterId]);
      if (character.rowCount === 0) {
        await client.query("rollback");
        return { ok: false, error: "CHARACTER_NOT_FOUND" };
      }
      const contentHash = `drop:${input.itemSlot}`;
      const operation = await client.query<any>(
        "select * from operations where character_id=$1 and request_id=$2",
        [input.characterId, input.requestId],
      );
      if (operation.rowCount > 0) {
        if (operation.rows[0].content_hash !== contentHash) {
          await client.query("rollback");
          return { ok: false, error: "REQUEST_CONFLICT" };
        }
        await client.query("commit");
        return { ok: true, result: operation.rows[0].result_json as PgDropResult, replayed: true };
      }

      await client.query(
        "insert into pity_counters(character_id, item_slot, misses, guaranteed_next, attempts) values($1,$2,0,false,0) on conflict (character_id, item_slot) do nothing",
        [input.characterId, input.itemSlot],
      );
      const pityRow = await client.query<any>(
        "select * from pity_counters where character_id=$1 and item_slot=$2 for update",
        [input.characterId, input.itemSlot],
      );
      const pity = pityRow.rows[0];
      if (Number(pity.attempts) >= DROP.maxAttemptsPerItem) {
        await client.query("rollback");
        return { ok: false, error: "ITEM_ATTEMPTS_EXHAUSTED" };
      }
      const attempt = Number(pity.attempts) + 1;
      const guaranteed = Boolean(pity.guaranteed_next);
      const hit = guaranteed || this.rng.nextFloat() < DROP.pDropPerAttempt;
      const misses = hit ? 0 : Math.min(DROP.guaranteeAfterMisses, Number(pity.misses) + 1);
      const guaranteedNext = !hit && misses >= DROP.guaranteeAfterMisses;
      const attemptsAfter = hit ? 0 : attempt;

      let itemId: string | undefined;
      let claimId: string | undefined;
      if (hit) {
        const item = await client.query<{ id: string }>(
          "insert into items(owner_id, location, slot, template_id) values($1,'pending',0,$2) returning id",
          [input.characterId, `tier1_${input.itemSlot}`],
        );
        itemId = item.rows[0].id;
        const result: PgDropResult = {
          hit: true,
          guaranteed,
          itemSlot: input.itemSlot,
          attempt,
          misses: 0,
          guaranteedNext: false,
          itemId,
        };
        const claim = await client.query<{ id: string }>(
          `insert into reward_claims(character_id, source_key, roll_json, coins_json, items_json, status, revision)
           values($1,$2,$3::jsonb,'{\"coin_locked\":0}'::jsonb,$4::jsonb,'pending',0)
           returning id`,
          [input.characterId, input.requestId, JSON.stringify(result), JSON.stringify([itemId])],
        );
        claimId = claim.rows[0].id;
        result.claimId = claimId;
        await client.query(
          "update pity_counters set misses=$1, guaranteed_next=$2, attempts=$3 where character_id=$4 and item_slot=$5",
          [misses, guaranteedNext, attemptsAfter, input.characterId, input.itemSlot],
        );
        await client.query(
          `insert into operations(id, character_id, request_id, content_hash, result_json, revision)
           values($1,$2,$3,$4,$5::jsonb,0)`,
          [randomUUID(), input.characterId, input.requestId, contentHash, JSON.stringify(result)],
        );
        await client.query("commit");
        return { ok: true, result };
      }

      const result: PgDropResult = {
        hit: false,
        guaranteed: false,
        itemSlot: input.itemSlot,
        attempt,
        misses,
        guaranteedNext,
      };
      await client.query(
        "update pity_counters set misses=$1, guaranteed_next=$2, attempts=$3 where character_id=$4 and item_slot=$5",
        [misses, guaranteedNext, attemptsAfter, input.characterId, input.itemSlot],
      );
      await client.query(
        `insert into operations(id, character_id, request_id, content_hash, result_json, revision)
         values($1,$2,$3,$4,$5::jsonb,0)`,
        [randomUUID(), input.characterId, input.requestId, contentHash, JSON.stringify(result)],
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

  async pity(characterId: string, itemSlot: string): Promise<{ misses: number; attempts: number; guaranteedNext: boolean } | undefined> {
    const row = await this.pool.query<any>(
      "select misses, attempts, guaranteed_next from pity_counters where character_id=$1 and item_slot=$2",
      [characterId, itemSlot],
    );
    if (row.rowCount === 0) return undefined;
    return {
      misses: Number(row.rows[0].misses),
      attempts: Number(row.rows[0].attempts),
      guaranteedNext: Boolean(row.rows[0].guaranteed_next),
    };
  }

  async advanceQuest(input: { characterId: string; questId: string; delta: number; goal: number }): Promise<PgQuestProgress> {
    if (!/^[a-z0-9_-]+$/.test(input.questId)) throw new Error("INVALID_QUEST_ID");
    if (!Number.isInteger(input.delta) || input.delta <= 0) throw new Error("INVALID_QUEST_DELTA");
    if (!Number.isInteger(input.goal) || input.goal <= 0) throw new Error("INVALID_QUEST_GOAL");
    const row = await this.pool.query<any>(
      `insert into quest_progress(character_id, quest_id, progress, state)
       values($1::uuid,$2::text,$3::int, case when $3::int >= $4::int then 'completed' else 'active' end)
       on conflict (character_id, quest_id) do update
         set progress = least(quest_progress.progress + excluded.progress, $4::int),
             state = case when least(quest_progress.progress + excluded.progress, $4::int) >= $4::int then 'completed' else 'active' end
       returning quest_id, progress, state`,
      [input.characterId, input.questId, input.delta, input.goal],
    );
    return {
      questId: row.rows[0].quest_id,
      progress: Number(row.rows[0].progress),
      goal: input.goal,
      state: row.rows[0].state,
    };
  }
}

export function seededDropRng(seed: string): Pcg32 {
  return createStreams(seed).loot;
}
