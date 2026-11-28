import { randomUUID } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { CONFIG_VERSION_FULL } from "../../shared/src/content/index.ts";
import type { ClaimResult, Currency } from "./ledger.ts";
import { isReservedConflict, nextRerollPrice, poolForTemplate, previewAffixes, repairCostAt, rollAffix } from "../../shared/src/rules/reroll.ts";
import { spendLocked } from "../../shared/src/rules/lock.ts";

export interface PgClaimInput {
  characterId: string;
  sessionId: string;
  generation: number;
  requestId: string;
  expectedRevision: number;
  configVersion: string;
  sourceKey: string;
}

export interface PgClaimResponse {
  ok: boolean;
  result?: ClaimResult;
  error?: string;
  replayed?: boolean;
  reloadRequired?: boolean;
  revision?: number;
}

export interface RerollPreviewInput {
  characterId: string;
  sessionId: string;
  generation: number;
  itemId: string;
  affixIndex: number;
  expectedRevision: number;
  configVersion: string;
}

export interface RerollPreview {
  itemId: string;
  affixIndex: number;
  currentType: string | null;
  validTypes: string[];
  ranges: Record<string, { min: number; max: number }>;
  price: { tp: number; coin: number };
  currencyOptions: { locked: boolean; open: boolean };
  revision: number;
}

export interface RerollPreviewResponse {
  ok: boolean;
  preview?: RerollPreview;
  error?: string;
  reloadRequired?: boolean;
  revision?: number;
}

export interface RerollApplyInput extends RerollPreviewInput {
  requestId: string;
  feeSource: "locked" | "open";
}

export interface RerollApplyResponse {
  ok: boolean;
  result?: { itemId: string; affixIndex: number; type: string; value: number; price: { tp: number; coin: number }; revision: number };
  error?: string;
  replayed?: boolean;
  reloadRequired?: boolean;
  revision?: number;
}

export interface RepairPreviewResponse {
  ok: boolean;
  preview?: { itemId: string; durability: number; maxDurability: number; points: number; cost: number; free: boolean; revision: number };
  error?: string;
  reloadRequired?: boolean;
  revision?: number;
}

export interface RepairApplyInput {
  characterId: string;
  sessionId: string;
  generation: number;
  itemId: string;
  requestId: string;
  expectedRevision: number;
  configVersion: string;
  feeSource: "locked" | "open";
}

export interface RepairApplyResponse {
  ok: boolean;
  result?: { itemId: string; durability: number; cost: number; revision: number };
  error?: string;
  replayed?: boolean;
  reloadRequired?: boolean;
  revision?: number;
}

export interface PgCharacterInput {
  name: string;
  bagItems?: number;
}

export interface PgCharacter {
  id: string;
  accountId: string;
}

export interface PgClaimGrant {
  claimId: string;
  itemId: string;
}

export class PostgresOwnership {
  readonly pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async createCharacter(input: PgCharacterInput): Promise<PgCharacter> {
    const accountId = randomUUID();
    const characterId = randomUUID();
    const client = await this.pool.connect();
    try {
      await client.query("begin");
      await client.query("insert into accounts(id) values($1)", [accountId]);
      await client.query(
        "insert into characters(id, account_id, name_normalized) values($1,$2,$3)",
        [characterId, accountId, input.name],
      );
      for (let slot = 0; slot < (input.bagItems ?? 0); slot += 1) {
        await client.query(
          "insert into items(owner_id, location, slot, template_id) values($1,'bag',$2,'tier1_weapon')",
          [characterId, slot],
        );
      }
      await client.query("commit");
      return { id: characterId, accountId };
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }

  async login(characterId: string, sessionId: string): Promise<{ generation: number; owner: string }> {
    const result = await this.pool.query<{ lease_generation: string }>(
      `update characters
         set lease_generation = lease_generation + case when session_owner is distinct from $1 then 1 else 0 end,
             session_owner = $1,
             lease_until = now() + interval '600 seconds',
             updated_at = now()
       where id = $2
       returning lease_generation`,
      [sessionId, characterId],
    );
    if (result.rowCount === 0) throw new Error("CHARACTER_NOT_FOUND");
    return { generation: Number(result.rows[0].lease_generation), owner: sessionId };
  }

  async grantRewardClaim(characterId: string, runId: string, coins = 50): Promise<PgClaimGrant> {
    const client = await this.pool.connect();
    try {
      await client.query("begin");
      const item = await client.query<{ id: string }>(
        "insert into items(owner_id, location, slot, template_id) values($1,'pending',0,'tier1_weapon') returning id",
        [characterId],
      );
      const itemId = item.rows[0].id;
      const claim = await client.query<{ id: string }>(
        `insert into reward_claims(character_id, source_key, roll_json, coins_json, items_json, status, revision)
         values($1,$2,'{}'::jsonb,$3::jsonb,$4::jsonb,'pending',0)
         returning id`,
        [characterId, runId, JSON.stringify({ coin_locked: coins }), JSON.stringify([itemId])],
      );
      await client.query("commit");
      return { claimId: claim.rows[0].id, itemId };
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }

  async claim(input: PgClaimInput): Promise<PgClaimResponse> {
    const client = await this.pool.connect();
    try {
      await client.query("begin");
      const character = await client.query<any>(
        "select * from characters where id = $1 for update",
        [input.characterId],
      );
      if (character.rowCount === 0) return this.fail(client, "CHARACTER_NOT_FOUND");
      const row = character.rows[0];
      if (row.session_owner !== input.sessionId || Number(row.lease_generation) !== input.generation) {
        return this.fail(client, "SESSION_INVALID", true);
      }
      const lease = await client.query<{ valid: boolean }>(
        "select lease_until > now() as valid from characters where id = $1",
        [input.characterId],
      );
      if (!lease.rows[0].valid) return this.fail(client, "SESSION_INVALID", true);
      if (input.configVersion !== CONFIG_VERSION_FULL) return this.fail(client, "CONFIG_MISMATCH", true);

      const contentHash = `claim:${input.sourceKey}`;
      const operation = await client.query<any>(
        "select * from operations where character_id = $1 and request_id = $2",
        [input.characterId, input.requestId],
      );
      if (operation.rowCount > 0) {
        if (operation.rows[0].content_hash !== contentHash) return this.fail(client, "REQUEST_CONFLICT");
        await client.query("commit");
        return { ok: true, result: operation.rows[0].result_json, replayed: true };
      }
      if (Number(row.revision) !== input.expectedRevision) {
        return this.fail(client, "REVISION_MISMATCH", true);
      }

      const claim = await client.query<any>(
        "select * from reward_claims where character_id = $1 and source_key = $2 for update",
        [input.characterId, input.sourceKey],
      );
      if (claim.rowCount === 0) return this.fail(client, "CLAIM_NOT_FOUND");
      const claimRow = claim.rows[0];
      if (claimRow.status === "claimed") {
        await client.query("commit");
        return { ok: false, error: "CLAIM_ALREADY_DONE", reloadRequired: true, revision: Number(row.revision) };
      }

      const coins = Number(claimRow.coins_json?.coin_locked ?? 0);
      const itemIds: string[] = Array.isArray(claimRow.items_json) ? claimRow.items_json : [];
      let placed = 0;
      let pending = 0;
      for (const itemId of itemIds) {
        const item = await client.query<any>("select * from items where id = $1 for update", [itemId]);
        if (item.rowCount === 0) continue;
        if (item.rows[0].location !== "pending") continue;
        const slot = await client.query<{ slot: number }>(
          `select g.slot
             from generate_series(0,23) as g(slot)
            where not exists (
              select 1 from items i
               where i.owner_id = $1 and i.location in ('bag','equip') and i.slot = g.slot
            )
            order by g.slot
            limit 1`,
          [input.characterId],
        );
        if (slot.rowCount === 0) {
          pending += 1;
        } else {
          await client.query("update items set location='bag', slot=$1 where id=$2", [slot.rows[0].slot, itemId]);
          placed += 1;
        }
      }

      const revision = Number(row.revision) + 1;
      const result: ClaimResult = { claimId: claimRow.id, coins, placed, pending };
      const operationId = randomUUID();
      await client.query(
        `insert into operations(id, character_id, request_id, content_hash, result_json, revision)
         values($1,$2,$3,$4,$5::jsonb,$6)`,
        [operationId, input.characterId, input.requestId, contentHash, JSON.stringify(result), revision],
      );
      if (coins !== 0) {
        await client.query(
          `insert into ledger_entries(character_id, kind, asset, delta, source, sink, ref_operation_id, revision)
           values($1,'reward_claim','coin_locked',$2,'reward_claim','claim',$3,$4)`,
          [input.characterId, coins, operationId, revision],
        );
      }
      await client.query(
        "update characters set coin_locked = coin_locked + $1, revision = $2, updated_at = now() where id = $3",
        [coins, revision, input.characterId],
      );
      await client.query(
        "update reward_claims set status='claimed', claimed_at=now(), revision=$1 where id=$2",
        [revision, claimRow.id],
      );
      await client.query("commit");
      return { ok: true, result, revision };
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }

  async reconcile(characterId: string): Promise<{
    balances: Record<Currency, number>;
    ledger: Record<Currency, number>;
    balanced: boolean;
    bag: number;
    pending: number;
    claimed: number;
  }> {
    const character = await this.pool.query<any>("select * from characters where id = $1", [characterId]);
    if (character.rowCount === 0) throw new Error("CHARACTER_NOT_FOUND");
    const row = character.rows[0];
    const balances = {
      coin_locked: Number(row.coin_locked),
      coin_open: Number(row.coin_open),
      tp_locked: Number(row.tp_locked),
      tp_open: Number(row.tp_open),
    };
    const ledgerRows = await this.pool.query<{ asset: string; total: string }>(
      "select asset, sum(delta)::text as total from ledger_entries where character_id = $1 group by asset",
      [characterId],
    );
    const ledger: Record<Currency, number> = { coin_locked: 0, coin_open: 0, tp_locked: 0, tp_open: 0 };
    for (const ledgerRow of ledgerRows.rows) {
      if (ledgerRow.asset in ledger) ledger[ledgerRow.asset as Currency] = Number(ledgerRow.total);
    }
    const items = await this.pool.query<{ location: string; count: string }>(
      "select location, count(*)::text as count from items where owner_id = $1 group by location",
      [characterId],
    );
    const byLocation = new Map(items.rows.map((item) => [item.location, Number(item.count)]));
    const claimed = await this.pool.query<{ count: string }>(
      "select count(*)::text as count from reward_claims where character_id = $1 and status = 'claimed'",
      [characterId],
    );
    return {
      balances,
      ledger,
      balanced: (Object.keys(balances) as Currency[]).every((currency) => balances[currency] === ledger[currency]),
      bag: (byLocation.get("bag") ?? 0) + (byLocation.get("equip") ?? 0),
      pending: byLocation.get("pending") ?? 0,
      claimed: Number(claimed.rows[0].count),
    };
  }

  async findClaim(characterId: string, sourceKey: string): Promise<any | undefined> {
    const result = await this.pool.query("select * from reward_claims where character_id=$1 and source_key=$2", [characterId, sourceKey]);
    return result.rows[0];
  }

  async previewReroll(input: RerollPreviewInput): Promise<RerollPreviewResponse> {
    const client = await this.pool.connect();
    try {
      const character = await client.query<any>("select * from characters where id = $1", [input.characterId]);
      if (character.rowCount === 0) return { ok: false, error: "CHARACTER_NOT_FOUND" };
      const row = character.rows[0];
      if (row.session_owner !== input.sessionId || Number(row.lease_generation) !== input.generation) {
        return { ok: false, error: "SESSION_INVALID", reloadRequired: true };
      }
      if (input.configVersion !== CONFIG_VERSION_FULL) return { ok: false, error: "CONFIG_MISMATCH", reloadRequired: true };
      if (Number(row.revision) !== input.expectedRevision) {
        return { ok: false, error: "REVISION_MISMATCH", reloadRequired: true, revision: Number(row.revision) };
      }
      const item = await client.query<any>("select * from items where id = $1 and owner_id = $2", [input.itemId, input.characterId]);
      if (item.rowCount === 0) return { ok: false, error: "ITEM_NOT_FOUND" };
      const affixes = await client.query<any>("select * from item_affixes where item_id = $1 order by affix_index", [input.itemId]);
      const current = affixes.rows.find((affix) => Number(affix.affix_index) === input.affixIndex);
      if (!current) return { ok: false, error: "ITEM_AFFIX_NOT_FOUND" };
      const reserved = affixes.rows.filter((affix) => affix.reserved).map((affix) => Number(affix.affix_index));
      if (isReservedConflict(reserved, input.affixIndex)) return { ok: false, error: "SLOT_RESERVED" };
      const pool = poolForTemplate(item.rows[0].template_id);
      const preview = previewAffixes(pool, current.type);
      const price = nextRerollPrice(Number(row.reroll_count));
      return {
        ok: true,
        preview: {
          itemId: input.itemId,
          affixIndex: input.affixIndex,
          currentType: current.type,
          validTypes: preview.types,
          ranges: preview.ranges,
          price,
          currencyOptions: {
            locked: Number(row.tp_locked) >= price.tp && Number(row.coin_locked) >= price.coin,
            open: Number(row.tp_open) >= price.tp && Number(row.coin_open) >= price.coin,
          },
          revision: Number(row.revision),
        },
      };
    } finally {
      client.release();
    }
  }

  async applyReroll(input: RerollApplyInput): Promise<RerollApplyResponse> {
    const client = await this.pool.connect();
    try {
      await client.query("begin");
      const character = await client.query<any>("select * from characters where id = $1 for update", [input.characterId]);
      if (character.rowCount === 0) return this.rpcFail(client, "CHARACTER_NOT_FOUND");
      const row = character.rows[0];
      const sessionError = await this.checkSession(client, row, input.sessionId, input.generation);
      if (sessionError) return this.rpcFail(client, sessionError, true);
      if (input.configVersion !== CONFIG_VERSION_FULL) return this.rpcFail(client, "CONFIG_MISMATCH", true);
      const contentHash = `reroll:${input.itemId}:${input.affixIndex}:${input.feeSource}`;
      const operation = await client.query<any>(
        "select * from operations where character_id = $1 and request_id = $2",
        [input.characterId, input.requestId],
      );
      if (operation.rowCount > 0) {
        if (operation.rows[0].content_hash !== contentHash) return this.rpcFail(client, "REQUEST_CONFLICT");
        await client.query("commit");
        return { ok: true, result: operation.rows[0].result_json, replayed: true };
      }
      if (Number(row.revision) !== input.expectedRevision) return this.rpcFail(client, "REVISION_MISMATCH", true);

      const item = await client.query<any>("select * from items where id = $1 and owner_id = $2 for update", [input.itemId, input.characterId]);
      if (item.rowCount === 0) return this.rpcFail(client, "ITEM_NOT_FOUND");
      const affixes = await client.query<any>("select * from item_affixes where item_id = $1 order by affix_index for update", [input.itemId]);
      const current = affixes.rows.find((affix) => Number(affix.affix_index) === input.affixIndex);
      if (!current) return this.rpcFail(client, "ITEM_AFFIX_NOT_FOUND");
      const reserved = affixes.rows.filter((affix) => affix.reserved).map((affix) => Number(affix.affix_index));
      if (isReservedConflict(reserved, input.affixIndex)) return this.rpcFail(client, "SLOT_RESERVED");
      const pool = poolForTemplate(item.rows[0].template_id);
      const eligible = previewAffixes(pool, current.type);
      if (eligible.types.length === 0) return this.rpcFail(client, "POOL_EXHAUSTED");
      const price = nextRerollPrice(Number(row.reroll_count));
      const tpColumn = input.feeSource === "locked" ? "tp_locked" : "tp_open";
      const coinColumn = input.feeSource === "locked" ? "coin_locked" : "coin_open";
      if (Number(row[tpColumn]) < price.tp || Number(row[coinColumn]) < price.coin) {
        return this.rpcFail(client, "NOT_ENOUGH_FUNDS");
      }
      const affixPool = pool.filter((affix) => affix.type !== current.type);
      const rolled = rollAffix(affixPool, `${input.characterId}:${input.itemId}:${input.affixIndex}:${row.revision}`);
      const revision = Number(row.revision) + 1;
      const result = {
        itemId: input.itemId,
        affixIndex: input.affixIndex,
        type: rolled.type,
        value: rolled.value,
        price,
        revision,
      };
      await client.query("update item_affixes set type=$1, value=$2 where item_id=$3 and affix_index=$4", [rolled.type, rolled.value, input.itemId, input.affixIndex]);
      await client.query(
        `update characters
            set ${tpColumn} = ${tpColumn} - $1,
                ${coinColumn} = ${coinColumn} - $2,
                reroll_count = reroll_count + 1,
                revision = $3,
                updated_at = now()
          where id = $4`,
        [price.tp, price.coin, revision, input.characterId],
      );
      const operationId = randomUUID();
      await client.query(
        `insert into operations(id, character_id, request_id, content_hash, result_json, revision)
         values($1,$2,$3,$4,$5::jsonb,$6)`,
        [operationId, input.characterId, input.requestId, contentHash, JSON.stringify(result), revision],
      );
      await client.query(
        `insert into ledger_entries(character_id, kind, asset, delta, source, sink, ref_operation_id, revision)
         values($1,'reroll',$2,$3,'reroll','fee',$4,$5)`,
        [input.characterId, tpColumn, -price.tp, operationId, revision],
      );
      await client.query(
        `insert into ledger_entries(character_id, kind, asset, delta, source, sink, ref_operation_id, revision)
         values($1,'reroll',$2,$3,'reroll','fee',$4,$5)`,
        [input.characterId, coinColumn, -price.coin, operationId, revision],
      );
      await client.query("commit");
      return { ok: true, result, revision };
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }

  async previewRepair(input: RerollPreviewInput): Promise<RepairPreviewResponse> {
    const client = await this.pool.connect();
    try {
      const character = await client.query<any>("select * from characters where id = $1", [input.characterId]);
      if (character.rowCount === 0) return { ok: false, error: "CHARACTER_NOT_FOUND" };
      const row = character.rows[0];
      if (row.session_owner !== input.sessionId || Number(row.lease_generation) !== input.generation) {
        return { ok: false, error: "SESSION_INVALID", reloadRequired: true };
      }
      if (input.configVersion !== CONFIG_VERSION_FULL) return { ok: false, error: "CONFIG_MISMATCH", reloadRequired: true };
      if (Number(row.revision) !== input.expectedRevision) {
        return { ok: false, error: "REVISION_MISMATCH", reloadRequired: true, revision: Number(row.revision) };
      }
      const item = await client.query<any>("select * from items where id = $1 and owner_id = $2", [input.itemId, input.characterId]);
      if (item.rowCount === 0) return { ok: false, error: "ITEM_NOT_FOUND" };
      const durability = Number(item.rows[0].durability);
      const maxDurability = 100;
      const points = Math.max(0, maxDurability - durability);
      const cost = repairCostAt(durability, maxDurability, Boolean(row.first_arena_win));
      return {
        ok: true,
        preview: {
          itemId: input.itemId,
          durability,
          maxDurability,
          points,
          cost,
          free: !row.first_arena_win,
          revision: Number(row.revision),
        },
      };
    } finally {
      client.release();
    }
  }

  async applyRepair(input: RepairApplyInput): Promise<RepairApplyResponse> {
    const client = await this.pool.connect();
    try {
      await client.query("begin");
      const character = await client.query<any>("select * from characters where id = $1 for update", [input.characterId]);
      if (character.rowCount === 0) return this.rpcFail(client, "CHARACTER_NOT_FOUND");
      const row = character.rows[0];
      const sessionError = await this.checkSession(client, row, input.sessionId, input.generation);
      if (sessionError) return this.rpcFail(client, sessionError, true);
      if (input.configVersion !== CONFIG_VERSION_FULL) return this.rpcFail(client, "CONFIG_MISMATCH", true);
      const contentHash = `repair:${input.itemId}:${input.feeSource}`;
      const operation = await client.query<any>(
        "select * from operations where character_id = $1 and request_id = $2",
        [input.characterId, input.requestId],
      );
      if (operation.rowCount > 0) {
        if (operation.rows[0].content_hash !== contentHash) return this.rpcFail(client, "REQUEST_CONFLICT");
        await client.query("commit");
        return { ok: true, result: operation.rows[0].result_json, replayed: true };
      }
      if (Number(row.revision) !== input.expectedRevision) return this.rpcFail(client, "REVISION_MISMATCH", true);
      const item = await client.query<any>("select * from items where id = $1 and owner_id = $2 for update", [input.itemId, input.characterId]);
      if (item.rowCount === 0) return this.rpcFail(client, "ITEM_NOT_FOUND");
      const durability = Number(item.rows[0].durability);
      const cost = repairCostAt(durability, 100, Boolean(row.first_arena_win));
      if (durability >= 100) return this.rpcFail(client, "NOTHING_TO_REPAIR");
      const coinColumn = input.feeSource === "locked" ? "coin_locked" : "coin_open";
      if (cost > 0 && Number(row[coinColumn]) < cost) return this.rpcFail(client, "NOT_ENOUGH_FUNDS");
      const revision = Number(row.revision) + 1;
      const result = { itemId: input.itemId, durability: 100, cost, revision };
      await client.query("update items set durability=100 where id=$1", [input.itemId]);
      await client.query(
        `update characters set ${coinColumn} = ${coinColumn} - $1, revision = $2, updated_at = now() where id = $3`,
        [cost, revision, input.characterId],
      );
      const operationId = randomUUID();
      await client.query(
        `insert into operations(id, character_id, request_id, content_hash, result_json, revision)
         values($1,$2,$3,$4,$5::jsonb,$6)`,
        [operationId, input.characterId, input.requestId, contentHash, JSON.stringify(result), revision],
      );
      if (cost > 0) {
        await client.query(
          `insert into ledger_entries(character_id, kind, asset, delta, source, sink, ref_operation_id, revision)
           values($1,'repair',$2,$3,'repair','fee',$4,$5)`,
          [input.characterId, coinColumn, -cost, operationId, revision],
        );
      }
      await client.query("commit");
      return { ok: true, result, revision };
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }

  private async checkSession(client: PoolClient, character: any, sessionId: string, generation: number): Promise<string | null> {
    if (character.session_owner !== sessionId || Number(character.lease_generation) !== generation) return "SESSION_INVALID";
    const lease = await client.query<{ valid: boolean }>("select lease_until > now() as valid from characters where id = $1", [character.id]);
    return lease.rows[0].valid ? null : "SESSION_INVALID";
  }

  private async rpcFail<T extends { ok: boolean; error?: string; reloadRequired?: boolean }>(client: PoolClient, error: string, reloadRequired = false): Promise<T> {
    await client.query("rollback");
    return { ok: false, error, reloadRequired } as T;
  }

  private async fail(client: PoolClient, error: string, reloadRequired = false): Promise<PgClaimResponse> {
    await client.query("rollback");
    return { ok: false, error, reloadRequired };
  }
}
