
alter table pity_counters
  add column if not exists attempts integer not null default 0 check (attempts between 0 and 3);
