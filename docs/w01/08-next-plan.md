# Kế hoạch tiếp theo · W04–W09

**Trạng thái:** brainstorming đã hợp nhất planner + critic · **Ngày:** 28/11/2026
**Kết luận:** đi **P1 Combat/net trước + làn B DB/ownership cố định**. W03 chưa bàn giao đủ; G0 không được cam kết ở W06 nếu thiếu số đo; G2 chỉ ký ở W10, W09 là diễn tập.

## 0. Ba điều phải nói thẳng

1. **Trace hiện tại đang tính đáp án, chưa quan sát trận đánh.** `runBaiA`/`runBaiB` sinh lịch từ damage và hit count; `runTraceDigest` ký `runId:sequence`. Test xanh không chứng minh windup bị ngắt, reconnect giữa pha hay hai instance không lẫn credit.
2. **W03 còn nợ AI, leash, spawn ID, AOI và cách ly instance.** `world.ts` mới có movement/collision. Không được coi W03 đã bàn giao.
3. **Hai cổng G0 phụ thuộc người:** `G0-ART-SHADER` cần sprite + normal map thật; `G0-PLAYTEST` cần 8–12 người. Đây là đường găng thật, không phải code.

## 1. Hiện trạng

| Có | Chưa có / chưa chứng minh |
| --- | --- |
| 80 test, gate PASS, clean clone PASS | Combat FSM/hitbox, AI/leash/spawn/AOI, socket thật |
| Rules thuần, manifest, PCG32, trace mô phỏng | Trace từ world thật; adjudication từ trạng thái kết thúc |
| Ledger in-memory: session, arena, claim, pity, entries | Postgres adapter, migration, T-OWN trên PG16 |
| DB schema + smoke PG18 | CI chưa chạy thật PG16; transaction chưa bơm lỗi |
| World tick/movement/collision cơ bản | Instance isolation, spawn trùng, kill credit |
| Client placeholder màu/hình học | PixiJS scene, camera, telegraph, normal map, FPS |
| CI GitHub Actions | Benchmark 16 instance, 8 đèn, DPR 1.25, cache lạnh |

## 2. Workstream

| WS | Phạm vi | Reviewer độc lập | Nhánh |
| --- | --- | --- | --- |
| A. Combat/net | Nợ W03, FSM, hitbox, wire codec, gateway, snapshot/AOI, instance | verifier; opus khi chạm SEC-AUTH | `w04/combat-net` |
| B. DB/ownership | `pg`, migration, lease/takeover, claim/pending, T-OWN bơm lỗi, đối soát | **opus** (migration/ownership) | `w04/db-own` |
| C. Rules/content | Nối rules vào runtime, T-LINK/DUR/REGEN/EXP/REROLL/LOCK, RPC schema, Bài B | verifier; opus khi chạm phí/thưởng | `w04/rules` |
| D. Client/renderer | Vite + Pixi, iso 96×48, prediction/reconciliation, telegraph, normal map, HUD | verifier khác họ | `w04/client` |
| E. Bench/G0 | Bot headless, soak, netem, FPS/cold-load, báo cáo cổng | verifier | `w04/bench` |
| Art (người) | Sprite 5 hướng, normal, tile, Elite, VFX | dev | ngoài agent |

## 3. Phụ thuộc

```
wire codec (shared, ngày 1–2) ─► A gateway ─► D prediction ─► E NET-FEEL ─► G0
        │                         └► E bot/soak (PERF-SVR)
        └► D render skeleton

B pg adapter ─► B T-OWN ─► W08 arena thật ─► W09 diễn tập G2 ─► W10 ký G2
C rules runtime ─► A gắn entity (W05) ─► W07 tuyến ─► W09 Thợ rèn
Art ─► D normal shader ─► G0-ART-SHADER
```

- **Song song được:** B và C với A/D.
- **Làm trước:** wire codec trong `shared`, dùng chung server/client/bot.
- **Điểm ghép bắt buộc:** cuối W05 (rules vào entity) và W08 (arena + ledger + combat thật).

## 4. Hai tuần tới — “làm cho lát cắt thất bại”

### Tuần 1 — một đòn thật, một giao dịch thật

| Việc | Bằng chứng cuối tuần |
| --- | --- |
| Hoàn tất spawn/instance + AI/leash tối thiểu | Replay 2 instance cùng seed: hash trạng thái bằng nhau, không lẫn entity/credit |
| Nối trình duyệt → socket → tick → snapshot → frame | Clip + log cùng `castId`, chỉ ra frame gây damage |
| Replay ngắt windup | Windup bị ngắt không gây damage; đối chiếu đáp án cũ |
| Migration + lease/takeover + claim tối thiểu trên PG16 | Log phiên bản DB, commit, retry, đối soát; 2 kết nối thật |
| Chốt máy tham chiếu, người duyệt, lịch playtest | Tên máy, GPU, browser, DPR, danh sách người |

### Tuần 2 — chủ động phá

| Ca phá | Kỳ vọng |
| --- | --- |
| Reconnect giữa windup/active/recovery | Không hiển thị active lần hai; HP và frame khớp server |
| Hai đòn đồng thời | Phân xử `(attacker ASC, target ASC)`; một mục tiêu một cú trúng mỗi cast |
| Dash gặp vật cản | Dừng ở điểm hợp lệ cuối; không xuyên BLOCKED/LOW_OBS |
| Hai instance trùng spawn | Không lẫn entity/kill credit |
| Mạng sạch + 80 ms RTT, ±15 ms, 1% loss | Buffer thực thi >98% trên nhóm lệnh hợp lệ; báo riêng input muộn |
| Claim sau restart + takeover | Một item, một biến động số dư, một kết quả request |
| A/B từ input thật | Nếu lệch bản tính, mang **tick đầu tiên phân kỳ** cho dev quyết D-14, không sửa fixture theo output |

## 5. Milestone

### W04 · Combat headless, wire, pg adapter

| # | Tiêu chí | WS |
| --- | --- | --- |
| 1 | AI/leash/spawn ID: 2 instance cùng seed không lẫn entity/credit | A |
| 2 | FSM basic 3/1/rest, Trảm 10/2/4, Khinh Công 5×48 WU; one-hit-per-cast; đòn đồng thời; windup ngắt không phát | A |
| 3 | Codec khớp byte `wire.v0.2.json`; fuzz 10k gói sai bị từ chối 100% | A |
| 4 | Gateway `ws`: buffer 3 tick, 25 msg/s, 32 lệnh; reconnect giữa windup nhận đúng snapshot | A |
| 5 | Contract test ledger chạy cả in-memory và `pg`; lease/takeover trên pg | B |
| 6 | Migration `0001_init.sql` có checksum, chạy lại idempotent | B |
| 7 | Replay Bài B ra file cho dev duyệt D-14 | C |
| 8 | Client mở trang, vẽ map iso + entity từ WS (chưa prediction) | D |
| 9 | CI chặn PR sửa `tests/`, `fixtures/`, `content/`, `migrations/` thiếu nhãn duyệt | E |

### W05 · Rules vào runtime, renderer thật, prediction

| # | Tiêu chí | WS |
| --- | --- | --- |
| 1 | T-LINK/T-DUR/T-REGEN/T-EXP ở world sim; link tắt ở bền 0 trong 1 tick, bật lại khi sửa | C |
| 2 | JSON schema từng op RPC; preview sai revision trả đúng mã trong bộ 13 | C/B |
| 3 | RPC/claim/pending trên pg; T-OWN đêm v1: túi đầy, retry, cùng ID khác payload, tranh ô | B |
| 4 | Prediction/reconciliation (2/48 WU), interpolation, animation phase từ manifest 1.2.0 | D |
| 5 | Telegraph + Elite trên tile thật; prototype normal map | D |
| 6 | Netem 80 ms/±15/1%; log 3 mốc input → hình ảnh → server | E |
| 7 | Soak 10 socket + 40 bot 5 phút: p99 tick, GC, RSS | E |
| 8 | Mutation Stryker đêm trên rules/ledger; báo mutant sống | C |

### W06 · Cổng G0

| # | Tiêu chí | WS |
| --- | --- | --- |
| 1 | Một build hash cố định; 7 cổng; log CPU/GPU/OS/browser/DPR | E |
| 2 | PERF-SVR: 2 bài soak 30 phút; p99 <5 ms, 0 GC >5 ms, RSS <5% | E |
| 3 | PERF-CLI: 50 entity, 8 đèn, DPR 1.25; ≥60 FPS, 1% low ≥55; tải lạnh <4 MB | E/D |
| 4 | Benchmark 16 instance; chốt 16 hay 8×2; chốt normal map | E |
| 5 | Bơm lỗi `pg_terminate_backend` giữa transaction; đối soát 0 lệch | B |
| 6 | Báo cáo `docs/w06/g0-report.md`; dev ký | dev |

### W07–W09 · Tuyến thật, cửa ải, trang bị + diễn tập G2

| Tuần | Đầu ra |
| --- | --- |
| W07 | Đăng nhập/tạo nhân vật; Thành, sân tập, Ngoại Thành, Khe Đá, Elite, quest, Bí Kíp, HUD, điểm tiềm năng, chết/hồi sinh; replay 1.280 EXP; reconnect giữ cấp/điểm |
| W08 | Instance riêng, 2 preset, đối chứng/có thưởng; T-ARENA qua đường thật; `traceDigest` = hash trace thật; so sánh tài sản trước/sau |
| W09 | Túi 24, kho chờ, Bát Quái, tooltip, sửa/tẩy/phân giải; T-REROLL/T-LOCK; preview cũ sau takeover bị từ chối; **diễn tập G2** đủ 7 ca W10, đối soát 0 lệch, mutation ≥80% |

## 6. Quyết định kỹ thuật đề xuất

| Mã | Quyết định | Đề xuất | Ghi chú |
| --- | --- | --- | --- |
| D-24 | Dependency | Server runtime: `ws`, `pg`; devDeps: `vite`, `pixi.js`, `fast-check`, Stryker, Playwright; commit lockfile | Phá luật “0 dependency” của W01; cần dev duyệt |
| D-25 | WebSocket | `ws` 8.x, binary, tắt `perMessageDeflate`, subprotocol `nhk.v1.2` | uWS nhanh hơn nhưng native; đổi sau nếu p99 buộc |
| D-26 | Renderer | PixiJS v8 + Vite; normal map shader riêng | Pixi không có lighting sẵn |
| D-27 | DB | `pg` + `db/migrations/NNNN_*.sql` + `schema_migrations` checksum | Không ORM |
| D-28 | Test | `node:test`; `fast-check` seed PCG32; Stryker đêm; Playwright cho PERF-CLI | Thử Stryker với strip-types ở W04 |
| D-29 | Netem | `tc netem` trên Linux/Docker + app shaper tất định | macOS không có netem |
| D-30 | Placeholder | Hình học sinh script, normal từ heightmap, atlas tự đóng, validator manifest 1.2.0 | Không chờ art |
| D-31 | Topology | 1 process gateway + N instance; `worker_threads` chỉ khi PERF-SVR đỏ | Chốt ở W06 |
| D-32 | Auth | scrypt + session token + lease như W02 | Trước W07 |

**Xung đột cần chốt:** `gates/verify.sh` dùng npm; repo đang npm workspaces. Nếu chuyển pnpm phải sửa gate hoặc thêm lock pnpm. Đề xuất giữ npm cho W04, ghi nợ pnpm.

## 7. Rủi ro và cắt

| Rủi ro | Dấu hiệu | Cắt |
| --- | --- | --- |
| Float làm lệch replay | Hai lần chạy khác hash | Fixed-point, stable sort, cấm `Math.hypot` trong sim |
| PG transaction sai | Claim lặp, lệch số dư | Khóa hàng + unique; test 2 kết nối, restart, `pg_terminate_backend` |
| Netcode quá tham | Prediction trượt | Chỉ interpolation trước; prediction sau |
| Không có art cho ART-SHADER | Cuối W05 chưa có sprite/normal | Asset có giấy phép; hoặc tắt normal theo `alphaOpenDecision` và cập nhật tiêu chí |
| Không đủ người PLAYTEST | Thứ Hai W06 chưa có danh sách | Chạy 3–4 người, ghi cổng đỏ một phần; đủ ở W07 |
| NET-FEEL đỏ | Hiệu chỉnh >48 WU hoặc buffer <98% | Dời W07; giữ B/C; cắt polish VFX |
| PERF-SVR đỏ | p99 >5 ms khi soak 5 phút | 8 instance/worker ×2; giảm tần suất snapshot |
| Stryker không hợp strip-types | Lỗi ngay W04 | Chuyển tạm JS khi chạy mutation hoặc thu hẹp phạm vi |
| Bài B chưa duyệt | D-14 mở cuối W04 | Không chặn G0; T-DMG Bài B đỏ có chủ đích |

## 8. Định nghĩa “đủ chín”

**Bắt đầu W04 được ngay:** phần độc lập Kiếm/socket/render và PG16. Không cần renderer hoàn chỉnh mới viết renderer.

**Nhận toàn bộ bàn giao W04:** W03 có bằng chứng 2 instance không lẫn entity/credit; AI/leash/spawn tối thiểu; wire, thứ tự tick, frame active/hitbox được duyệt; kịch bản reconnect và máy/mạng đo xác định.

**Mở G0:** dev ký **đủ 7 cổng trên cùng một build tích hợp**, kèm hash build/config, replay, log đo, cấu hình máy/mạng. `status: verified` trong fixture chỉ xác nhận đã truy nguồn yêu cầu, không xác nhận build đạt.

**G2:** chỉ ký ở W10. W09 là diễn tập đủ 7 ca, đối soát 0 lệch, mutation ≥80%.

## 9. Nên dừng

- Không thêm test chỉ đọc fixture; chuyển sang integration test.
- Không mở rộng ledger in-memory ngoài vai trò oracle.
- Không viết lại rules/runtime chỉ để chuẩn bị cho vấn đề hiệu năng chưa đo.
- Không làm quest/loot/UI W07–W09 trước G0/G2 xanh.
- Không dùng benchmark world rỗng để chốt trần instance.

## 10. Năm việc làm ngay

1. **Wire codec** `shared/protocol` khớp byte fixture.
2. **Postgres adapter + migration** + T-OWN tối thiểu trên PG16.
3. **Combat FSM/hitbox** basic/Trảm/Khinh Công + nối world tick.
4. **Client PixiJS** scene placeholder + WebSocket + 2 client.
5. **Art pilot** idle/run 5 hướng + frame/pivot; chốt máy/người playtest.
