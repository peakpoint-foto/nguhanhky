# W01 · Quyết định cần dev chốt

**Trạng thái:** chờ duyệt · **Cập nhật:** 28/11/2026 · **Quy tắc:** mỗi quyết định có một khuyến nghị; dev có thể chọn khác. Quyết định đã chốt ghi ngày và người chốt, sau đó không đổi nếu không có phiên bản mới.

## Cập nhật sau khi nhập Lõi v1.3 và Art 1.1

| Mã | Trạng thái | Nội dung |
| --- | --- | --- |
| D-00 | **đã duyệt phần lớn** | Gap spec được duyệt; Bài B đã soạn, chờ replay |
| D-01 | **đã chốt** | `schemaVersion: 1.2.0` |
| D-02 | **đã chốt** | +60 từ spawn/rời thành |
| D-03 | **đã chốt** | Cửa sổ 60 tick mới |
| D-04 | **đã chốt** | Công thức giá tẩy Q-22 |
| D-05 | **đã giải quyết** | 4/7 món/lần thử |
| D-06 | **đã chốt** | Pity theo món; `pity_counters(character_id, item_slot)` |
| D-07 | **đã giải quyết** | 96 WU cung + 24 WU quái = 120 WU |
| D-08 | **đã giải quyết** | Đủ 7 cổng G0 và ngưỡng |
| D-09 | **đã chốt** | Snapshot/restore bình và tài sản |
| D-10 | **đã chốt** | Điều kiện + placeholder trị số Q-21 |
| D-11 | **đã chốt** | 5 cặp + placeholder trị số Q-21 |
| D-12 | **đã chốt** | Bảng EXP/mana/chỉ số Q-19/Q-20 |
| D-13 | **đã chốt** | 3 món × +5 = 15 TGPH |
| D-14 | **đã soạn** | Luật Bài B trong gap spec §7, chờ replay |
| D-15 | **đã chốt** | Duyệt bộ 13 mã lỗi |
| D-16 | **đã chốt** | Thêm `ledger_entries` append-only |
| D-17 | **đã chốt** | Ô 64 WU, tile 96×48 (1,5×); Q-02b chỉ tile |
| D-18 | **đã chốt** | PCG32, seed 64-bit, 3 stream |
| D-19 | **đã chốt** | GitHub Actions + Postgres 16; macOS/Chrome |
| D-20 | **đã chốt** | 0x0201, thêm bit 9/10 |
| D-21 | **đã chốt** | Semver + 8 ký tự hash |
| D-22 | **đã chốt** | 96×48; Q-02b chỉ tile, frame giữ cũ |
| D-23 | **đã chốt** | Giữ `nhk.v1.2` |

Các mục D-02, D-03, D-06, D-09, D-13, D-15, D-16, D-17, D-18, D-19, D-20, D-21, D-22, D-23 đã được dev chốt ngày 28/11/2026. Đặc tả thay thế Alpha 1.0 đã duyệt phần lớn; chỉ còn Bài B chờ replay và T-ECON chờ code.

## 0. Ưu tiên

| Mức | Quyết định | Chặn |
| --- | --- | --- |
| P0 | D-00 tài liệu gốc | Wire, G0, pool, palette, Art CI |
| P1 | Q-02b đã chốt chỉ tile; kiểm lại tỉ lệ hiển thị khi dựng map | W03, art |
| P1 | D-04 | T-REROLL |
| P1 | D-04 | T-REROLL |
| P2 | D-01, D-05, D-07, D-13, D-15, D-16, D-21 | Manifest, đặt tên, RPC, đối soát |
| P3 | D-08, D-10, D-11, D-12, D-14, D-20 | W04–W11 |

---

## D-00 · Cung cấp ba tài liệu gốc

**Đã trả lời 28/11/2026:** không có Closed Alpha 1.0. Chuyển sang đặc tả thay thế tại `05-alpha-1.0-gap-spec.md`.

**Câu hỏi:** dev có thể đưa Thiết Kế Lõi v1.3, Closed Alpha 1.0 và Art Bible 1.1 vào repo không?

**Hiện trạng:** repo trống; bộ nhận được chỉ có 01/02/03, trong đó phụ lục là 1.1/1.2, không phải 1.0/1.1.

**Lựa chọn:**

1. Cung cấp ba tệp gốc (khuyến nghị).
2. Duyệt đặc tả thay thế cho từng mảng thiếu (wire, G0, pool, palette, sáu kiểm asset).
3. Tạm bỏ các mảng thiếu, chỉ làm phần độc lập.

**Khuyến nghị:** (1) cho ba tệp; nếu không có, (2) cho từng mảng và ghi rõ người viết, ngày, phạm vi.

**Chặn:** W01 phần nhập nguồn; W04 wire; W06 G0; W08 pool; art T1–T5.

---

## D-01 · Phiên bản schema manifest

**Đã chốt 28/11/2026:** `schemaVersion: "1.2.0"`.

**Câu hỏi:** `schemaVersion` của manifest là `1.2.0` hay `1.1.0`?

**Bối cảnh:** 02 §02 ghi "Manifest hoạt ảnh 1.2.0"; phụ lục 3.4 ghi `schemaVersion: '1.1.0'`.

**Lựa chọn:**

1. `1.2.0` — khớp tài liệu mới nhất, coi 1.1.0 là lịch sử.
2. `1.1.0` — giữ nguyên schema cũ, chỉ đổi nội dung.
3. Tách `manifestVersion` và `schemaVersion`.

**Khuyến nghị:** (1). CI từ chối mọi giá trị khác. Ghi rõ trong `fixtures/manifest.v0.1.json`.

**Chặn:** T-MANIFEST, pipeline asset W01.

---

## D-02 · Hồi đầu khi chưa từng giao tranh

**Đã chốt 28/11/2026:** +60 tick từ lúc spawn hoặc rời thành khi chưa có giao tranh.

**Câu hỏi:** nhân vật spawn ngoài thành hoặc rời thành mà chưa từng bị nhắm thì hồi lần đầu ở tick nào?

**Bối cảnh:** 01 §02 vừa nói `t+160`, vừa nói "bắt đầu đồng hồ 60 tick".

**Lựa chọn:**

1. `clockStart + 60` (khuyến nghị) — đồng hồ 60 tick chạy ngay; chỉ khi đã có giao tranh mới cộng thêm 100 tick cửa sổ.
2. `clockStart + 160` — luôn áp cùng một mốc, bỏ nghĩa "đồng hồ 60 tick".
3. Khác: dev mô tả.

**Khuyến nghị:** (1). Công thức: nếu có `lastCombatTick` thì `firstRegen = lastCombatTick + 160`; nếu không thì `firstRegen = clockStartTick + 60`.

**Ảnh hưởng:** T-REGEN; cảm giác hồi máu khi mới vào; tốc độ quay lại trận.

---

## D-03 · Uống lại bình khi còn hiệu lực

**Đã chốt 28/11/2026:** mỗi lần uống hợp lệ tạo cửa sổ 60 tick mới; lịch còn lại bị thay.

**Câu hỏi:** uống lại cùng loại trước khi hết thì tổng thời lượng thế nào?

**Bối cảnh:** 01 §02 "chỉ thay lịch còn lại"; Q&A "chỉ làm mới thời lượng".

**Lựa chọn:**

1. Cửa sổ 60 tick mới từ lần uống mới, kéo dài tổng (khuyến nghị).
2. Giữ nguyên hạn cũ, chỉ đặt lại nhịp; không kéo dài.
3. Cộng dồn tối đa 120 tick.

**Khuyến nghị:** (1), vì "làm mới thời lượng" và "thay lịch còn lại" cùng nghĩa nối tiếp; uống sớm vẫn mất 1 bình nên không lạm dụng.

**Ảnh hưởng:** T-REGEN, T-ECON.

---

## D-04 · Giá tẩy

**Đã chốt 28/11/2026:** công thức Q-22; lượt 1 = 1 TP + 20, trần lần 15 = 8 TP + 160.

**Câu hỏi:** bảng giá theo `reroll_count` là gì?

**Bối cảnh:** 01 phụ lục ghi "min(1,15) TP + 20 tiền"; T-REROLL cần giá lượt 1, 15, 16.

**Lựa chọn:**

1. Lượt 1 = 1 TP + 20 tiền; lượt 15/16 chờ Alpha 1.0 (khuyến nghị).
2. Dev viết bảng thay thế ngay.
3. Tạm dùng công thức tuyến tính (không khuyến nghị vì ảnh hưởng cân bằng).

**Khuyến nghị:** (1) cho lượt 1; không bịa lượt 15/16. Fixture để `null` + `blocked`.

**Chặn:** T-REROLL đầy đủ, T-ECON.

---

## D-05 · Đơn vị "0,571 món/lượt"

**Câu hỏi:** 0,571 là món trên mỗi lần thử hay mỗi lượt cửa ải?

**Kết quả kiểm:** `1 / (1 + 0,5 + 0,25) = 4/7 ≈ 0,5714` → món/lần thử.

**Lựa chọn:**

1. Đổi tên thành `expectedItemsPerAttempt` (khuyến nghị).
2. Giữ "lượt" và định nghĩa lại trong glossary.

**Khuyến nghị:** (1). Trong content không dùng từ "lượt" cho loot.

**Ảnh hưởng:** T-ECON, telemetry.

---

## D-06 · Pity theo nhân vật hay theo món

**Đã chốt 28/11/2026:** pity theo từng món; khóa `(character_id, item_slot)` trong bảng `pity_counters`.

**Câu hỏi:** `characters.pity_counter` là một cột, nhưng bảo hiểm nói "tối đa 3 lượt/món". Một lượt có nhiều món thì đếm thế nào?

**Lựa chọn:**

1. Pity theo `(character_id, itemSlot)` — thêm bảng/cột (khuyến nghị).
2. Mỗi lượt chỉ có đúng một món đủ điều kiện pity.
3. Pity theo nhân vật, áp cho món đầu tiên của lượt.

**Khuyến nghị:** (1) nếu thiết kế cho nhiều món/lượt; (2) nếu muốn giữ schema tối thiểu. Cần chốt trước W08.

**Ảnh hưởng:** T-ARENA, T-ECON, schema migration.

---

## D-07 · Tầm với và cung VFX

**Câu hỏi:** 96 WU là bán kính hitbox đánh thường hay chỉ là hình ảnh? 120 WU là tầm với hay tầm với + collider?

**Lựa chọn:**

1. Tách `attack.reachWu` và `vfx.arcRadiusWu`; 96 là arc đánh thường, 120 là reach (khuyến nghị).
2. 96 là reach, 120 là arc + collider.
3. Chờ bảng chiêu Alpha 1.0.

**Khuyến nghị:** (1) về cấu trúc; giá trị thật lấy từ Alpha 1.0.

**Ảnh hưởng:** W04 hitbox, art VFX.

---

## D-08 · Bảy cổng G0

**Câu hỏi:** bảy cổng gồm những gì và ngưỡng gốc?

**Hiện có:** `G0-NET-FEEL`, `G0-PERF-SVR`, `G0-PERF-CLI`, `G0-ART-SHADER`; ngưỡng rời: p99 5 ms, 16 instance, 8 đèn, DPR 1,25, tải lạnh 4 MB, telegraph 3:1.

**Lựa chọn:**

1. Cung cấp danh sách từ Lõi v1.3 (khuyến nghị).
2. Dev chốt danh sách thay thế.

**Khuyến nghị:** (1). Không suy tên cổng từ chữ viết tắt.

**Chặn:** W06.

---

## D-09 · Bình và tài sản khi vào/ra cửa ải

**Đã chốt 28/11/2026:** snapshot/restore số bình, hạn hiệu lực, vật phẩm và độ bền thật.

**Câu hỏi:** đối chứng có tiêu bình thật không? Hạn hiệu lực thật có đổi không? Ra thì khôi phục thế nào?

**Lựa chọn:**

1. Snapshot/restore toàn bộ: số bình, hạn hiệu lực, vật phẩm, độ bền (khuyến nghị).
2. Chỉ khóa bình, không restore hạn hiệu lực.
3. Khác.

**Khuyến nghị:** (1). Lượt có thưởng dùng bình thật; đối chứng không tiêu gì của nhân vật thật.

**Ảnh hưởng:** T-ARENA, T-REGEN.

---

## D-10 · Dòng ẩn 2 của Kiếm

**Đã chốt 28/11/2026:** điều kiện Lõi 1.3; trị số dùng placeholder Q-21.

**Câu hỏi:** Hộ Tâm Kính Thủy bật dòng ẩn 2 của Kiếm — dòng đó là gì, trị số bao nhiêu?

**Lựa chọn:**

1. Lấy từ Alpha 1.0 (khuyến nghị).
2. Dev viết đặc tả thay thế.

**Chặn:** T-LINK đầy đủ, W05.

---

## D-11 · Bảng cặp liên kết

**Đã chốt 28/11/2026:** 5 cặp Hỏa/Thổ/Kim/Thủy/Mộc; trị số dùng placeholder Q-21.

**Câu hỏi:** cặp 1–5 gồm những ô nào; "hai đích khác Hành cùng cặp" cộng dồn ra sao?

**Hiện có:** Cặp 5 = Thắt lưng + Nhẫn dưới; Áo Hỏa → Mũ Thổ.

**Lựa chọn:**

1. Lấy từ Alpha 1.0 (khuyến nghị).
2. Chỉ giữ Cặp 5 cho Alpha, các cặp khác hoãn.

**Chặn:** T-LINK đầy đủ.

---

## D-12 · Bảng EXP theo cấp, mana, chỉ số

**Đã chốt 28/11/2026:** bảng EXP/mana Q-19 và tăng trưởng 10+level Q-20.

**Câu hỏi:** bảng EXP 1–12, max mana/lực, tăng trưởng chỉ số, cách tiêu điểm tiềm năng?

**Hiện có:** bốn mốc cộng dồn; HP 145; 27 điểm.

**Lựa chọn:**

1. Lấy từ Alpha 1.0 (khuyến nghị).
2. Dev chốt bảng thay thế.

**Chặn:** T-EXP đầy đủ, W05/W07.

---

## D-13 · Phân bổ +5 TGPH

**Đã chốt 28/11/2026:** 3 món thưởng × +5 TGPH = 15.

**Câu hỏi:** "+5 TGPH (tổng 15)" là 3 món × +5 hay một món +15?

**Lựa chọn:**

1. 3 món × +5 (khuyến nghị, theo câu cũ "+1 TGPH × 3 món").
2. Một món +15.
3. Chia theo bảng thưởng.

**Khuyến nghị:** (1).

**Ảnh hưởng:** T-LINK, T-DMG, T-ECON.

---

## D-14 · Quy tắc Bài B

**Đang soạn 28/11/2026:** dev yêu cầu soạn luật cụ thể ngay (Q-25).

**Câu hỏi:** timeline từng cơ hội phản công, điều kiện đòn hợp lệ, cửa sổ mở/đóng?

**Hiện có:** 13 cửa sổ Nhanh vs 10 cửa sổ Nặng → Nặng thắng.

**Lựa chọn:**

1. Lấy từ Alpha 1.0 (khuyến nghị).
2. Dev viết đặc tả thay thế.

**Chặn:** T-DMG phần Bài B, W04.

---

## D-15 · Mã lỗi RPC

**Đã chốt 28/11/2026:** duyệt bộ 13 mã trong `ledger.v0.1.json`.

**Câu hỏi:** dùng bộ mã đề xuất trong `fixtures/ledger.v0.1.json` hay bộ khác?

**Đề xuất:** `REVISION_MISMATCH`, `CONFIG_MISMATCH`, `SESSION_INVALID`, `REQUEST_CONFLICT`, `NOT_ENOUGH_FUNDS`, `POOL_EXHAUSTED`, `SLOT_RESERVED`, `NOT_IN_SAFE_ZONE`, `IN_COMBAT`, `DURABILITY_ZERO`, `CLAIM_ALREADY_DONE`, `RUN_ALREADY_RUNNING`, `VALIDATION_ERROR`.

**Khuyến nghị:** duyệt bộ này, mỗi mã có `retryable`, `reloadRequired`, `messageKey`.

**Ảnh hưởng:** client UI, T-OWN.

---

## D-16 · Bảng ghi đối soát

**Đã chốt 28/11/2026:** thêm bảng `ledger_entries` append-only.

**Câu hỏi:** thêm `ledger_entries` hay mở rộng `operations`?

**Bối cảnh:** yêu cầu đối soát theo nguồn cấp/nguồn tiêu, nhưng schema tối thiểu không có bảng giao dịch.

**Lựa chọn:**

1. Thêm `ledger_entries` append-only (khuyến nghị).
2. Tách cột trong `operations` (khó truy vấn theo item/currency).
3. Coi `operations.result` là đủ (không khuyến nghị).

**Khuyến nghị:** (1).

**Ảnh hưởng:** W05 migration, T-OWN, job đối soát.

---

## D-17 · Tỉ lệ ô/WU và hình dạng collider

**Các lựa chọn dưới đây là lịch sử; quyết định hiện hành ở dòng 'Đã chốt'.**

**Đã chốt 28/11/2026:** ô = **64 WU**, tile vẽ **96×48 px** (1,5×). Q-02b: chỉ tile, frame nhân vật/Elite giữ cũ.

**Câu hỏi:** một ô bản đồ rộng bao nhiêu WU; collider là vuông hay tròn?

**Bối cảnh:**

- Hệ chiếu: `screenX = (wx−wy)×0,7071`, `screenY = (wx+wy)×0,3536 − z×0,6124`.
- Collider 20 WU → ellipse 28×14 px, khớp hình vuông 20 WU.
- Thân 36–40 px → 59–65 WU.
- Tile nền 64×32 px → ô ~45,25 WU theo hệ trên.
- Câu "thân khoảng một ô" gợi ý ô = 64 WU.

**Lựa chọn:**

1. Ô = 64 WU; tile vẽ 90×45 px; thân ~1 ô (khuyến nghị nếu ưu tiên "một ô").
2. Ô = 45,25 WU; tile 64×32 px; thân ~1,3–1,4 ô (khuyến nghị nếu ưu tiên ngân sách pixel).
3. Giữ tile 64×32 px và đổi hệ số WU/px (phải vẽ lại toàn bộ tham chiếu).

**Khuyến nghị:** (2) nếu ngân sách 4 MB và tile 64×32 là ràng buộc; (1) nếu "thân khoảng một ô" là ràng buộc thiết kế. Cần chốt trước W03.

**Kèm theo:** chốt collider là hình vuông 20/24 WU (AABB) hay hình tròn; ellipse chỉ để vẽ.

**Chặn:** W03, map, art tile, benchmark.

---

## D-18 · RNG và tất định

**Đã chốt 28/11/2026:** PCG32, seed 64-bit, ba stream loot/combat/AI.

**Câu hỏi:** dùng PRNG nào, seed bao nhiêu bit, mấy stream?

**Lựa chọn:**

1. PCG32, seed 64-bit, ba stream (loot/combat/AI) (khuyến nghị).
2. xoshiro128\*\*, seed 128-bit.
3. Khác.

**Khuyến nghị:** (1). Cấm `Math.random`, `Date.now`, thứ tự object không xác định trong luật. Seed lưu trong fixture.

**Ảnh hưởng:** W01 exit, T-REPLAY, T-ECON.

---

## D-19 · Hạ tầng benchmark, CI, DB thử

**Đã chốt 28/11/2026:** GitHub Actions ubuntu-latest, Postgres 16 service, Node LTS, pnpm; benchmark macOS + Chrome, thêm Windows văn phòng nếu có.

**Câu hỏi:** chốt máy/mạng benchmark, CI provider, Postgres.

**Đề xuất:**

- CI: GitHub Actions, `ubuntu-latest`, pnpm, Node LTS.
- DB: Postgres 16 service container; migration chạy trên DB sạch mỗi PR.
- Benchmark: máy dev macOS + Chrome; thêm một laptop Windows văn phòng ở DPR 1,25 nếu có.
- Mạng: giả lập 80 ms RTT, 1% loss, jitter 20 ms cho G0-NET-FEEL (chờ ngưỡng gốc).

**Cần dev cung cấp:** cấu hình máy, trình duyệt, DPR, mạng thật.

**Ảnh hưởng:** W01 exit, W06.

---

## D-20 · Snapshot phase fields và 0x0201

**Các lựa chọn dưới đây là lịch sử; quyết định hiện hành ở dòng 'Đã chốt'.**

**Đã chốt 28/11/2026:** lên **0x0201**, thêm bit 9 `phaseStartTick` (u32) và bit 10 `phaseDurationTicks` (u16).

**Câu hỏi:** Lõi v1.3 có `phaseStartTick` và `phaseDurationTicks` trong snapshot chưa?

**Lựa chọn:**

1. Có → giữ 0x0200.
2. Không → lên 0x0201, cập nhật serializer, byte fixtures, handshake (khuyến nghị nếu thiếu).
3. Không đổi wire, tính lại pha từ `phaseTicksLeft` (không khuyến nghị: hitstun biến thiên làm mất thông tin).

**Khuyến nghị:** chờ Lõi v1.3; nếu thiếu chọn (2). Không đổi ngầm layout 0x0200.

**Chặn:** W01 T-WIRE, W04 animation.

---

## D-21 · Định dạng configVersion

**Đã chốt 28/11/2026:** `content-<semver>+<8 ký tự hash>`, ví dụ `content-0.1.0+ab12cd34`.

**Câu hỏi:** `configVersion` chỉ là semver hay kèm hash?

**Lựa chọn:**

1. `content-0.1.0+<8 ký tự hash>` (khuyến nghị).
2. Chỉ semver.
3. Chỉ hash.

**Khuyến nghị:** (1). RPC so khớp chuỗi tuyệt đối; telemetry lưu cả chuỗi.

**Ảnh hưởng:** R-CONTENT-02, T-CONTENT.

---

## D-22 · Tile 96×48 và phép chiếu

**Các lựa chọn dưới đây là lịch sử; quyết định hiện hành ở dòng 'Đã chốt'.**

**Đã chốt 28/11/2026:** tile **96×48 px** (1,5×), giữ lưới pixel nguyên. **Q-02b:** chỉ tile; nhân vật/Elite giữ 64×64/96×96.

**Câu hỏi:** giữ tile 90×45 px với ô 64 WU, hay đổi sang 96×48 / 64×32?

**Bối cảnh:**

- Lõi v1.3 §2.1 và Art 1.1 §1.2: `sx=(wx−wy)/2`, `sy=(wx+wy)/4`; ô 64 WU = **64×32 px**.
- Art 1.3 §3.1: `1 WU ngang = 0,7071 px`, `1 WU cao = 0,6124 px`; ô 64 WU ≈ **90,5×45,25 px**.
- Dev đã chốt: ô 64 WU, tile **96×48 px** (1,5×).

**Vấn đề:** 90×45 không phải bội nguyên của 32. Lặp tile theo ô 64 WU sẽ lẻ 0,5 px mỗi mép; zoom nguyên 2× cho 180×90 px, vẫn lệch so với 181×90,5. Pixel art thường cần lưới nguyên.

**Lựa chọn:**

1. Giữ 90×45, đổi phép chiếu sang 0,7071/0,3536, chấp nhận mép lẻ và xử lý bằng overlap 1 px.
2. Dùng **96×48 px** (1,5× nguyên của 64×32) với ô 64 WU; gần 90×45 nhất mà vẫn chia hết.
3. Dùng **64×32 px** đúng Lõi/Art 1.1; ít chi tiết hơn nhưng khớp nguồn và ngân sách.
4. Coi 90×45 là độ phân giải nguồn, downscale về 64×32 khi đóng atlas.

**Khuyến nghị:** (2) nếu muốn nhiều chi tiết và lưới nguyên; (3) nếu ưu tiên khớp nguồn và giảm dung lượng. Nếu chọn (1), phải đổi toàn bộ hằng số camera, collider px và kiểm lại G0-PERF-CLI.

**Ảnh hưởng:** W03 map/collision, art tile, camera, benchmark, ngân sách 4 MB.

---

## D-23 · Tên subprotocol

**Các lựa chọn dưới đây là lịch sử; quyết định hiện hành ở dòng 'Đã chốt'.**

**Đã chốt 28/11/2026:** giữ `nhk.v1.2`, version field `0x0201`.

**Câu hỏi:** giữ `nhk.v1.2` hay đổi `nhk.v2.0` khi version field là `0x0200`?

**Bối cảnh:** Lõi 1.3 đàm phán subprotocol `nhk.v1.2` và gửi version `0x0102`; Alpha 1.2 nâng version field lên `0x0200` nhưng không nói đổi tên subprotocol.

**Lựa chọn:**

1. Giữ `nhk.v1.2`, chỉ kiểm version field `0x0200` (khuyến nghị nếu muốn tương thích tên cũ).
2. Đổi `nhk.v2.0` cho khớp version.
3. Bỏ subprotocol, chỉ dùng version field.

**Khuyến nghị:** (1) hoặc (2), miễn handshake từ chối client khác version. Ghi vào `wire.v0.2.json`.

**Ảnh hưởng:** W01 wire, W04 handshake.

---

## Biên bản chốt

| Mã | Quyết định | Người chốt | Ngày | Ghi chú |
| --- | --- | --- | --- | --- |
| D-00 |  |  |  |  |
| D-01 |  |  |  |  |
| D-02 |  |  |  |  |
| D-03 |  |  |  |  |
| D-04 |  |  |  |  |
| D-05 |  |  |  |  |
| D-06 |  |  |  |  |
| D-07 |  |  |  |  |
| D-08 |  |  |  |  |
| D-09 |  |  |  |  |
| D-10 |  |  |  |  |
| D-11 |  |  |  |  |
| D-12 |  |  |  |  |
| D-13 |  |  |  |  |
| D-14 |  |  |  |  |
| D-15 |  |  |  |  |
| D-16 |  |  |  |  |
| D-17 |  |  |  |  |
| D-18 |  |  |  |  |
| D-19 |  |  |  |  |
| D-20 |  |  |  |  |
| D-21 |  |  |  |  |
