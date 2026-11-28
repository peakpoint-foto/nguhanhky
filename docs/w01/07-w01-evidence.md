# W01 · Bằng chứng chạy

**Commit:** `72d85cb` · **Ngày:** 28/11/2026 · **Người viết:** DeepSeek V4.1 Flash

## 1. Clean checkout

```bash
rm -rf /private/var/folders/.../opencode/nhk-clean
git clone --depth 1 https://github.com/peakpoint-foto/nguhanhky.git /private/var/folders/.../opencode/nhk-clean
cd /private/var/folders/.../opencode/nhk-clean
npm test
```

Kết quả:

```
fixtures: 19
ids: 310
rules: 133
status: {"verified":252,"derived":31,"resolved":12,"approved":10,"proposed":1,...}
tests 48
pass 48
fail 0
EXIT:0
```

Không cần `npm install`; Node 24+ chạy TypeScript trực tiếp.

## 2. Gate

```bash
~/harness/gates/verify.sh .
```

```
[gate] test PASS
[gate] đã chạy: test
[gate] kết quả: PASS
GATE_EXIT:0
```

## 3. W01 exit checklist

| Hạng mục | Bằng chứng |
| --- | --- |
| Clean checkout chạy fixture mẫu | 48 test pass trên clone sạch |
| Replay cùng seed cùng kết quả | `tests/replay.test.ts` PCG32 + trace hash |
| Fixture số học | `tests/rules.test.ts` 48/61/135/148, 159/174 |
| Lịch tick | `tests/rules.test.ts` t=200, +60, bình 60 tick |
| Manifest schema | `tests/manifest.test.ts` 1.2.0, phaseFrames, chọn frame |
| Trace combat tối thiểu | `packages/server/src/combat-trace.ts`, Bài A/B |
| Placeholder | `packages/client/src/placeholder.ts`, test palette |
| DB thử | `db/schema.sql`, CI Postgres 16 |
| CI | `.github/workflows/ci.yml` |

## 4. W02/W03 slice đã làm

- `packages/server/src/ledger.ts`.
- Session lease + takeover + generation.
- RPC idempotency: `(character, requestId)` + hash + revision + configVersion.
- Arena RUNNING/WON/LOST/ABANDONED; control không thưởng.
- Reward claim một lần theo runId; full bag → pending.
- Pity theo `(character, itemSlot)`; món bảo đảm không đổi pity.
- `tests/ledger.test.ts` 8 ca: full bag, retry, conflict, revision, config, takeover, one running, pity, reconcile.
- `packages/server/src/world.ts`: tick 20 TPS, 11 WU/tick, BLOCKED/LOW_OBS, sliding, bounds, pass-through.
- `tests/world.test.ts` 8 ca.

## 5. DB

Máy local không có `psql` và Docker daemon chưa chạy, nên chưa apply schema tại chỗ. CI đã cấu hình:

```yaml
services:
  postgres:
    image: postgres:16
...
- run: psql "$DATABASE_URL" -f db/schema.sql
- run: psql "$DATABASE_URL" -c "select count(*) from characters;"
```

`tests/db-schema.test.ts` kiểm tĩnh các ràng buộc chính: unique bag/equip, một RUNNING, pity theo món, `ledger_entries`, unique request/reward/kill.

## 6. Verifier

- Bên viết: DeepSeek V4.1 Flash.
- Bên verify: subagent `verifier` (Sonnet 5.5), khác họ model.
- Vòng trước: 3 MAJOR + 8 MINOR; đã sửa.
- Vòng code: đang chạy lại trên `06a0234`.
