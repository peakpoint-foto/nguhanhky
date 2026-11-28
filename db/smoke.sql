\set ON_ERROR_STOP on

begin;

insert into accounts(id) values ('00000000-0000-0000-0000-000000000001');
insert into characters(account_id, name_normalized)
values ('00000000-0000-0000-0000-000000000001', 'smoke');

insert into items(owner_id, location, slot, template_id)
select id, 'bag', 0, 'tier1_weapon' from characters where name_normalized = 'smoke';

do $$
declare accepted boolean := false;
begin
  begin
    insert into items(owner_id, location, slot, template_id)
    select id, 'bag', 0, 'dup' from characters where name_normalized = 'smoke';
    accepted := true;
  exception when unique_violation then null;
  end;
  if accepted then raise exception 'duplicate bag slot accepted'; end if;
end $$;

do $$
declare accepted boolean := false;
begin
  begin
    insert into arena_runs(character_id, mode, state)
    select id, 'reward', 'RUNNING' from characters where name_normalized = 'smoke';
    insert into arena_runs(character_id, mode, state)
    select id, 'reward', 'RUNNING' from characters where name_normalized = 'smoke';
    accepted := true;
  exception when unique_violation then null;
  end;
  if accepted then raise exception 'second RUNNING accepted'; end if;
end $$;

do $$
declare accepted boolean := false;
begin
  begin
    insert into pity_counters(character_id, item_slot, misses)
    select id, 'weapon', 3 from characters where name_normalized = 'smoke';
    accepted := true;
  exception when check_violation then null;
  end;
  if accepted then raise exception 'misses 3 accepted'; end if;
end $$;

do $$
declare accepted boolean := false;
begin
  begin
    insert into ledger_entries(character_id, kind, asset, delta, source, sink, revision)
    select id, 'test', 'coin_locked', 0, 'x', 'y', 0 from characters where name_normalized = 'smoke';
    accepted := true;
  exception when check_violation then null;
  end;
  if accepted then raise exception 'delta 0 accepted'; end if;
end $$;

insert into ledger_entries(character_id, kind, asset, delta, source, sink, revision)
select id, 'test', 'coin_locked', 1, 'x', 'y', 0 from characters where name_normalized = 'smoke';

insert into operations(character_id, request_id, content_hash, result_json, revision)
select id, 'smoke-op', 'h', '{}'::jsonb, 0 from characters where name_normalized = 'smoke';

do $$
declare accepted boolean := false;
begin
  begin
    update ledger_entries set delta = 2 where asset = 'coin_locked';
    accepted := true;
  exception when raise_exception then
    if sqlerrm <> 'append_only_table' then raise; end if;
  end;
  if accepted then raise exception 'append-only update accepted'; end if;
end $$;

do $$
declare accepted boolean := false;
begin
  begin
    update operations set content_hash = 'h2' where request_id = 'smoke-op';
    accepted := true;
  exception when raise_exception then
    if sqlerrm <> 'append_only_table' then raise; end if;
  end;
  if accepted then raise exception 'append-only operations update accepted'; end if;
end $$;

do $$
declare accepted boolean := false;
begin
  begin
    truncate ledger_entries;
    accepted := true;
  exception when raise_exception then
    if sqlerrm <> 'append_only_table' then raise; end if;
  end;
  if accepted then raise exception 'truncate ledger_entries accepted'; end if;
end $$;

do $$
declare accepted boolean := false;
begin
  begin
    truncate operations cascade;
    accepted := true;
  exception when raise_exception then
    if sqlerrm <> 'append_only_table' then raise; end if;
  end;
  if accepted then raise exception 'truncate operations accepted'; end if;
end $$;

do $$
declare accepted boolean := false;
begin
  begin
    delete from characters where name_normalized = 'smoke';
    accepted := true;
  exception when foreign_key_violation then null;
  end;
  if accepted then raise exception 'delete character with audit row accepted'; end if;
end $$;

select count(*) as characters from characters;
rollback;
