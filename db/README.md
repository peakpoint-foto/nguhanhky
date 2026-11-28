# DB thử

Postgres 16. Schema tối thiểu cho W01, khớp `fixtures/ledger.v0.1.json`.

## Chạy local

```bash
export DATABASE_URL=postgresql://postgres:postgres@localhost:5432/nguhanhky
psql "$DATABASE_URL" -f db/schema.sql
psql "$DATABASE_URL" -f db/smoke.sql
```

## CI

GitHub Actions dựng service `postgres:16`, chạy `db/schema.sql` và `db/smoke.sql` (transaction có rollback).

## Ghi chú

- `items` unique `(owner_id, location, slot)` chỉ cho `bag`/`equip`; `pending` không unique.
- `arena_runs` có partial unique index một `RUNNING` mỗi nhân vật.
- `pity_counters` khóa `(character_id, item_slot)` theo Q-06.
- `ledger_entries` append-only; job đối soát đọc bảng này, không đọc `operations.result`.
