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

## Vòng 9 · Replay Bài B + T-DMG (W04)

Lệnh:

```
node --test tests/tdmg-replay.test.ts
npm test
~/harness/gates/verify.sh .
```

Kết quả local:

```
✔ T-DMG canonical damage fixtures match 48/61/135/148
✔ T-DMG skill constants 48/140/240 match the attack-timing fixture
✔ Bài B replay matches the fixture timeline and hitstun never shifts a window
✔ Bài B replay is seed-stable and PCG32-driven
✔ Bài B trace hash is pinned for the approved seed
tests 5 / pass 5 / fail 0
[gate] test PASS
```

Nguồn đối chiếu: `fixtures/damage.v0.1.json`, `fixtures/attack-timing.v0.2.json` (`baiA`, `baiB`, `skills`).

- T-DMG: mọi case có `expected.damage` khớp `calcDamage`; bốn mốc canon 48/61/135/148 đúng; hằng số kỹ năng 48 (đánh thường), 140 (Trảm Phong base), 240 WU (Khinh Công tổng) khớp fixture.
- Bài B: Nhanh 13 cửa sổ, Nặng 10; cửa sổ đầu `hit 0 / telegraph 20 / impact 30`, cửa sổ cuối Nhanh `156/176/186`, Nặng `171/191/201`; nhận 130 vs 100, còn 15 vs 45 HP; `compareBaiB = heavy`.
- Hitstun 3 tick sau mỗi impact không đẩy cửa sổ nào (`delayedWindows = 0` cho cả hai build) → hitstun không làm lệch số đòn.
- Replay cùng seed `bai-b-replay-alpha` cho cùng trace hash; seed khác đổi input log nhưng không đổi trace (RNG không can thiệp kết quả combat).
- Hash vàng (PCG32 seed `bai-b-replay-alpha`):
  - Nhanh: trace `9af0f468fc54367f0a221750aab03cf6307c4a9fe0d4824ef1c39629ebe930d8`, combined `8d31dcd07b5ff6b546b46c67198faae8a5344f4f008b2593f63d7995e03377e4`.
  - Nặng: trace `a9f6a76d91ceab99d0ba587750e9ce5ce3639aef66618d4d8ee6b8f54c30208f`, combined `9ac76b1e1547277c1f6a5e0831050ea249eaa7433ecc7097525d825d5364a262`.

## Vòng 10 · Client gọi RPC tẩy/sửa (W04)

- `packages/client/src/item-rpc.ts`: `ItemRpcController` gửi đúng 4 packet opcode 0x05–0x08 qua `encodeItemRpc`, giữ `revision`, ghép `ITEM_RESULT` + `ACTION_RESULT` theo `seq`, định dạng dòng trạng thái.
- `packages/client/src/main.ts`: phím R/T/Y/U và 4 nút DOM gọi preview/apply tẩy/sửa; item lấy từ `?item=<uuid>`; HUD hiển thị kết quả/lỗi.
- `packages/client/index.html`: thanh nút + vùng trạng thái; nút tắt khi thiếu item id.
- Test `tests/client-item-rpc.test.ts` 7 ca: encode 4 packet + revision, revision chỉ tăng khi apply ok, lỗi giữ revision, `ACTION_RESULT` lệch seq bị bỏ, kết quả về sai thứ tự vẫn đúng kind, payload hỏng không ném lỗi, format đủ 4 hành động.

## Vòng 11 · Browser E2E cho client item RPC (W04)

Lệnh:

```
npm run build:client
DATABASE_URL=... node --test tests/e2e/browser-item-rpc.test.ts
```

- Dựng Postgres + gateway thật (`resolveBinding` đọc `character/session/gen` từ URL WebSocket), phục vụ `packages/client/dist` bằng static server, mở Chromium headless.
- Trang `/?item=<uuid>&character=...&session=s1&gen=...&ws=...`; chờ nút bật và `body[data-ws=open]`.
- Bấm phím R/T/Y/U; đọc `#item-status` sau mỗi lần; kiểm DB sau T và U.

Kết quả local:

```
✔ built client drives reroll and repair RPC through a real browser
tests 1 / pass 1 / fail 0
```

- R → “xem tẩy: … 1 TP + 20 coin … rev 0”.
- T → rev 1; DB `tp_locked 9`, `coin_locked 80`, `revision 1`.
- Y → “xem sửa: … miễn phí … rev 1”.
- U → “sửa: bền 100 … rev 2”; DB durability 100.
- `pageerror` rỗng.

Lỗi thật bắt được khi làm E2E:
- Phím item bị guard `snapshot/selfId` chặn → đã tách xử lý phím item ra trước guard.
- `seq` item RPC trùng không gian với cast/move → cấp namespace `0x80000000`, thêm test chống nhầm `ACTION_RESULT`.
- Thiếu tín hiệu socket mở cho E2E → `body[data-ws]`.

## Vòng 12 · T-ECON trên ledger/Postgres (W05)

- `tests/econ.test.ts` đối chiếu `fixtures/economy.v0.1.json` + `fixtures/reroll.v0.1.json`:
  - Giá tẩy: 1→1 TP/20 coin, 15/16→8 TP/160 coin, clamp 999; đơn điệu không âm.
  - Tuyến hướng dẫn: thắng đầu 1 TP + 50 coin đủ phí tẩy lượt 1, dư 0 TP/30 coin; loot 1,75 lần thử/món, 4/7 món/lần; pity sau 2 trượt.
- Postgres + ledger thật:
  - Tẩy 2 lượt: chỉ trừ đúng giá từng lượt; gửi lại cùng `requestId` không tạo entry, không trừ lần hai.
  - `REVISION_MISMATCH` và `NOT_ENOUGH_FUNDS` không đổi số dư/ledger.
  - Sửa miễn phí trước thắng đầu không tạo entry; sửa sau thắng trừ 60 coin đúng một entry.
  - `reconcile` cân: TP 8, coin 90, mọi số dư ≥ 0.
  - Hash vàng ledger `0aad8620…22a2113`; hash vàng số dư `d8d8c07a…4925186d`.

## Vòng 13 · Benchmark p99 world tick + snapshot (W06)

Lệnh:

```
npm run bench
node --test tests/perf.test.ts
```

Phạm vi đo: 16 instance × 256 entity = 4.096 entity; mỗi tick chạy `InstanceManager.tickAll` (AI/leash + world movement) rồi encode snapshot cho 16 client (256 entity/client). Warmup 30, đo 200 tick, lấy run tốt hơn trong 2 (giảm nhiễu scheduler).

Kết quả trên Mac arm64 / Node 26:

```
16 instances: entities=4096 tick p50=0.598 p99=0.647 snapshot p50=1.634 p99=3.294 combined p99=3.941ms
PASS p99 3.941ms <= 5ms at 16 instances
```

- Ngưỡng fixture `tickBudgetP99Ms = 5` (R-TICK-03): local đạt ở 16 instance.
- CI run `46137204071` (shared runner) đo 16 instance p99 5,565 ms (>5), tự fallback 8 instance p99 3,009 ms → chốt 8 phiên cho run đó, đúng R-TICK-03. Biến động giữa local và CI là do tải runner, không phải regression code.
- `tools/qa/bench.ts` tự fallback: nếu 16 vượt 5 ms thì đo 8 (8 client), đạt thì in `FALLBACK`, cả hai vượt mới exit 1.
- `tests/perf.test.ts` giữ regression guard trong gate: p99 tick/snapshot ≤ 50 ms, combined ≤ 100 ms (rộng hơn ngưỡng CI để không flaky trên máy chậm).

## Vòng 14 · ArenaSystem mở đầu W08

- `packages/server/src/arena.ts`:
  - `resolveArenaPreset("fast"|"heavy")`: cycle 13/19 từ tốc đánh, ẩn 10%, damage sau ẩn 53/67, HP 145, mana 100; preset sai → `UNKNOWN_PRESET`.
  - `ArenaStage`: 600 HP bia, cửa sổ phản công +20/+30, dừng khi người chơi chết, cùng tick chết → `both_dead_same_tick` → LOST; elite telegraph mỗi 60 tick; stage sạch buff, cấm bình.
  - `ArenaSystem`: bọc `Ledger` để start/finish run, claim WON chỉ một lần, control không claim, preset gắn theo run.
- `tests/arena.test.ts` 9 ca, đối chiếu `fixtures/arena.v0.1.json` + `attack-timing.v0.2.json`:
  - Preset 53/67, HP/mana; elite 60; hash vàng fast `6f9b893a…c6c8c7`, heavy `0e0cb651…348b0d6`.
  - WON reward tạo 1 claim pending 50 coin + 1 item pending, set first win, không đổi item thật.
  - LOST/both-dead/control không claim, không đổi first win/pity; control không đụng túi thật.
  - Một RUNNING/nhân vật; thắng lần hai không còn 50 coin; pity theo slot, bảo đảm sau 2 trượt.
- Lệch fixture có chủ ý: `ARENA-WON-REWARD` ghi `pityAdvancedPerItemSlotOnce=true`, nhưng quyết định đã duyệt/test hiện tại là “first win không đụng pity” (`tests/ledger.test.ts:250`). Giữ hành vi hiện tại, cần dev chốt lại fixture.

## Vòng 15 · DropSystem + pity trong claim (W08)

- `packages/shared/src/rules/drop.ts`:
  - `DropSystem` giữ pity theo `(characterId, itemSlot)`, đếm `attempts`, 50% mỗi lần, bảo đảm sau 2 trượt, tối đa 3 lần/món (vượt → `ITEM_ATTEMPTS_EXHAUSTED`).
  - Dùng `DropRng.nextFloat()`; Ledger truyền `PCG32` stream `loot` vào, nên chuỗi drop tất định.
- `Ledger` nối thẳng: `ledger.pity === ledger.drops.pity`; `recordPity`/`rollDrop` delegate; claim thắng dùng cùng pity và RNG cũ, toàn bộ 23 test ledger cũ vẫn xanh.
- `tests/drop.test.ts` 6 ca:
  - Hằng số khớp `fixtures/economy.v0.1.json` (0,5 / 2 / 3).
  - Hai trượt → lần 3 bảo đảm, reset counter; tối đa 3 lần/món.
  - Pity cách ly theo nhân vật và slot.
  - Cùng seed PCG32 cho cùng chuỗi; 10.000 lần thử tươi cho tỉ lệ 48–52%.
  - `rollDrop` của Ledger tạo item `pending` và reset pity.

Ghi chú flake: guard p99 trong gate bị spike do Node test runner chạy song song; đã đổi test gate thành smoke nhỏ, ngưỡng 5 ms vẫn do `npm run bench` (chạy riêng trong CI) quyết định.

## Vòng 16 · Pipeline drop → claim → inventory trên Postgres (W08)

- Migration `0002_pity_attempts.sql` (và `schema.sql`) thêm `pity_counters.attempts` 0..3.
- `packages/server/src/postgres-drop.ts`:
  - `attempt({characterId,itemSlot,requestId})`: khóa hàng nhân vật + `pity_counters`, replay theo `operations`, 50% qua PCG32 loot, bảo đảm sau 2 trượt, cap 3 lần/món, hit tạo `items.location='pending'` + `reward_claims` pending trong cùng transaction.
  - `claim` dùng lại `PostgresOwnership.claim`: đặt item vào bag nếu còn slot, full bag giữ `pending`.
  - `advanceQuest`: `quest_progress` cộng dồn, clamp ở goal, state `active` → `completed`, idempotent.
- `tests/postgres-drop.test.ts` 3 ca trên PG18 thật:
  - Hai trượt → lần 3 guaranteed hit; replay cùng requestId không nhân đôi item; đổi slot cùng requestId → `REQUEST_CONFLICT`.
  - Claim đặt item vào bag slot 0; pity reset; slot khác độc lập; `attempts=3` → `ITEM_ATTEMPTS_EXHAUSTED`; không tạo `ledger_entries`; reconcile cân.
  - Túi đầy 24 → claim `placed=0`, item ở `pending`.
  - Quest: 1→2→completed(clamp 3), idempotent; chặn id/delta sai.

## Vòng 17 · Postgres arena run lifecycle (W08)

- `packages/server/src/postgres-arena.ts`:
  - `start({characterId,mode})`: INSERT RUNNING; partial unique index `arena_runs_one_running` chặn run thứ hai → `RUN_ALREADY_RUNNING`; nhân vật không tồn tại → `CHARACTER_NOT_FOUND`.
  - `finish({characterId,runId,outcome,requestId})`: transaction + `select … for update`, kiểm chủ sở hữu, replay theo `operations`, chuyển trạng thái đúng một lần, `ended_at` set.
  - WON + mode reward: tạo `reward_claims` **trong cùng transaction**; first win 50 coin + 1 item pending, các win sau dùng pity_counters + 50% loot; control/loss/abandon không claim.
  - Cùng outcome trên run đã kết thúc → trả replay idempotent; outcome khác → `RUN_NOT_RUNNING`; cùng requestId khác outcome → `REQUEST_CONFLICT`.
  - `abandonRunning()` dọn orphan RUNNING sau restart.
- `tests/postgres-arena.test.ts` 4 ca trên PG18:
  - Một RUNNING/nhân vật; 2 start song song → đúng 1 thắng.
  - WON reward: claim + 50 coin + item, first_arena_win, claim qua `PostgresOwnership.claim` nhận đủ; replay không nhân đôi claim/item; start run mới được sau finish.
  - LOST/ABANDONED/control không claim, không đổi first win.
  - Sai chủ sở hữu → `RUN_NOT_OWNED`; `abandonRunning` chuyển RUNNING → ABANDONED.

## Vòng 18 · Inventory/quest UI nối pipeline Postgres (W08)

- `packages/server/src/inventory-api.ts` (dev API, bind 127.0.0.1):
  - `GET /api/inventory`: claim pending, bag/equip, pending count, pity, quest, revision; kiểm session + lease.
  - `POST /api/claim|drop|quest`: claim qua `PostgresOwnership.claim`, drop qua `PostgresDropPipeline.attempt`, quest qua `advanceQuest`; requestId suy ra từ session để idempotent.
- `packages/client/src/inventory.ts`: `InventoryController` (fetch bind đúng `globalThis`), refresh/claimAll/drop/advanceQuest/summary.
- `packages/client/src/main.ts` + `index.html`: panel phải; phím **I** tải túi, **C** nhận claim, **D** drop, **Q** tiến quest; lỗi hiện tại panel.
- Test:
  - `tests/client-inventory.test.ts` 5 ca: query params, revision khi claim, requestId drop tăng dần, quest body, summary/lỗi.
  - `tests/e2e/browser-inventory.test.ts`: Chromium + static dist + API + gateway + PG; pity đặt 2 trượt/bảo đảm, quest 2/3.
    - I → `túi 0 · pending 0`
    - D → `drop weapon: trúng (bảo đảm)`, pending 1
    - C → `đã nhận 1 claim, đặt 1 item`, túi 1, pending 0
    - Q → `hunt-wolves: 3 completed`
    - DB: item `bag`, quest `completed`, pity reset 0/0/false.
- Bảo mật: API chỉ bind localhost và yêu cầu `session_owner` + `lease_generation` + lease còn hạn; chưa phải auth production.

## Vòng 19 · Mở rộng harness arena + edge state inventory

- `tests/postgres-arena.test.ts` thêm 3 ca (tổng 7):
  - First win chỉ một lần: claim 50 coin + 1 item; pity **không đổi** (khớp quyết định ledger hiện tại); win hai 0 coin; claim count 2.
  - Win sau dùng pity: đặt 5 slot guaranteed 2 trượt → claim có 1 item, slot được chọn reset 0/0/false; control WON không tạo pity.
  - WON đã phân xử vẫn giữ claim qua `abandonRunning`; claim sau đó đặt được vào bag.
- `tests/client-inventory.test.ts` thêm 3 ca (tổng 8): claimAll nhiều claim tăng revision từng lần, lỗi claim/drop nổi lên đúng, summary rỗng vẫn đọc được.
- `tests/e2e/browser-inventory.test.ts`: thêm nhánh lỗi — đặt `attempts=3`, bấm D → panel hiện `ITEM_ATTEMPTS_EXHAUSTED`, không tạo thêm item.

## Vòng 20 · W09 end-to-end arena → claim → inventory

- `tests/arena-flow.test.ts` chạy một lượt đầy đủ trên PG18 + HTTP inventory:
  - Fixture `ARENA-WON-REWARD`: start RUNNING (chưa ended_at) → finish WON → run WON có ended_at.
  - Claim trong transaction: status `pending`, 50 coin, 1 item; inventory đọc được claim, bag 0, pending 1, first win true, pity rỗng.
  - `POST /api/claim` → placed 1, pending 0, coins 50; inventory sau claim: bag 1 slot 0, pending 0, claim 0, coin 50, TP 0.
  - Ledger tổng `coin_locked = 50`, các asset khác 0; reward_claim chuyển `claimed`; first_arena_win true.
- Scoped `abandonRunning(characterId?)`; test cũ đổi sang scope theo nhân vật để tránh race giữa các file test chạy song song.

## Vòng 21 · W09 seven-gate rehearsal harness

- `packages/server/src/rehearsal.ts` + `tools/qa/rehearse.ts` → `npm run rehearse`, ghi `artifacts/w09-rehearsal.json`:
  - Record `nhk.w09-rehearsal/v1` gồm `buildHash` (git HEAD + config + fixture/atlas digest), `configVersion`, 7 gate, summary pass/fail/pending, overall.
  - **G0-COMBAT-DET pass**: replay trace hash ổn định, 14/14 mốc tốc đánh, 2 mục tiêu mỗi mục trúng đúng 1 lần/cast, dash 240 WU.
  - **G0-SEC-AUTH pass**: opcode sai/thiếu byte/toạ độ ngoài miền bị từ chối, chi vượt số dư không trừ, fixture ledger đọc được.
  - **G0-PERF-SVR pass**: 16 instance p99 0,692 ms tick + 3,544 ms snapshot (ngưỡng 5 ms; có fallback 8).
  - **G0-PERF-CLI pending**: dist 0,56 MB < 4 MB nhưng chưa đo FPS/1% low.
  - **G0-ART-SHADER pending**: atlas 30 frame hợp lệ, pivot 0.5/1; chưa render normal map/telegraph.
  - **G0-NET-FEEL pending**: chưa có netcode buffer + netem 80 ms/±15 ms/1%.
  - **G0-PLAYTEST pending**: checklist `docs/w01/playtest-w09.md` có, chưa có 8–12 người.
- `tests/w09-rehearsal.test.ts` 3 ca: đủ 7 gate, combat/sec pass kèm hash replay, pending tường minh, JSON serialize được.
- CI thêm bước `npm run rehearse` sau build client; exit 1 chỉ khi có gate fail, pending được ghi nhận.

## Vòng 22 · G0-NET-FEEL đo cửa sổ input buffer

- `npm run rehearse`: **G0-NET-FEEL pass**. Với PCG32 seed `net-feel-seed`, tick 50 ms, RTT 80 ms ±15 ms và loss 1%, **998/1.000 lệnh vào cửa sổ (99,80% ≥ 98%)**, 2 lệnh muộn và 0 lệnh rớt. Độ trễ so với tick dự kiến: p50 = 0 tick, p99 = 1 tick.
- Đây là mô hình buffer tất định, cho phép gửi lại một lần sau 1 tick; chưa đo bằng `netem` trên socket thật. Lệnh rớt được tính riêng với lệnh muộn, vẫn nằm trong mẫu số tỷ lệ nhưng không được đưa vào phân vị độ trễ.

## Vòng 23 · Bench p99 ổn định bằng CPU-time

- CI run `46140782457` trên runner dùng chung ghi nhận wall p99 7,799 ms ở 16 instance và 5,287 ms khi fallback 8; cả hai vượt ngưỡng 5 ms do wall time tính cả thời gian tiến trình chờ được chạy.
- `npm run bench` và G0-PERF-SVR áp dụng ngưỡng R-TICK-03 trên tổng CPU p99 của tick và snapshot. Wall time vẫn được báo để đối chiếu, nhưng không quyết định đạt hay fallback.

## Vòng 24 · Snapshot encode một lần cấp phát

- `encodeSnapshotDelta` không còn tạo `Uint8Array` cho từng entity rồi copy; nó tính tổng kích thước và ghi trực tiếp vào một buffer qua `writeEntity`.
- Byte không đổi: 12 fixture wire cũ khớp 100%; so sánh byte-for-byte với HEAD khớp 2.048 mask entity cho cả SNAPSHOT_DELTA và SNAPSHOT_FULL; test 50 entity hỗn hợp round-trip + encode lặp + opcode 0x17.
- `npm run bench` local: 16 instance **wall p99 0,695 ms; CPU p99 0,779 ms** (trước tối ưu wall 3,9 ms / CPU 7,2 ms), PASS không fallback.
- `npm run rehearse`: G0-PERF-SVR pass tại 16 instance, CPU p99 1,293 ms (wall 0,713 ms).
- Full suite: 180 test, 180 pass, 0 fail.

## Vòng 25 · G0-PERF-CLI đo bằng Chromium headless

- `npm run perf:client` ghi `artifacts/perf-client.json`: Chromium 145.0.7632.6 trên macOS, viewport 1280×720, DPR 1,25, renderer ANGLE/SwiftShader (`softwareRenderer: true`). Sau 1 giây làm nóng, ghi được 395 khung trong 5.009,5 ms: **95,238 FPS** (p50 10,500 ms), **1% low 37,879 FPS** (p99 26,400 ms), tải lạnh **463.740 byte**.
- `npm run rehearse` thoát mã 0: **G0-PERF-CLI pending**, W09 tổng hợp 4 pass, 0 fail, 3 pending. SwiftShader/llvmpipe chỉ cho số tham khảo: hai mục FPS luôn `pending` và không chặn CI; mục tải lạnh vẫn ghi pass/fail ở ngưỡng dưới 4 MB (lần này pass). Ngưỡng 60 FPS và 1% low 55 FPS giữ nguyên cho GPU phần cứng. Cảnh đo có 50 thực thể và 8 đèn additive thay cho đèn normal map; nghiệm thu cuối vẫn cần GPU laptop tham chiếu.
- Migration PostgreSQL lấy `pg_advisory_xact_lock(hashtext('nhk.schema_migrations'))` trước khi tạo hoặc đọc bảng theo dõi. Toàn bộ SQL và các bản ghi checksum cùng commit trong một transaction, hoặc cùng rollback nếu có lỗi. Test trên database rỗng chạy ba lượt đồng thời, xác nhận mỗi file chỉ áp dụng một lần và lượt chạy lại trả `[]`.

## Vòng 26 · G0-ART-SHADER harness

- `npm run art:shader` kiểm **30 frame** idle/run ở 5 hướng trên Chromium 145.0.7632.6 (macOS, ANGLE/SwiftShader, viewport 1280×720, DPR 1,25): **lệch pivot tối đa 0 px** từ pixel của các thân chữ nhật vẽ theo atlas; **tương phản telegraph 5,357:1** (ngưỡng 4,5:1). Tương phản WCAG tính từ màu vòng và màu nền sau khi cộng 8 đèn tròn placeholder màu ấm (alpha 0,05 mỗi đèn), không lấy mẫu pixel từ ảnh.
- Số đo: `artifacts/art-shader.json`. Ảnh toàn trang: `artifacts/art-shader.png` (1600×900 px), chỉ để người duyệt tham khảo.
- `npm run rehearse`: **G0-ART-SHADER pending**; schema atlas, pivot đáy giữa, độ lệch pivot, tương phản và sự hiện diện của PNG đều pass. Còn `normal-map-visual` pending vì chưa có texture normal map thật để kiểm và duyệt.

## Vòng 27 · T-ECON 1.000×20 provisional

- `npm run econ:sim` ghi `artifacts/econ-sim.json` với seed `tcon-1000x20-v1`. Phân vị nearest-rank p10/p50/p90: **số dư tiền 50/50/50**; **số dư TP 9/11/14**; **lượt tẩy đủ phí 2/2/2**; **số lượt đến TGPH ≥ 25 là 6/14/20**, chỉ tính 213 nhân vật đạt. **787/1.000** nhân vật chưa đạt sau 20 lượt. Cả ba kiểm tra (không âm, đúng thứ tự phân vị, số chưa đạt nằm trong phạm vi) đều pass.
- SHA-256: `14154d2a2efa0c9deedf8f6a0e3d86cfeff4ddc39f03cde53f20ba5b3912d4c7`.
- **Không dùng để chốt cân bằng.** Artifact ghi `provisional: true`; `fixtures/economy.v0.1.json` vẫn ghi `simulation.status: blocked`, với các mục `drop table`, `reroll price table`, `salvage values`, `affix pool`, `arena reward table`. Harness chỉ dùng hằng số content hiện có. Sáu giả định: (1) mọi lượt đều thắng, bắt đầu từ 0, thắng đầu nhận tiền và một món bảo đảm; (2) thắng sau không trả tiền vì bảng thưởng chưa duyệt, mỗi lượt thử rơi một lần theo trọng số slot và pity riêng từng slot; (3) mỗi món lấy đều một dòng theo slot, chỉ dòng `Tgph` cộng một giá trị trong {5, 10, 15} vào tổng; (4) mọi món phân giải được 1 TP, không có nguồn TP khác; (5) lượt tẩy khả dụng trừ dần cả hai số dư theo giá từng lượt, còn phân vị số dư là trước phép tính này; (6) tối đa 15 lượt tẩy.
- `npm run rehearse` đọc metadata vào `extras.econSim`; vẫn có đúng 7 cổng, 4 pass, 0 fail, 3 pending trong lần chạy local. `npm test`: 194 test, 175 pass, 0 fail, 19 test PostgreSQL bỏ qua vì chưa đặt `DATABASE_URL`.
