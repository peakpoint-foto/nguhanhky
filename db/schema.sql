\set ON_ERROR_STOP on

create table if not exists accounts (
  id uuid primary key default gen_random_uuid(),
  granted_level integer not null default 1 check (granted_level between 1 and 12),
  created_at timestamptz not null default now()
);

create table if not exists characters (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id) on delete cascade,
  name_normalized text not null unique,
  revision bigint not null default 0 check (revision >= 0),
  session_owner text,
  lease_generation bigint not null default 0 check (lease_generation >= 0),
  lease_until timestamptz,
  coin_locked bigint not null default 0 check (coin_locked >= 0),
  coin_open bigint not null default 0 check (coin_open >= 0),
  tp_locked bigint not null default 0 check (tp_locked >= 0),
  tp_open bigint not null default 0 check (tp_open >= 0),
  reroll_count integer not null default 0 check (reroll_count >= 0),
  first_arena_win boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references characters(id) on delete cascade,
  location text not null check (location in ('bag', 'equip', 'pending')),
  slot integer not null check (slot >= 0),
  template_id text not null,
  locked boolean not null default false,
  durability integer not null default 100 check (durability >= 0),
  created_at timestamptz not null default now()
);

create unique index if not exists items_owner_slot_unique
  on items(owner_id, location, slot)
  where location in ('bag', 'equip');

create table if not exists item_affixes (
  item_id uuid not null references items(id) on delete cascade,
  affix_index integer not null check (affix_index >= 0),
  type text not null,
  value integer not null,
  reserved boolean not null default false,
  primary key (item_id, affix_index)
);

create table if not exists reward_claims (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references characters(id),
  source_key text not null,
  roll_json jsonb not null,
  coins_json jsonb not null,
  items_json jsonb not null,
  status text not null default 'pending' check (status in ('pending', 'claimed')),
  revision bigint not null default 0,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  unique (character_id, source_key)
);

create table if not exists operations (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references characters(id),
  request_id text not null,
  content_hash text not null,
  result_json jsonb not null,
  revision bigint not null,
  created_at timestamptz not null default now(),
  unique (character_id, request_id)
);

create table if not exists arena_runs (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references characters(id) on delete cascade,
  mode text not null check (mode in ('control', 'reward')),
  state text not null check (state in ('RUNNING', 'WON', 'LOST', 'ABANDONED')),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create unique index if not exists arena_runs_one_running
  on arena_runs(character_id)
  where state = 'RUNNING';

create table if not exists pity_counters (
  character_id uuid not null references characters(id) on delete cascade,
  item_slot text not null,
  misses integer not null default 0 check (misses between 0 and 2),
  guaranteed_next boolean not null default false,
  attempts integer not null default 0 check (attempts between 0 and 3),
  primary key (character_id, item_slot)
);

create table if not exists quest_progress (
  character_id uuid not null references characters(id) on delete cascade,
  quest_id text not null,
  progress integer not null default 0 check (progress >= 0),
  state text not null default 'active',
  primary key (character_id, quest_id)
);

create table if not exists kill_credits (
  character_id uuid not null references characters(id) on delete cascade,
  spawn_id uuid not null,
  stage_id text not null,
  granted_at timestamptz not null default now(),
  primary key (character_id, spawn_id)
);

create table if not exists ledger_entries (
  id bigserial primary key,
  character_id uuid not null references characters(id),
  kind text not null,
  asset text not null,
  delta bigint not null check (delta <> 0),
  source text not null,
  sink text not null,
  ref_operation_id uuid references operations(id),
  revision bigint not null,
  created_at timestamptz not null default now()
);

create index if not exists ledger_entries_character_asset
  on ledger_entries(character_id, asset);

create or replace function reject_append_only_mutation() returns trigger language plpgsql as $$
begin
  raise exception 'append_only_table';
end;
$$;

drop trigger if exists ledger_entries_append_only on ledger_entries;
create trigger ledger_entries_append_only
  before update or delete on ledger_entries
  for each row execute function reject_append_only_mutation();

drop trigger if exists operations_append_only on operations;
create trigger operations_append_only
  before update or delete on operations
  for each row execute function reject_append_only_mutation();

drop trigger if exists ledger_entries_no_truncate on ledger_entries;
create trigger ledger_entries_no_truncate
  before truncate on ledger_entries
  for each statement execute function reject_append_only_mutation();

drop trigger if exists operations_no_truncate on operations;
create trigger operations_no_truncate
  before truncate on operations
  for each statement execute function reject_append_only_mutation();
