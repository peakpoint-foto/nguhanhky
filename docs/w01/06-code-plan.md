# W01 · Kế hoạch code nền tảng

**Trạng thái:** đang triển khai · **Người viết:** DeepSeek V4.1 Flash · **Ngày:** 28/11/2026

## 0. Mục tiêu

Dựng monorepo chạy được trên clean checkout: fixture là hợp đồng, rules là hàm thuần, server có trace combat tối thiểu, client có placeholder, CI có Postgres 16. Không cần build step.

## 1. Acceptance criteria

| # | Tiêu chí | Cách kiểm |
| ---: | --- | --- |
| 1 | `npm test` chạy fixture integrity + rule tests | output thật |
| 2 | Damage C8 khớp 48/61/135/148 và biên 99/100/101 | `tests/rules.test.ts` |
| 3 | Nhịp 13/19, Bài A 159/174, hitstun/TGPH | `tests/rules.test.ts` |
| 4 | Regen t=200, +60, bình 60 tick, refresh | `tests/rules.test.ts` |
| 5 | 5 cặp liên kết, Dòng ẩn 2, 36% | `tests/rules.test.ts` |
| 6 | Stats clamp/caps, thể lực | `tests/rules.test.ts` |
| 7 | Độ bền, tiến trình, giá tẩy, pity, khóa | `tests/rules.test.ts` |
| 8 | Manifest 1.2.0, phaseFrames, chọn frame, hướng | `tests/manifest.test.ts` |
| 9 | PCG32 cùng seed → cùng hash; Bài A/B trace | `tests/replay.test.ts` |
| 10 | Placeholder dùng palette đã duyệt | `tests/client-placeholder.test.ts` |
| 11 | CI GitHub Actions + Postgres 16 + schema | `.github/workflows/ci.yml`, `db/schema.sql` |
| 12 | Clean checkout không cần cài dependency | Node 24+ chạy TS trực tiếp |
| 13 | W02 slice: full bag → pending, retry, takeover, claim once | `tests/ledger.test.ts` |
| 14 | W03 slice: 11 WU/tick, BLOCKED/LOW_OBS, sliding, bounds | `tests/world.test.ts` |
| 15 | Wire codec: encode/decode 14 packet khớp byte fixture | `tests/codec.test.ts` |
| 16 | Combat FSM: basic 48, Trảm 140/60 chill, dash 240 WU | `tests/combat.test.ts` |
| 17 | Gateway `ws`: 2 client, move, hit dummy, reject cast | `tests/gateway.test.ts` |
| 18 | Postgres claim: idempotent, takeover, conflict, revision, config, reconcile | `tests/postgres-ownership.test.ts` |
| 22 | Postgres concurrent claim: hai kết nối, coin một lần | `tests/postgres-ownership.test.ts` |
| 24 | Reroll rule: preview loại type hiện tại, giá theo lượt, roll deterministic | `tests/reroll.test.ts` |
| 25 | Reroll/repair RPC: apply, retry replay, NOT_ENOUGH_FUNDS, REVISION_MISMATCH, repair free/paid | `tests/postgres-rpc.test.ts` |
| 26 | Reroll giữ cân sổ ledger: grant 10/100 → 9/80, balanced | `tests/postgres-rpc.test.ts` |
| 27 | Atlas: 5 facing, idle/run timing, validator bắt pivot sai và facing thiếu | `tests/atlas.test.ts` |
| 28 | Gateway item RPC E2E qua WebSocket + PG: preview→apply→retry→repair→thiếu tiền→revision cũ→chưa bind | `tests/gateway-item-rpc.test.ts` |
| 29 | Replay Bài B: timeline fixture, hitstun, seed PCG32, hash vàng; T-DMG 48/61/135/148 + 48/140/240 | `tests/tdmg-replay.test.ts` |
| 30 | Client item RPC: gửi 4 packet, revision, seq lệch, payload hỏng, format | `tests/client-item-rpc.test.ts` |
| 31 | Browser E2E: Chromium headless, phím R/T/Y/U, `#item-status`, DB sau apply | `tests/e2e/browser-item-rpc.test.ts` |
| 32 | T-ECON: giá/phí theo fixture, retry không trừ hai lần, fail không debit, reconcile + hash | `tests/econ.test.ts` |
| 33 | Perf: percentiles, bench 16 instance, regression guard | `tests/perf.test.ts`, `tools/qa/bench.ts` |
| 34 | Arena: preset/hidden/elite, cả hai chết → LOST, claim một lần, control sạch | `tests/arena.test.ts` |
| 35 | Drop: hằng số fixture, pity 2 trượt, cap 3, cách ly slot, PCG32 48–52%, nối Ledger | `tests/drop.test.ts` |
| 36 | Drop PG: guarantee, replay, claim vào bag/pending, cap, quest clamp | `tests/postgres-drop.test.ts` |
| 37 | Arena PG: one RUNNING, WON claim cùng transaction, replay, LOST/control/abandon, ownership | `tests/postgres-arena.test.ts` |
| 38 | Inventory controller: query, claimAll revision, drop requestId, quest, summary/lỗi | `tests/client-inventory.test.ts` |
| 39 | Inventory E2E: I/C/D/Q với PG thật, item vào bag, quest completed, pity reset | `tests/e2e/browser-inventory.test.ts` |
| 40 | Arena scenarios PG: first-win-once, pity win sau, claim sống qua abandon sweep | `tests/postgres-arena.test.ts` |
| 41 | Inventory edges: nhiều claim, lỗi claim/drop, summary rỗng, E2E lỗi attempts | `tests/client-inventory.test.ts` |
| 42 | W09 flow: arena→claim→inventory, fixture WON, ledger 50 coin, pity rỗng | `tests/arena-flow.test.ts` |
| 43 | W09 rehearsal: 7 gate record, combat/sec pass, pending rõ, JSON | `tests/w09-rehearsal.test.ts` |
| 44 | NET-FEEL: deterministic buffer, ratio, hash | tests/net-input-buffer.test.ts |
| 45 | Snapshot encode: 50 entity hỗn hợp round-trip, byte ổn định, SNAPSHOT_FULL 0x17 | `tests/codec.test.ts` |
| 46 | G0-ART-SHADER: pivot drift = 0, tương phản WCAG ≥ 4.5:1 dưới 8 đèn additive, ảnh PNG; normal map vẫn pending | `tests/art-metrics.test.ts`, `tests/w09-rehearsal.test.ts`, `npm run art:shader` |
| 47 | T-ECON provisional: 1.000×20 tất định, phân vị và kiểm cứng, ghi JSON trước W09 mà không đổi trạng thái 7 cổng | `tests/econ-sim.test.ts`, `npm run econ:sim` |
| 19 | AI/leash/spawn/AOI: chase, leash, credit cách ly, instance limit | `tests/instance.test.ts` |
| 20 | Client render-plan: iso round-trip, center self, phase fields | `tests/client-render-plan.test.ts` |
| 21 | Vitals: regen, potion, refresh, reject, safe zone, cancel at 360 | `tests/vitals.test.ts` |
| 23 | Gateway + vitals: regen 100→107 sau 160 tick | `tests/gateway.test.ts` |

## 2. Kiến trúc

```
packages/shared/src/content/      một nguồn số, configVersion content-0.1.0
packages/shared/src/rules/        hàm thuần: damage, attack, regen, links, stats,
                                  durability, progress, economy, lock
packages/shared/src/contracts/    manifest schema + validate + chọn frame
packages/shared/src/rng/          PCG32 seed 64-bit
packages/server/src/              trace Bài A/B, replay seed, ledger in-memory
                                  (session, arena, claim, pity, operations),
                                  world tick 20 TPS, movement/collision/AOI cơ bản
packages/client/src/              placeholder hình học + palette
tools/qa/verify-fixtures.mjs      kiểm JSON, hash, ruleId, byte fixture
tests/                            node:test, không dependency
db/schema.sql                     Postgres 16 tối thiểu
.github/workflows/ci.yml          test + schema + smoke
```

## 3. Quyết định kỹ thuật

- **Không build step**: Node 24+ strip TypeScript. Cấm enum/namespace/parameter property.
- **Không dependency runtime**: dùng `node:test`, `node:assert`, `node:crypto`.
- **Import tương đối có đuôi `.ts`** để Node ESM phân giải trực tiếp.
- **Content là một object** `CONTENT` + `CONFIG_VERSION`; rules không đọc fixture.
- **Fixture là hợp đồng**: test đọc JSON và so với rules.
- **PCG32** dùng BigInt, seed chuỗi băm FNV-1a 64-bit nếu không phải số.
- **DB** dùng Postgres 16; `pity_counters` theo món; `ledger_entries` append-only.

## 4. Map test → fixture

| Test | Fixture |
| --- | --- |
| `damage C8` | `damage.v0.1.json` |
| `attack speed/Bài A` | `attack-timing.v0.2.json` |
| `regen/potion` | `regen.v0.1.json` |
| `links` | `links.v0.2.json` |
| `stats` | `stats.v0.1.json` |
| `durability` | `durability.v0.1.json` |
| `progress` | `progress.v0.1.json` |
| `economy` | `economy.v0.1.json`, `reroll.v0.1.json` |
| `lock` | `lock.v0.1.json` |
| `manifest` | `manifest.v0.1.json` |
| `replay` | `determinism.v0.1.json` |

## 5. Trạng thái

| Hạng mục | Trạng thái |
| --- | --- |
| Content + configVersion | xong |
| Rules damage/attack/regen/links/stats/durability/progress/economy/lock | xong |
| Manifest validator + chọn frame | xong |
| PCG32 + replay | xong |
| Trace Bài A/B | xong |
| Placeholder client | xong |
| DB schema | xong |
| CI | xong |
| Wire codec 0x0201 | xong: 14 packet, khớp byte fixture |
| Combat FSM/hitbox | xong: basic/Trảm/Khinh Công, hitstun, safe zone |
| WebSocket gateway | xong: 2 client, move, cast, snapshot, action result |
| Postgres adapter + migration | xong: `pg`, `schema_migrations`, T-OWN claim/retry/takeover trên PG18 |
| Ledger RPC tẩy/sửa | xong: preview, apply, phí TP+coin, retry idempotent, REVISION/CONFIG/FUNDS |
| Gateway item RPC | xong: opcode 0x05–0x08, `ITEM_RESULT` 0x18 + ACTION_RESULT, hàng đợi tuần tự, binding nhân vật |
| Replay Bài B + T-DMG | xong: 13/10 cửa sổ, hitstun 0 lệch, hash vàng PCG32, 48/140/240 khớp fixture |
| T-ECON ledger/PG | xong: giá tẩy, phí sửa, chống trừ hai lần, không trừ khi fail, reconcile + hash vàng |
| T-ECON sim 1.000×20 | có harness provisional, chạy trong CI trước rehearsal; fixture simulation vẫn `blocked`, chưa nghiệm thu cân bằng |
| Benchmark p99 | xong: 16×256 entity, ngưỡng 5 ms theo CPU p99 của tick+snapshot, fallback 8 tự động; vẫn báo wall time |
| Snapshot encode | xong: một lần cấp phát, byte-identical, wall p99 0,695 ms / CPU 0,779 ms ở 16 instance |
| ArenaSystem W08 | xong: preset fast/heavy 53/67, elite 60, stage 600 HP, outcome/claim/first-win |
| DropSystem | xong: pity theo slot, 2 trượt bảo đảm, tối đa 3 lần/món, PCG32 loot nối Ledger claim |
| Drop pipeline PG | xong: attempt→claim→inventory, replay idempotent, full bag pending, quest_progress |
| Arena lifecycle PG | xong: one RUNNING, finish một lần, claim cùng transaction, replay/abandon |
| Inventory/quest UI | xong: panel I/C/D/Q, API PG inventory/claim/drop/quest, browser E2E |
| W09 flow | xong: arena RUNNING → WON → claim → bag, đối chiếu fixture + ledger |
| W09 rehearsal | 7 cổng, record JSON + CI; G0-PERF-CLI đo FPS/1% low/byte truyền trước rehearsal. Renderer phần mềm chỉ cho số tham khảo; GPU phần cứng vẫn áp dụng ngưỡng |
| NET-FEEL model | xong: 1000 lệnh, RTT 80±15ms, loss 1%, PCG32, ratio ≥98% |
| Client PixiJS skeleton | xong: Vite build, WebSocket, render-plan, click move, cast 1/2/3 |
| Client item RPC | xong: phím R/T/Y/U + nút, `?item=`, ITEM_RESULT/ACTION_RESULT, giữ revision |
| Browser E2E | xong: Chromium + gateway + PG thật, R/T/Y/U, assert DB sau tẩy/sửa |
| Atlas frame/pivot | xong: 5 hướng S/SW/W/NW/N, idle 2 frame 24 tick, run 4 frame 2 tick, validator |
| G0-ART-SHADER | CI đo pivot và tương phản telegraph với đèn placeholder trước W09, ghi JSON + PNG; cần texture normal map thật và người duyệt |
| Art pilot spec | xong rubric + protocol; ảnh concept chặn do credit ảnh hết |
| Ledger/RPC in-memory (W02 slice) | xong: session, arena, claim, pity, operations |
| Postgres adapter | W05 |
| Thưởng các lần thắng sau | placeholder 0; drop/pity W08 |
| `traceDigest` adjudication | placeholder HMAC(runId:sequence); thay bằng hash trace thật ở W04/W08 |
| World tick/movement/collision | xong cơ bản |
| AI/leash/spawn/AOI/instance | xong: aggro, leash 512, spawn ID, AOI 768, credit theo instance |
| Vitals tick | xong: regen t+160/+60, bình 60 tick, refresh, safe zone, chết xóa buff |
| Vitals trong gateway | xong: sync HP/mana mỗi tick, regen sau 160 tick |

## 6. Lệnh kiểm

```bash
npm test
~/harness/gates/verify.sh .
```

## 7. Ghi chú phối hợp

- Bên viết: DeepSeek V4.1 Flash (trực tiếp, không qua worker khác).
- Bên verify: subagent `verifier` (Sonnet 5.5), khác họ model.
- Gate: `~/harness/gates/verify.sh .`.
- Nếu gate fail 2 lần hoặc chạm schema/migration, escalate L2 và dùng `verifier_strong`.
