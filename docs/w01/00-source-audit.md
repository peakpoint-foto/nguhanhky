# W01 · Rà soát tài liệu nguồn

**Trạng thái:** draft để dev duyệt · **Ngày:** 28/11/2026 · **Phạm vi:** W01, cổng nền tảng

## 0. Kết luận điều hành

Bộ bàn giao 01/02/03 đủ để chốt **số học, lịch tick, hợp đồng giao dịch, manifest hoạt ảnh và ngân sách art**. Bộ này **không đủ để bắt đầu code các phần kế thừa** vì thiếu ba tài liệu gốc mà chính kế hoạch 03 §03 yêu cầu:

| Thiếu | Hệ quả |
| --- | --- |
| Thiết Kế Lõi v1.3 | Không có layout từng trường wire, không có bảy cổng G0 và ngưỡng gốc, không có chi tiết tick/world |
| Closed Alpha 1.0 | Không có bảng EXP theo cấp, pool dòng, bảng giá tẩy, drop table, quy tắc Bài B, thông số quái/quest/cửa ải |
| Art Bible 1.1 | Không có bảng palette hex, sáu kiểm tra asset đầu |

Lưu ý quan trọng: 01 nhận được là **Alpha 1.2**, phụ lục của nó là **Alpha 1.1** (bản vá), không phải Alpha 1.0. 02 nhận được là **Art 1.3**, phụ lục là **Art 1.2**, không phải Art 1.1. Cả hai đều thiếu đúng một thế hệ so với danh sách kế thừa.

**Đề xuất:** duyệt ngay phần không phụ thuộc tài liệu thiếu (fixture số, lịch tick, hợp đồng ledger/arena, manifest, ngân sách art). Các phần wire, G0, Bài B, pool, palette, sáu kiểm asset phải chờ tài liệu hoặc đặc tả thay thế được duyệt trước khi code.

## 1. Hồ sơ tài liệu nhận được

| Tệp | Tên | Dòng | Byte | SHA-256 | Vai trò |
| --- | --- | ---: | ---: | --- | --- |
| `docs/source/01-Closed-Alpha-1.2.txt` | Closed Alpha 1.2 | 405 | 33.817 | `acee8f3a…e47fff` | Luật mới, ưu tiên cao nhất cho gameplay |
| `docs/source/02-Art-Bible-1.3.txt` | Art Bible 1.3 | 453 | 31.705 | `994e249a…47c2b6` | Luật mới, ưu tiên cao nhất cho hình ảnh |
| `docs/source/03-Ke-hoach-ban-giao-agent.txt` | Kế hoạch thực thi | 29 | 8.524 | `af0f5637…d95b6c` | Quy trình, cổng, thứ tự ưu tiên |

Thứ tự quyền lực theo 03 §03:

- Gameplay: **01 mới → phần Alpha 1.1 giữ lại → Alpha 1.0 → Lõi v1.3**. Không dùng Lõi v1.1.
- Hình ảnh: **02 mới → phần Art 1.2 giữ lại → Art 1.1**.

Quy tắc đọc: phần đánh số đầu tài liệu thay thế mọi phát biểu cũ về cùng vấn đề. Phụ lục chỉ dùng để tra bảng, fixture và chi tiết còn hiệu lực. Khi phụ lục mâu thuẫn phần đầu, phần đầu thắng.

## 2. Sổ kế thừa bắt buộc (03 §03)

| # | Hạng mục kế thừa | Nguồn bắt buộc | Trạng thái | Vị trí hiện có | Chặn |
| ---: | --- | --- | --- | --- | --- |
| 1 | Layout từng trường wire | Lõi v1.3 | **Thiếu** | Chỉ có tổng byte: 01 phụ lục §2 (WELCOME 15, TELEGRAPH 22, COMBAT_EVENT 19, ACTION_RESULT 10, PONG 13, CANCEL 9) | T-WIRE, serializer, handshake W04 |
| 2 | Bảy cổng G0 + ngưỡng gốc | Lõi v1.3 | **Thiếu một phần** | Bốn tên cổng rải trong 01 §7 và 02 §1/§7; ngưỡng rời rạc | W06, quyết định normal/instance |
| 3 | Quy tắc Bài B | Alpha 1.0 | **Thiếu** | Chỉ có kết luận "13 cửa sổ vs 10 cửa sổ → Nặng thắng" (01 §03, phụ lục §2) | T-DMG phần Bài B, W04 |
| 4 | Bảng EXP/pool | Alpha 1.0 | **Thiếu một phần** | Có mốc 60/500/1.040/1.280; thiếu bảng EXP theo cấp, pool dòng, bảng giá tẩy, drop table | T-EXP, T-REROLL, T-ECON, W05/W08 |
| 5 | Palette | Art 1.1 | **Thiếu** | 02 phụ lục §1 chỉ nói "giữ bảng hex cụ thể" | Palette, Kiếm tập palette swap, CI art |
| 6 | Sáu kiểm tra asset đầu | Art 1.1 | **Thiếu** | 02 §07 nói "giữ nguyên 6 tiêu chí" nhưng chỉ liệt kê 7–14 | `pnpm qa:assets`, W01 art |
| 7 | Toàn bộ Closed Alpha 1.0 | Alpha 1.0 | **Thiếu** | Chỉ có bản vá 1.1 trong phụ lục 01 | W05, W07–W09 |
| 8 | Toàn bộ Thiết Kế Lõi v1.3 | Lõi v1.3 | **Thiếu** | Chỉ được trích dẫn | W03–W04 |
| 9 | Toàn bộ Art Bible 1.1 | Art 1.1 | **Thiếu** | Chỉ có bản vá 1.2 trong phụ lục 02 | Art T1–T5 |

**Kết luận:** repo nguồn `peakpoint-foto/nguhanhky` đang trống. Không có tài liệu gốc nào để nhập. Cần dev cung cấp ba tệp trên, hoặc duyệt đặc tả thay thế cho từng hạng mục trước khi agent code phần tương ứng.

## 3. Phần W01 chạy được ngay, không phụ thuộc tài liệu thiếu

1. **Fixture số học C8**: 48/61/135/148, biên 99/100/101 bp, sát thương tối thiểu 1, công thức số nguyên.
2. **Lịch tick và T-REGEN**: 20 TPS, cửa sổ giao tranh 100, hồi sau 160, chu kỳ 20, bình u+1…u+60, hồi sinh 60.
3. **Nhịp đánh**: chu kỳ 13/19 tick, Bài A active 159/174.
4. **Tiến trình đã biết**: 60/500/1.040/1.280 EXP, cấp 2/6/9/10, 27 điểm, HP 145.
5. **Hợp đồng ledger/arena**: transaction, revision, requestId, claim một lần, takeover, WON/LOST/ABANDONED.
6. **Manifest hoạt ảnh**: drive clock/phase, `phaseFrames`, chọn frame theo pha server, 16 frame/hướng.
7. **Ngân sách art**: tải lạnh 4 MB, 8 đèn, DPR 1/1,25, telegraph ≥3:1, 14 tiêu chí CI (8 đã có).
8. **Hợp đồng tất định**: cùng seed → cùng kết quả, thứ tự instance, không dùng đồng hồ thực.

## 4. Phần bị chặn và trường dữ liệu còn thiếu

| Mảng | Trường/quyết định thiếu | Gói bị chặn |
| --- | --- | --- |
| Wire | Tên trường, thứ tự, kiểu, endian của WELCOME/TELEGRAPH/COMBAT_EVENT/ACTION_RESULT/PONG/CANCEL/SNAPSHOT; opcode đầy đủ; schema JSON RPC | W04, một phần W01 (T-WIRE) |
| G0 | Danh sách đủ bảy cổng; ngưỡng p99 từng cổng; kịch bản đo; tiêu chí đạt | W06 |
| Bài B | Timeline từng cơ hội phản công, cửa sổ, điều kiện tính | W04 |
| Tiến trình | Bảng EXP theo cấp 1–12; max mana theo cấp; tăng trưởng chỉ số; điểm tiềm năng tiêu vào gì | W05, W07 |
| Trang bị | Pool dòng theo ô/Bậc; trọng số; giá trị min/max; bảng ẩn theo Hành; độ bền gốc; cặp liên kết | W05, W09 |
| Tẩy | Bảng giá theo `reroll_count` (lượt 1, 15, 16…); nguồn Tiền Vạn/Tinh Phách mở | W05, W09 |
| Cửa ải | Preset đầy đủ; HP/chiêu Elite; chu kỳ 60 hay 80; bảng thưởng; pity theo món hay theo nhân vật | W08 |
| Kinh tế | Drop table; giá trị phân giải; nguồn thu; trọng số roll | W11 |
| Art | Palette hex; sáu kiểm asset 1–6; tỉ lệ ô/WU; pivot cho khung 96; font | Art W01–W05, W06 |
| Hạ tầng | Máy benchmark, mạng, Postgres, CI provider | W01 gate |

## 5. Xung đột và mơ hồ đã phát hiện

Mỗi mục ghi rõ vị trí, vấn đề, đề xuất. Các mục cần dev chốt được đánh số `D-xx` và chuyển sang `03-open-decisions.md`.

### A-01 · Phiên bản manifest mâu thuẫn
- **Vị trí:** 02 §02 tiêu đề "Manifest hoạt ảnh 1.2.0"; 02 phụ lục §3.4 lại viết `schemaVersion: '1.1.0'`.
- **Vấn đề:** không rõ số nào là `schemaVersion` của tệp manifest.
- **Đề xuất:** dùng `schemaVersion: "1.2.0"` cho manifest (khớp tài liệu mới), coi `1.1.0` trong phụ lục là lịch sử. CI từ chối mọi phiên bản khác. → **D-01**

### A-02 · Đồng hồ hồi phục khi chưa từng giao tranh
- **Vị trí:** 01 §02 — "ở t+100 ra khỏi giao tranh… tại t+160 hồi lần đầu" và "nhân vật vừa xuất hiện ngoài thành chưa có lịch sử giao tranh, bắt đầu đồng hồ 60 tick từ lúc xuất hiện".
- **Vấn đề:** hai câu cho hai mốc hồi đầu khác nhau (+160 và +60).
- **Đề xuất:** hai nhánh rõ ràng:
  - Có `lastCombatTick`: hồi đầu tại `lastCombatTick + 160`.
  - Không có lịch sử giao tranh: hồi đầu tại `clockStartTick + 60`, với `clockStartTick` = lúc spawn hoặc lúc rời thành không bị nhắm.
- **Ảnh hưởng:** T-REGEN, cảm giác hồi máu khi mới vào game. → **D-02**

### A-03 · Uống lại bình "thay lịch còn lại"
- **Vị trí:** 01 §02 — "Uống lại trước khi hết chỉ thay lịch còn lại của cùng loại".
- **Vấn đề:** có hai cách hiểu: (a) thay bằng lịch 60 tick mới từ tick uống mới, kéo dài tổng; (b) giữ nguyên hạn cũ, chỉ đặt lại nhịp cộng.
- **Đề xuất:** chọn (a) — mỗi lần uống hợp lệ tạo cửa sổ 60 tick mới; uống sớm không có lợi vì mất 1 bình. Cần chốt vì ảnh hưởng kinh tế bình. → **D-03**

### A-04 · Giá tẩy lượt 1 bị cắt cụt
- **Vị trí:** 01 phụ lục §2 — "Giá tẩy lượt 1: min(1,15) TP + 20 tiền"; T-REROLL yêu cầu test "giá lượt 1, 15, 16".
- **Vấn đề:** `min(1,15)` không phải biểu thức hợp lệ; thiếu bảng giá theo `reroll_count`.
- **Đề xuất:** coi lượt 1 = 1 TP + 20 tiền (đủ bằng thưởng lần thắng đầu: 1 TP + 50 tiền). Lượt 15/16 phải lấy từ Alpha 1.0. Không tự bịa bảng giá. → **D-04**, **blocked**

### A-05 · "0,571 món/lượt" hiểu sai đơn vị
- **Vị trí:** 01 phụ lục §2 — "Kỳ vọng 0,571 món/lượt, tối đa 3 lượt/món".
- **Vấn đề:** 0,571 = 4/7 là **món trên mỗi lần thử**, không phải mỗi lượt cửa ải. "Lượt" đang mang hai nghĩa.
- **Đề xuất:** đặt tên `expectedItemsPerAttempt = 4/7`; `maxAttemptsPerItem = 3`; không dùng "lượt" trong content. → **D-05**

### A-06 · Pity một cột nhưng bảo hiểm theo món
- **Vị trí:** 01 §04 schema `characters.pity_counter` (một cột); 01 §03 "bảo hiểm tối đa 3 lượt đủ điều kiện/món"; T-ARENA "pity đúng sau 2 lần trượt".
- **Vấn đề:** một lượt có thể có nhiều món; một bộ đếm theo nhân vật không đủ để bảo hiểm từng món.
- **Đề xuất:** hoặc (a) bảo hiểm theo `(character_id, item_slot)` và thêm bảng/cột, hoặc (b) mỗi lượt chỉ có đúng một món đủ điều kiện pity. Cần chốt trước W08. → **D-06**

### A-07 · Tầm với 120 WU và cung VFX 96 WU
- **Vị trí:** 01 phụ lục §3 — "Kiếm với tới 120 WU"; 02 §3.5 — cung 96 WU/60° và 180 WU/45°.
- **Vấn đề:** không rõ 96 WU là cung đánh thường hay bán kính hitbox; 120 WU là tầm với hay tầm với + collider.
- **Đề xuất:** tách hai trường trong content: `attack.reachWu` (hitbox) và `vfx.arcRadiusWu` (hình ảnh). Fixture ghi cả hai, chưa gán vì thiếu bảng chiêu. → **D-07**

### A-08 · Bảy cổng G0 nhưng chỉ có bốn tên
- **Vị trí:** 01 §7 nhắc `G0-NET-FEEL`, `G0-PERF-SVR`; 02 §1/§7 nhắc `G0-PERF-CLI`, `G0-ART-SHADER`; 03 §02 W06 nói "bảy cổng".
- **Vấn đề:** thiếu ba cổng và ngưỡng gốc của cả bảy.
- **Đề xuất:** không suy đoán tên. Ghi W06 là **blocked** cho tới khi có Lõi v1.3. → **D-08**

### A-09 · Quy ước hướng và phép chiếu (đã kiểm, không phải lỗi)
- **Vị trí:** 02 §3.1.
- **Kết quả kiểm:** nhất quán nếu dùng hệ:
  - `screenX = (wx − wy) · 0,7071`
  - `screenY = (wx + wy) · 0,3536 − z · 0,6124`
  - `θ = atan2(wy, wx)`, `i = round(θ/45°) mod 8`, `0…7 = SE, S, SW, W, NW, N, NE, E`.
- **Kiểm chứng:** footprint 20 WU vuông → 28,28 × 14,14 px (khớp 28 × 14); thân 36–40 px / 0,6124 = 58,8–65,3 WU (khớp "khoảng một ô"); tám hướng khớp bảng.
- **Việc cần làm:** đưa hệ này vào fixture manifest để agent không tự đoán.

### A-10 · Bình và tài sản khi vào/ra cửa ải
- **Vị trí:** 01 §02.
- **Vấn đề:** nói rõ đối chứng khóa bình và xóa hiệu lực trước tick đầu, nhưng không nói số bình và hạn hiệu lực được khôi phục thế nào sau bài.
- **Đề xuất:** coi đối chứng là snapshot/restore: không tiêu bình thật, không đổi hạn hiệu lực thật; kết thúc trả nguyên trạng. Lượt có thưởng dùng bình thật. → **D-09**

### A-11 · Vùng an toàn có xóa hiệu lực bình không
- **Vị trí:** 01 §02 — "Vùng an toàn ưu tiên cao nhất: ngoài giao tranh, đầy HP/mana và nạp hai ô bình lên 5."
- **Vấn đề:** không nói hiệu lực bình đang chạy có bị xóa không.
- **Đề xuất:** giữ hiệu lực (không xóa), vì vào vùng an toàn đã đầy máu/mana; tránh mất bình oan. Gộp vào **D-09**.

### A-12 · `def` trong công thức là phần trăm
- **Vị trí:** 01 phụ lục §3, C8.
- **Vấn đề:** không ghi kiểu; công thức dùng `(100 + def)` nên `def = 20` nghĩa là 20%.
- **Đề xuất:** đặt `defensePercent` là số nguyên, fixture ghi rõ. Không phải xung đột, chỉ cần khóa tên.

### A-13 · Dòng ẩn 2 của Kiếm và Hộ Tâm Kính Thủy
- **Vị trí:** 01 §6 T-LINK.
- **Vấn đề:** có ca test "Hộ Tâm Kính Thủy bật dòng ẩn 2 Kiếm" nhưng thiếu định nghĩa dòng ẩn 2 và trị số.
- **Đề xuất:** lấy từ Alpha 1.0; trước đó đánh dấu fixture `blocked`. → **D-10**

### A-14 · Cặp liên kết chưa có bảng đầy đủ
- **Vị trí:** 01 phụ lục C4 — Cặp 5 = Thắt lưng, Nhẫn dưới; T-LINK "hai đích khác Hành cùng cặp".
- **Vấn đề:** thiếu danh sách cặp 1–5 và quy tắc "cùng cặp".
- **Đề xuất:** lấy từ Alpha 1.0; fixture chỉ giữ ma trận 0/1/2 nguồn và ca Áo Hỏa → Mũ Thổ. → **D-11**

### A-15 · Bảng EXP theo cấp và max mana
- **Vị trí:** 01 §03 và phụ lục §2 chỉ có bốn mốc cộng dồn.
- **Vấn đề:** không thể suy ra ngưỡng từng cấp duy nhất từ bốn mốc; không có max mana theo cấp.
- **Đề xuất:** fixture chỉ khóa bốn mốc đã biết; bảng đầy đủ chờ Alpha 1.0. T-EXP chạy được phần replay bốn mốc. → **D-12**

### A-16 · Chu kỳ Elite 60 hay 80
- **Vị trí:** 01 §7 — phương án tăng 60 → 80 nếu hai build "như nhau".
- **Trạng thái:** quyết định mở có chủ đích, chốt ở W08 sau replay A/B. Không chặn W01.

### A-17 · Phân bổ "+5 TGPH (tổng 15)"
- **Vị trí:** 01 phụ lục C7.
- **Đề xuất:** hiểu là **3 món thưởng × +5 TGPH = 15**, theo câu cũ "+1 TGPH × 3 món". Ghi `rewardTgphPerItem: 5`, `rewardTgphItemCount: 3`. → **D-13**

### A-18 · Bài B thiếu timeline
- **Vị trí:** 01 §03.
- **Vấn đề:** chỉ có kết luận; yêu cầu "ghi timeline từng cơ hội phản công" nhưng không có quy tắc.
- **Đề xuất:** fixture `Bài B` để `blocked`; T-DMG chạy Bài A và số học trước. → **D-14**

### A-19 · Mã lỗi RPC chưa liệt kê
- **Vị trí:** 01 §04 — "lỗi trả mã và trạng thái cần tải lại, không thu phí".
- **Vấn đề:** client cần danh sách mã để xử lý; chưa có.
- **Đề xuất:** đề xuất bộ tối thiểu: `REVISION_MISMATCH`, `CONFIG_MISMATCH`, `SESSION_INVALID`, `REQUEST_CONFLICT`, `NOT_ENOUGH_FUNDS`, `POOL_EXHAUSTED`, `SLOT_RESERVED`, `NOT_IN_SAFE_ZONE`, `IN_COMBAT`, `DURABILITY_ZERO`, `CLAIM_ALREADY_DONE`, `VALIDATION_ERROR`. Chờ dev duyệt. → **D-15**

### A-20 · Thiếu bảng ghi đối soát
- **Vị trí:** 01 §04 — schema tối thiểu có `operations` nhưng không có bảng ledger entry; yêu cầu "đối soát theo từng loại số dư, itemId, phí, nguồn cấp, nguồn tiêu".
- **Vấn đề:** `operations.result` là JSON, không đủ để job đối soát hằng đêm truy vấn theo nguồn/thu.
- **Đề xuất:** thêm bảng `ledger_entries` (character_id, currency/item, delta, source, sink, ref_operation_id, revision) hoặc tách cột trong `operations`. Cần chốt trước W05. → **D-16**

### A-21 · Tỉ lệ ô/WU mâu thuẫn với kích thước tile
- **Vị trí:** 02 §3.1 — "1 WU ngang = 0,7071 px"; tile nền 64 × 32 px; "thân người 36–40 px ≈ 59–65 WU, khoảng một ô"; bản đồ 64 × 64.
- **Vấn đề:** nếu một ô = 64 WU thì hình thoi phải rộng ~90,5 px và cao ~45,25 px, không phải 64 × 32. Nếu tile 64 × 32 px thì ô chỉ ~45,25 WU, và thân người 59–65 WU sẽ cao hơn một ô.
- **Đề xuất:** chốt một trong ba: (a) ô = 64 WU, tile vẽ 90 × 45 px; (b) ô = 45,25 WU, tile 64 × 32 px; (c) giữ tile 64 × 32 px nhưng đổi hệ số WU/px. Đây là chặn cho W03 và cho việc dựng map. → **D-17**

### A-22 · Collider vuông hay tròn
- **Vị trí:** 02 §3.1 — "Collider người chơi 20 WU → ellipse chân 28 × 14 px".
- **Vấn đề:** 28 × 14 là hình chiếu của **hình vuông** 20 WU, không phải hình tròn. Cần chốt hình dạng va chạm.
- **Đề xuất:** dùng hình vuông 20 WU (AABB) cho va chạm mặt đất, ellipse chỉ để vẽ. Gộp vào **D-17**.

### A-23 · Chưa có thuật toán RNG
- **Vị trí:** 03 §02 W01 — "replay cùng seed cho cùng kết quả".
- **Vấn đề:** chưa chọn PRNG, chưa có quy tắc seed, chưa có thứ tự tiêu thụ ngẫu nhiên.
- **Đề xuất:** PCG32 hoặc xoshiro128\*\*, seed 64-bit lưu trong fixture; cấm `Math.random`, thời gian thực, thứ tự object không xác định. → **D-18**

### A-24 · Hạ tầng W01 chưa chốt
- **Vị trí:** 03 §02 W01 — "chốt máy/mạng benchmark, dựng CI, DB thử".
- **Đề xuất:** GitHub Actions (repo đã ở GitHub), Postgres 16 trong service container, benchmark trên macOS + Chrome và một máy Windows văn phòng nếu có. Cần dev xác nhận cấu hình thật. → **D-19**

## 6. Đề xuất cấu trúc repo và traceability

```
docs/source/                     bản gốc, bất biến
docs/w01/                        hồ sơ cổng W01
fixtures/                        fixture số + lịch tick + biên bản duyệt
packages/shared/src/content/     một tệp nguồn số, có configVersion (khi code)
packages/shared/rules/           hàm thuần: stats, damage, links, reroll, durability, exp, lock
server/world|ledger|session|rpc/ theo 01 §4
client/ui/
tools/qa/
```

Quy ước ID:

- Luật: `R-<MIỀN>-<số>` (ví dụ `R-REGEN-03`), ánh xạ 1-1 với dòng trong ma trận.
- Test: giữ mã tài liệu `T-DMG`, `T-REGEN`…; bổ sung `T-WIRE`, `T-MANIFEST`, `T-REPLAY`, `T-CONTENT`, `T-TICK`, `T-PERF`.
- Fixture: `<miền>.<version>.json`, mỗi ca có `id`, `ruleIds`, `expected`, `derivation`, `status`.
- `configVersion`: semver `content-0.1.0` cộng hash nội dung, tăng khi đổi bất kỳ số nào.

## 7. Việc cần dev quyết ngay để không chặn W01

| Ưu tiên | Quyết định | Chặn gì |
| --- | --- | --- |
| P0 | Cung cấp Lõi v1.3 / Alpha 1.0 / Art 1.1, hoặc duyệt "đặc tả thay thế" cho từng mảng | Wire, G0, pool, palette, Art CI |
| P0 | D-17 tỉ lệ ô/WU và hình dạng collider | W03, map, art |
| P1 | D-02, D-03, D-04, D-06, D-09 | T-REGEN, T-REROLL, T-ARENA |
| P1 | D-18 RNG, D-19 hạ tầng | W01 exit |
| P2 | D-01, D-05, D-13, D-15, D-16 | Manifest, đặt tên, RPC, đối soát |
