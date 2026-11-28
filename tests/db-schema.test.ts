import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const sql = fs.readFileSync(path.join(process.cwd(), "db", "schema.sql"), "utf8");

test("db schema has required tables", () => {
  for (const table of ["accounts", "characters", "items", "item_affixes", "reward_claims", "operations", "arena_runs", "pity_counters", "quest_progress", "kill_credits", "ledger_entries"]) {
    assert.match(sql, new RegExp(`create table if not exists ${table}`, "i"), table);
  }
});

test("db schema enforces ownership, runs, pity and idempotency", () => {
  assert.match(sql, /items_owner_slot_unique/i);
  assert.match(sql, /where location in \('bag', 'equip'\)/i);
  assert.match(sql, /arena_runs_one_running/i);
  assert.match(sql, /where state = 'RUNNING'/i);
  assert.match(sql, /primary key \(character_id, item_slot\)/i);
  assert.match(sql, /unique \(character_id, request_id\)/i);
  assert.match(sql, /unique \(character_id, source_key\)/i);
  assert.match(sql, /primary key \(character_id, spawn_id\)/i);
});

test("ledger entries are append-only by shape and delta guard", () => {
  assert.match(sql, /create table if not exists ledger_entries/i);
  assert.match(sql, /delta bigint not null check \(delta <> 0\)/i);
  assert.match(sql, /source text not null/i);
  assert.match(sql, /sink text not null/i);
  assert.match(sql, /ref_operation_id uuid references operations\(id\)/i);
});

test("audit tables do not cascade and are append-only", () => {
  for (const table of ["reward_claims", "operations", "ledger_entries"]) {
    const start = sql.toLowerCase().indexOf(`create table if not exists ${table} (`);
    assert.ok(start >= 0, table);
    const end = sql.indexOf(");", start);
    const block = sql.slice(start, end).toLowerCase();
    assert.doesNotMatch(block, /on delete cascade/, table);
  }
  assert.match(sql, /ledger_entries_append_only/i);
  assert.match(sql, /operations_append_only/i);
  assert.match(sql, /ledger_entries_no_truncate/i);
  assert.match(sql, /operations_no_truncate/i);
  assert.match(sql, /reject_append_only_mutation/i);
});

test("sql files fail fast", () => {
  const smoke = fs.readFileSync(path.join(process.cwd(), "db", "smoke.sql"), "utf8");
  assert.match(sql, /^\\set ON_ERROR_STOP on/m);
  assert.match(smoke, /^\\set ON_ERROR_STOP on/m);
});
