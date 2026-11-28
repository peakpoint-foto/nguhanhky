# W01 · Bằng chứng chạy

**Commit:** `a8f6eeb` · **Ngày:** 28/11/2026 · **Người viết:** DeepSeek V4.1 Flash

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
tests 80
pass 80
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
| Clean checkout chạy fixture mẫu | 80 test pass trên clone sạch |
| Replay cùng seed cùng kết quả | `tests/replay.test.ts` PCG32 + trace hash |
| Fixture số học | `tests/rules.test.ts` 48/61/135/148, 159/174 |
| Lịch tick | `tests/rules.test.ts` t=200, +60, bình 60 tick |
| Manifest schema | `tests/manifest.test.ts` 1.2.0, phaseFrames, chọn frame |
| Trace combat tối thiểu | `packages/server/src/combat-trace.ts`, Bài A/B |
| Placeholder | `packages/client/src/placeholder.ts`, test palette |
| DB thử | `db/schema.sql`; đã chạy thật PG18; CI khai báo Postgres 16 nhưng chưa chạy thật trên 16 |
| CI | `.github/workflows/ci.yml` |

## 4. W02/W03 slice đã làm

- `packages/server/src/ledger.ts`.
- Session lease + takeover + generation; lease theo `currentTick` server, caller không gửi tick.
- RPC idempotency: `(character, requestId)` + hash + revision + configVersion.
- Arena RUNNING/WON/LOST/ABANDONED; control không thưởng.
- Reward claim một lần theo runId; full bag → pending.
- Pity theo `(character, itemSlot)`; món bảo đảm không đổi pity.
- `tests/ledger.test.ts` 20 ca: full bag, retry, conflict, revision, config, takeover, lease/logout, one running, pity, first-win-once, duplicate slot, pending→bag, arena RPC, cross-character ownership, rollback, claim-gated pending, entry ref.
- `packages/server/src/world.ts`: tick 20 TPS, 11 WU/tick, BLOCKED/LOW_OBS, sliding, bounds, pass-through.
- `tests/world.test.ts` 9 ca, gồm không snap vào ô BLOCKED.

## 5. DB

Đã chạy thật trên Postgres 18 tạm (Homebrew `postgresql@18`, cluster riêng ở `/tmp`):

```bash
initdb -D /tmp/nhk-pg -A trust -U postgres
pg_ctl -D /tmp/nhk-pg -o "-p 55432 -k /tmp" start
createdb -h /tmp -p 55432 -U postgres nguhanhky
psql ... -v ON_ERROR_STOP=1 --single-transaction -f db/schema.sql
psql ... -v ON_ERROR_STOP=1 -f db/smoke.sql
```

Kết quả: `schema_exit:0`, `smoke_exit:0`. Smoke in `NOTICE: truncate cascades to table "ledger_entries"` và trigger chặn đúng. CI khai báo Postgres 16; chưa chạy thật trên 16, chỉ mới chạy PG18.

```yaml
services:
  postgres:
    image: postgres:16
...
- run: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f db/schema.sql
- run: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/smoke.sql
```

`tests/db-schema.test.ts` kiểm tĩnh các ràng buộc chính: unique bag/equip, một RUNNING, pity theo món, `ledger_entries`, unique request/reward/kill, audit tables không cascade. `db/smoke.sql` kiểm trùng slot, RUNNING thứ hai, `misses=3`, `delta=0`, trigger append-only, restrict khi xóa; transaction rollback. CI dùng `ON_ERROR_STOP=1`.

## 6. Verifier

- Bên viết: DeepSeek V4.1 Flash.
- Bên verify: subagent `verifier` (Sonnet 5.5), khác họ model.
- Vòng 1 (docs/fixture): 1 MAJOR + 8 MINOR; đã sửa.
- Vòng 2 (ledger): 4 MAJOR + 6 MINOR; đã sửa:
  - Session check trước operations; phiên cũ replay → `SESSION_INVALID`.
  - Thắng đầu chỉ cấp gói đầu; lần sau roll 50% + pity theo ô.
  - `configVersion` đi qua claim; lỗi trả `reloadRequired` + `revision`.
  - PCG32 khớp vector chuẩn seed 42/stream 54 (`0xa15c02b7`).
  - Test đọc thêm `regen`, `links`, `stats`, `durability`, `progress`, `economy`, `reroll`.
  - Pity cap 2; chặn trùng slot bag; lease/logout; `ledger_entries`; pending→bag; arena RPC.
- Vòng 3 (ledger/DB): 3 MAJOR + 7 MINOR; đã sửa:
  - `finishArenaAdjudicated` chỉ nhận `adjudication: "server"`; `finishArena` kiểm quyền sở hữu run.
  - Rollback lưu `operations`, `sequence`, RNG; khôi phục tại chỗ để tham chiếu cũ thấy đúng.
  - `movePendingToBag` chỉ cho item thuộc claim đã nhận.
  - RPC trả `{ok:false,error}` thay vì ném lỗi nghiệp vụ.
  - Lease dùng `tick` bắt buộc; entry có `refOperationId` + revision sau commit.
  - World không snap vào ô BLOCKED.
  - DB `ON_ERROR_STOP`, trigger append-only, smoke kiểm ràng buộc.
  - `CONFIG_VERSION_FULL` semver+hash; 3 stream RNG; audit status dọn.
- Lock/durability/links có code thật: `resolveLock`, `DurabilityTracker`, `pairLinkActive`, `pAtLeastOneFire`.
- Vòng 4 (lease/adjudication/test thật): đã sửa.
- Vòng 5 (PG thật): smoke `truncate operations` đỏ vì FK; đã đổi `truncate operations cascade` và chạy thật PG18 exit 0. `pairLinkActive` chỉ nhận `generates`, không nhận cùng Hành. `DurabilityTracker.repair()` khôi phục 100. `compareBaiB` xử lý chết/hòa. `onError` log lỗi INTERNAL. Operation id tất định, không dùng `randomUUID`.
- Vòng 6 (traceHash leak): đã sửa.
  - `traceHash` không còn trong DTO `startArenaRpc`; HMAC(runId, secret server) thay chuỗi tuần tự.
  - Test `startArenaRpc` không chứa `traceHash`; `trace-1`/`server-trace` → `INVALID_TRACE`.
  - `spendLocked` trả `NOT_ENOUGH_FUNDS` và không trừ; `requiresExplicitFeeSource` chỉ khi chưa chọn `feeSource`.
- Vòng 7 (adjudication secret): đã sửa.
  - Bắt buộc secret ≥16 ký tự, không còn mặc định; thiếu → `WEAK_ADJUDICATION_SECRET`.
  - Token HMAC ràng buộc `runId + outcome + traceDigest`; so `timingSafeEqual`; bỏ `traceForRun` public.
  - `startArenaRpc` chỉ trả DTO `{id, mode, state}`.
  - `spendLocked` từ chối giá âm/NaN/phân số.
- Vòng 8: **PASS**, không còn BLOCKER/MAJOR. 3 MINOR đã dọn: token không phải chuỗi → `false`; secret lặp ký tự yếu bị từ chối; `traceDigest` placeholder được ghi rõ sẽ thay bằng hash trace thật ở W04/W08.
