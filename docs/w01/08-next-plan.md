# Kế hoạch tiếp theo · W04–W06

**Trạng thái:** brainstorming để dev duyệt · **Ngày:** 28/11/2026 · **Nền:** W01 PASS, W02/W03 lát cắt

## 0. Hiện trạng thật

| Có | Chưa có |
| --- | --- |
| 80 test, gate PASS, clean clone PASS | Client render thật, WebSocket, snapshot/reconciliation |
| Rules thuần: damage, attack, regen, links, stats, durability, progress, economy, lock | Combat FSM/hitbox, AI/leash, spawn/AOI |
| Manifest validator, PCG32, trace Bài A/B | Postgres adapter, migration, T-OWN trên PG16 |
| Ledger in-memory: session, arena, claim, pity, entries | Ledger RPC thật, phí tẩy/sửa, preview/apply |
| World tick/movement/collision cơ bản | Telegraph, animation phase, VFX |
| DB schema + smoke PG18 | Benchmark 16 instance, 8 đèn, DPR 1.25 |
| CI GitHub Actions | CI chưa chạy thật trên Postgres 16 |

**Điểm chưa chín:** trace Bài A/B là mô phỏng, chưa phải combat thật; adjudication `traceDigest` còn placeholder; DB mới là schema, chưa có adapter; client mới là placeholder hình học.

## 1. Ba phương án thứ tự

| Phương án | Nội dung | Ưu | Nhược |
| --- | --- | --- | --- |
| A. Combat-first | Làm combat FSM + hitbox + world + net + client trước; DB sau | Chứng minh vòng chơi, G0-NET-FEEL/COMBAT-DET sớm | G2 — cổng cứng — đến muộn; rủi ro nhân/mất đồ kéo dài |
| B. Ownership-first | Postgres adapter + migration + crash/retry + claim trước; combat sau | Hạ rủi ro G2, có T-OWN thật | Game vẫn chưa chơi được; netcode/art dồn cuối |
| C. Dual-track (khuyến nghị) | Track combat/net + Track DB/ownership song song; art/content chạy nền | Cân bằng rủi ro G0 và G2; mỗi tuần có tích hợp | Cần kỷ luật chia việc, tránh hai track giẫm chân |
| D. Renderer-first | PixiJS scene + camera + manifest + telegraph trước; combat sau | Có phản hồi hình ảnh, mở G0-PERF-CLI sớm | Chưa có gameplay; netcode vẫn là ẩn số lớn |
| E. Content-first | Hoàn tất affix/drop/preset/T-ECON trước | Nội dung Alpha đầy đủ, dễ test | Không giảm rủi ro G0/G2; dễ tối ưu số khi chưa có combat thật |

**Khuyến nghị C.** Lý do: G2 là cổng không được vượt; combat/net là phần bất định lớn nhất; art là đường găng không do agent gánh. Ba việc này độc lập đủ để chạy song song.

**Lưu ý lịch:** 3 sprint dưới đây là ước tính theo năng lực hiện tại (5–6 tuần), dài hơn 3 tuần W04–W06 trong kế hoạch gốc. Nếu cần bám 16 tuần, cắt track D/E, dùng placeholder nhiều hơn và chỉ giữ track A/B.

## 2. Workstream

| Track | Phạm vi | Phụ thuộc | Bằng chứng |
| --- | --- | --- | --- |
| A. Combat/net | Tick 20 TPS, FSM Kiếm/Thủy/Khinh Công, hitbox, hitstun, snapshot, prediction, reconnect | World cơ bản, wire | T-DMG, T-TICK, replay, G0-NET-FEEL |
| B. DB/ownership | Postgres adapter, migration, session/lease, claim/retry, crash test, đối soát | Schema, ledger in-memory | T-OWN, T-ARENA, G2 |
| C. Client/renderer | PixiJS scene, camera, placeholder, manifest, telegraph, animation phase | Manifest, wire | G0-PERF-CLI, G0-ART-SHADER |
| D. Rules/content | T-LINK/T-DUR/T-REGEN/T-EXP, RPC preview/apply, phí, Elite/VFX | Rules, content | T-*, G2 |
| E. Art pipeline | Khung 5 hướng, palette, hậu kỳ, CI asset | Dev/Gemini | 3/3 nhận nhân vật, pivot ≤1 px |

## 3. Lịch 3 sprint

### Sprint 1 · W04a (tuần 1–2)

| Việc | Track | Định nghĩa xong |
| --- | --- | --- |
| Postgres adapter + migration | B | `pg` + transaction, `SELECT FOR UPDATE`; T-OWN full bag/claim/retry/takeover trên PG16 |
| Combat FSM + hitbox | A | Basic 3/1/rest, Trảm 10/2/4, Khinh Công 5 tick; một mục tiêu một cú trúng; safe zone |
| Wire serializer | A | Encode/decode 14 gói khớp byte fixture; snapshot bitmask; 0x0201 phase fields |
| Client placeholder | C | Vite + PixiJS, camera, input, WebSocket, render 2 client |
| Art pilot | E | Idle/run 5 hướng, 1 đòn 3 pha, pivot ≤1 px |

**Cổng sprint:** 2 client thấy nhau, đánh thường/Trảm trúng, replay cùng seed cùng hash; T-OWN core xanh trên PG16.

### Sprint 2 · W04b–W05 (tuần 3–4)

| Việc | Track | Định nghĩa xong |
| --- | --- | --- |
| Snapshot delta/full + prediction/reconciliation | A | 80 ms RTT, jitter ±15, 1% loss; hiệu chỉnh 2/48 WU; reconnect giữa pha |
| Telegraph + animation phase | C | WINDUP/ACTIVE/RECOVERY/HITSTUN/DASH; telegraph đọc được; 60 FPS placeholder |
| Ledger RPC: preview/apply, phí, claim, pending | B | requestId/revision/configVersion; preview khớp commit; phí không âm |
| T-LINK/T-DUR/T-REGEN/T-EXP | D | Link tắt ở bền 0, bật lại khi sửa; bình 60 tick; EXP 1.280 |
| Elite + preset + T-ARENA | B/D | WON/LOST/ABANDONED, claim một lần, control không thưởng |

**Cổng sprint:** G0-NET-FEEL/COMBAT-DET dry run; T-OWN/T-ARENA xanh trên PG16; 2 build A/B có khác biệt đo được.

### Sprint 3 · W06 (tuần 5–6)

| Việc | Track | Định nghĩa xong |
| --- | --- | --- |
| Benchmark 16 instance, 8 đèn, DPR 1.25, cache lạnh | A/C | p99 tick <5 ms; 60 FPS, 1% low ≥55; tải lạnh <4 MB |
| Chạy 7 cổng G0 | A/B/C | Cùng một build ứng viên; lưu số đo + replay |
| Quyết định normal/instance | Dev | Giữ/tắt Normal Map; 16 hay 8 instance |
| Đối soát + restore | B | Không lệch số dư, không nhân/mất đồ; diễn tập restore |

**Cổng ra:** G0 xanh trên build tích hợp; G2 xanh trên kịch bản sở hữu; nếu đỏ, dời W07 và tiếp tục rules/ledger độc lập.

## 4. Quyết định kỹ thuật đề xuất

| Việc | Đề xuất | Lý do |
| --- | --- | --- |
| WebSocket server | `ws` trước, benchmark; nếu p99 không đạt mới đổi `uWebSockets.js` | Ít ma sát native; đổi sau nếu số đo bắt buộc |
| Client | PixiJS 8 + Vite | Đúng spec, placeholder nhanh |
| DB | `pg` + SQL migration tay, không ORM | Kiểm soát transaction/khóa |
| Test | Node test runner + PG16 integration | Không thêm framework |
| Typecheck | `tsc --noEmit` sau khi thêm devDependency | Node strip type không bắt lỗi type |
| Determinism | Fixed-point cho vị trí/va chạm; cấm float trong sim | Replay cùng hash |
| Trace | Thay `traceDigest` placeholder bằng hash trace thật | Adjudication có bằng chứng |

## 5. Rủi ro và cắt

| Rủi ro | Dấu hiệu | Cắt |
| --- | --- | --- |
| Float làm lệch replay | Hai lần chạy khác hash | Fixed-point, stable sort, cấm `Math.hypot` |
| Postgres transaction sai | Claim lặp, lệch số dư | Test crash/retry trên PG16; khóa hàng + unique |
| Netcode quá tham | Prediction/reconciliation trượt | Chỉ interpolation trước; prediction sau |
| Client/art chậm | Không có scene thật | Placeholder hình học; art thật sau |
| G0 không đo được | Không có máy/mạng chuẩn | Chốt profile trước sprint 3 |
| Scope creep W07 | Làm quest/arena trước G0 | Khóa W07 tới khi G0/G2 xanh |

## 6. Nên dừng

- Không thêm test chỉ đọc fixture; chuyển sang integration test.
- Không mở rộng ledger in-memory; Postgres là đích.
- Không chạy verifier minor liên tục trước vertical slice; freeze W01.
- Không làm nội dung W07 khi G0/G2 chưa xanh.

## 7. Năm việc làm ngay

1. **Postgres adapter + migration** + T-OWN trên PG16.
2. **Combat FSM/hitbox** cho basic/Trảm/Khinh Công.
3. **Wire serializer** khớp byte fixture.
4. **Client placeholder** PixiJS + WebSocket + 2 client.
5. **Art pilot** idle/run 5 hướng + frame/pivot.

## 8. Điều kiện bắt đầu W04

- T-OWN core xanh trên PG16.
- Combat FSM basic/Trảm/Khinh Công có test.
- Serializer khớp byte fixture.
- Tick 2 player + 1 mob tất định.
- Client placeholder kết nối được.
