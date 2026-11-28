# W01 · Rà soát tài liệu nguồn

**Trạng thái:** draft để dev duyệt · **Cập nhật:** 28/11/2026 · **Phạm vi:** W01, cổng nền tảng

## 0. Kết luận điều hành

Đã nhập thêm ba tài liệu gốc: **Thiết Kế Lõi v1.3**, **Thiết Kế Lõi v1.1** (lịch sử) và **Art Bible 1.1**. Ba tài liệu này giải quyết phần lớn hạng mục kế thừa của 03 §03:

- **Đã có**: layout từng trường wire, 7 cổng G0 và ngưỡng, bảng 5 cặp liên kết, điều kiện Dòng ẩn 2, palette hex, 6 kiểm asset đầu, công thức combat 20 TPS, caps chỉ số, 5 Bậc và giá phân giải.
- **Còn thiếu**: **Closed Alpha 1.0** — bảng EXP theo cấp, max mana, pool trị số/trọng số, bảng giá tẩy đầy đủ, drop table, preset cửa ải, quy tắc Bài B.
- **Xung đột mới cần chốt**: phép chiếu/tile (Lõi 1.3 + Art 1.1 nói 64 WU = 64×32 px; quyết định dev là 90×45 px), phiên bản manifest (1.0.0 / 1.1.0 / 1.2.0), protocol 0x0102 vs 0x0200, trừ bền khi chết.

**Đề xuất:** dùng Lõi v1.3 làm nguồn chuẩn cho combat/tick/wire; dùng Alpha 1.2 cho luật Alpha; dùng Art 1.3 cho hình ảnh; Art 1.1 chỉ nhập palette và 6 kiểm asset. Không dùng Lõi v1.1 khi xung đột.

## 1. Hồ sơ tài liệu

| Tệp | Tên | Dòng | Byte | SHA-256 | Vai trò |
| --- | --- | ---: | ---: | --- | --- |
| `docs/source/01-Closed-Alpha-1.2.txt` | Closed Alpha 1.2 | 405 | 33.817 | `acee8f3a…e47fff` | Luật Alpha mới, ưu tiên cao nhất cho gameplay |
| `docs/source/02-Art-Bible-1.3.txt` | Art Bible 1.3 | 453 | 31.705 | `994e249a…47c2b6` | Luật hình ảnh mới |
| `docs/source/03-Ke-hoach-ban-giao-agent.txt` | Kế hoạch thực thi | 29 | 8.524 | `af0f5637…d95b6c` | Quy trình, cổng, thứ tự ưu tiên |
| `docs/source/04-Thiet-Ke-Loi-v1.1.md` | Thiết Kế Lõi v1.1 | 463 | 30.076 | `22df021a…bfc5ac` | **Lịch sử**, không dùng khi xung đột |
| `docs/source/05-Thiet-Ke-Loi-v1.3.md` | Thiết Kế Lõi v1.3 | 149 | 28.901 | `5ec7f107…4fc3b8` | **Chuẩn** cho combat, tick, wire, topology |
| `docs/source/06-Art-Bible-1.1.md` | Art Bible 1.1 | 283 | 28.439 | `8674d8a4…7edf36` | **Kế thừa** palette + 6 kiểm asset |

Thứ tự quyền lực:

- Gameplay: **Alpha 1.2 mới → phần Alpha 1.1 giữ lại → Alpha 1.0 → Lõi v1.3**.
- Hình ảnh: **Art 1.3 mới → phần Art 1.2 giữ lại → Art 1.1**.
- Lõi v1.1: chỉ tham khảo lịch sử; mọi số trùng với v1.3 đều lấy v1.3.

## 2. Sổ kế thừa (03 §03)

| # | Hạng mục | Nguồn | Trạng thái | Vị trí | Ghi chú |
| ---: | --- | --- | --- | --- | --- |
| 1 | Layout từng trường wire | Lõi 1.3 | **Đã có** | §2.4, bảng opcode + entity bits | `fixtures/wire.v0.2.json` |
| 2 | Bảy cổng G0 + ngưỡng | Lõi 1.3 | **Đã có** | §3 | `fixtures/gates.v0.1.json` |
| 3 | Quy tắc Bài B | Alpha 1.0 | **Thiếu** | Chỉ có kết luận 13/10 | `attack-timing` để blocked |
| 4 | Bảng EXP/pool | Alpha 1.0 | **Thiếu một phần** | Có mốc EXP, 5 Bậc, loại dòng; thiếu bảng cấp, trị số, trọng số, giá tẩy | `progress`, `reroll`, `economy` |
| 5 | Palette | Art 1.1 | **Đã có** | §2.2 | `fixtures/palette.v0.1.json` |
| 6 | Sáu kiểm asset đầu | Art 1.1 | **Đã có** | §6.2 | `manifest.assetCi` đủ 14 |
| 7 | Closed Alpha 1.0 | Alpha 1.0 | **Thiếu** | — | Chặn W05, W07–W09 |
| 8 | Lõi v1.3 | Lõi 1.3 | **Đã có** | Toàn bộ | Nguồn chuẩn |
| 9 | Art 1.1 | Art 1.1 | **Đã có** | Toàn bộ | Chỉ nhập phần còn hiệu lực |

## 3. Phần đã giải quyết nhờ tài liệu mới

| Hạng mục | Kết quả | Nguồn |
| --- | --- | --- |
| Wire | Đủ opcode 0x01–0x17, kích thước, offset, kiểu; entity bitmask 0–8; RPC 0x20/0x21 | Lõi 1.3 §2.4, Alpha 1.2 §4 |
| G0 | 7 cổng: COMBAT-DET, SEC-AUTH, NET-FEEL, PERF-SVR, PERF-CLI, ART-SHADER, PLAYTEST | Lõi 1.3 §3 |
| Mạng | 80 ms RTT, jitter ±15 ms, mất gói 1%; p99 tick <5 ms; 60 FPS, 1% low ≥55; tải lạnh <4 MB | Lõi 1.3 §3 |
| Cặp liên kết | 1 Hỏa, 2 Thổ, 3 Kim, 4 Thủy, 5 Mộc; mỗi cặp nhận từ cặp trước | Lõi 1.3 §1.1 |
| Dòng ẩn 2 | Hộ Tâm Kính Cặp 2 hợp lệ + đồng Hành gốc nhân vật | Lõi 1.3 §1.1 |
| Dòng ẩn theo Hành | Đủ loại cho Kim/Mộc/Thủy/Hỏa/Thổ; trị số còn thiếu | Lõi 1.3 §1.2 |
| 4 dòng hiện | Danh sách loại theo ô; không trùng loại trên cùng món | Lõi 1.3 §1.2 |
| 5 Bậc | Cấp 10/30/50/70/90; phân giải 1/3/8/20/50 Tinh Phách | Lõi 1.3 §1.2 |
| Combat | Đánh thường 3/1/rest, 96 WU/60°, 45 dmg, 4 hitstun; Trảm 10/2/4, 180 WU/45°, 140 dmg, 6 hitstun, 60 chill, 25 mana, CD 80; Khinh Công 5 tick, 48 WU/bước, 240 WU, 40 thể lực, CD 30 | Lõi 1.3 §2.2 |
| Tốc đánh | 14 mốc 0..151% → 20..7 tick; `max(7, floor(2000/(100+pct)))` | Lõi 1.3 §2.2 |
| TGPH | `max(1, base − floor(RR/25))`; hitstun gốc 4/6 | Lõi 1.3 §2.2 |
| Chỉ số | `clamp((Base+ΣFlat)×(1+ΣPct), Min, Max)`; kháng 75%/−50%, tốc đánh 0–200%, giảm hiệu ứng 80% | Lõi 1.3 §1.1 |
| Thể lực | ×10, max 1000, +15/tick, Băng Sát +7/+8 | Lõi 1.3 §2.2 |
| Map | 64×64 ô × 64 WU; cờ BLOCKED/SAFE_ZONE/MOB_ZONE/LOW_OBS; tọa độ 0..4095 | Lõi 1.3 §2.1 |
| Va chạm | Player 20 WU, mob 24 WU; đi xuyên nhau; cứng với BLOCKED/LOW_OBS/biên | Lõi 1.3 §2.1 |
| Di chuyển | 11 WU/tick; Băng Sát −35%; dash 48 WU/bước | Lõi 1.3 §2.1, §2.2 |
| AOI/input | Grid 256 WU, AOI 768 WU, buffer 3 tick, 25 msg/s, 32 lệnh, hiệu chỉnh 2/48 WU | Lõi 1.3 §2.3–2.4 |
| Palette | 3 tầng, 51 token hex, màu Hành/telegraph/UI | Art 1.1 §2.2 |
| Asset CI | Đủ 14 tiêu chí (6 gốc + 8 mới) | Art 1.1 §6.2, Art 1.3 §7 |

## 4. Phần còn thiếu hoặc cần chốt

| Mảng | Thiếu | Gói bị chặn |
| --- | --- | --- |
| Alpha 1.0 | Bảng EXP 1–12, max mana/lực, tăng trưởng chỉ số, tiêu điểm tiềm năng | W05, W07 |
| Bài B | Timeline từng cơ hội phản công, điều kiện đòn hợp lệ | W04 |
| Tẩy | Bảng giá đầy đủ theo `reroll_count`; biết tăng lũy tiến và chạm trần lần 15 | W05, W09 |
| Trang bị | Trị số/trọng số dòng hiện và ẩn; độ bền gốc; giá sửa | W05, W09 |
| Cửa ải | Preset đầy đủ; HP/chiêu Elite; bảng thưởng; pity theo món hay nhân vật | W08 |
| Kinh tế | Drop table, giá trị phân giải, nguồn Tiền Vạn/Tinh Phách mở | W11 |
| RPC | Schema JSON từng op; mã lỗi | W05 |
| Đối soát | Bảng `ledger_entries` hay mở rộng `operations` | W05 |
| Tất định | Thuật toán RNG, seed, stream | W01 exit |
| Hạ tầng | Máy benchmark, GPU, trình duyệt, DPR, CI, Postgres | W01 gate |
| Art | Font cụ thể; ba màu kiếm tập đã có nhưng cần xác nhận; tỉ lệ tile/projection | W01/W05 |

## 5. Xung đột và mơ hồ

### A-01 · Phiên bản manifest có ba giá trị
- **Vị trí:** Art 1.1 §6.2 ghi `schemaVersion === '1.0.0'`; Art 1.3 phụ lục 3.4 ghi `1.1.0`; Art 1.3 §02 ghi "Manifest hoạt ảnh 1.2.0".
- **Đề xuất:** dùng `1.2.0` cho manifest mới; tiêu chí CI 1 kiểm giá trị đã chốt, không phải 1.0.0. → **D-01**

### A-02 · Hồi đầu khi chưa từng giao tranh
- **Vị trí:** Alpha 1.2 §02: `t+160` và "đồng hồ 60 tick".
- **Đề xuất:** có `lastCombatTick` → `+160`; không có → `clockStart + 60`. → **D-02**

### A-03 · Uống lại bình
- **Vị trí:** Alpha 1.2 §02 "thay lịch còn lại"; Lõi 1.3 §1.2 "chỉ làm mới thời lượng".
- **Đề xuất:** cửa sổ 60 tick mới từ lần uống mới. → **D-03**

### A-04 · Giá tẩy
- **Vị trí:** Alpha 1.2 phụ lục "min(1,15) TP + 20 tiền"; Lõi 1.3 §1.1 "tăng lũy tiến và chạm trần ở lần 15".
- **Kết quả:** biết lượt 1 = 1 TP + 20 tiền; lượt 15 là trần; lượt 16 bằng lượt 15. Chưa có bảng giá. → **D-04**

### A-05 · "0,571 món/lượt"
- **Kết quả:** `4/7` là món/lần thử, không phải lượt cửa ải. Đổi tên `expectedItemsPerAttempt`. → **D-05**

### A-06 · Pity theo nhân vật hay theo món
- **Vị trí:** schema `characters.pity_counter`; bảo hiểm "tối đa 3 lượt/món".
- **Đề xuất:** theo `(character_id, itemSlot)` nếu một lượt có nhiều món. → **D-06**

### A-07 · Tầm với 120 WU (đã giải quyết)
- **Kết quả:** cung đánh thường 96 WU + bán kính quái 24 WU = 120 WU. Elite 172 WU là tầm riêng của Elite. Không còn xung đột.

### A-08 · Bảy cổng G0 (đã giải quyết)
- **Kết quả:** đủ 7 cổng và ngưỡng trong Lõi 1.3 §3. Xem `fixtures/gates.v0.1.json`.

### A-09 · Phép chiếu và tile
- **Vị trí:** Lõi 1.3 §2.1 và Art 1.1 §1.2 dùng `sx=(wx−wy)/2`, `sy=(wx+wy)/4` → 64 WU = 64×32 px. Art 1.3 §3.1 dùng 0,7071/0,3536 → 64 WU ≈ 90,5×45,25 px. Dev chốt ô 64 WU, tile 90×45 px.
- **Vấn đề:** 90×45 không phải bội nguyên của 32; tiling 64 WU sẽ lẻ 0,5 px mỗi mép. Nếu giữ hệ Lõi, tile đúng là 64×32.
- **Đề xuất:** chốt một trong ba: (a) giữ 90×45 và đổi phép chiếu sang 0,7071/0,3536, chấp nhận mép lẻ; (b) dùng 96×48 px (1,5× nguyên) với ô 64 WU; (c) dùng 64×32 px đúng Lõi/Art 1.1. → **D-22**

### A-10 · Bình và tài sản khi vào/ra cửa ải
- **Vị trí:** Alpha 1.2 §02.
- **Đề xuất:** snapshot/restore số bình, hạn hiệu lực, vật phẩm, độ bền. → **D-09**

### A-11 · Vùng an toàn có xóa hiệu lực bình
- **Đề xuất:** giữ hiệu lực; vào vùng an toàn đã đầy máu/mana. Gộp **D-09**.

### A-12 · `def` là phần trăm
- **Kết quả:** `def=20` = 20%; giữ tên `defensePercent`.

### A-13 · Dòng ẩn 2 của Kiếm (điều kiện đã rõ)
- **Kết quả:** Hộ Tâm Kính ở Cặp 2 hợp lệ và đồng Hành gốc với nhân vật. Trị số dòng ẩn 2 vẫn thiếu. → **D-10** (partial)

### A-14 · Bảng cặp liên kết (đã rõ)
- **Kết quả:** 5 cặp Hỏa/Thổ/Kim/Thủy/Mộc; mỗi cặp nhận từ cặp trước. Trị số/cộng dồn còn thiếu. → **D-11** (partial)

### A-15 · Bảng EXP theo cấp và max mana
- **Kết quả:** có 5 Bậc và phân giải; vẫn thiếu bảng EXP 1–12, max mana/lực. → **D-12**

### A-16 · Chu kỳ Elite 60 hay 80
- **Trạng thái:** quyết định mở có chủ đích, chốt ở W08.

### A-17 · Phân bổ +5 TGPH
- **Đề xuất:** 3 món × +5 = 15. → **D-13**

### A-18 · Bài B
- **Trạng thái:** thiếu; fixture blocked. → **D-14**

### A-19 · Mã lỗi RPC
- **Đề xuất:** bộ mã trong `ledger.v0.1.json`. → **D-15**

### A-20 · Bảng ghi đối soát
- **Đề xuất:** thêm `ledger_entries` append-only. → **D-16**

### A-21 · Protocol 0x0102 vs 0x0200
- **Vị trí:** Lõi 1.3 §2.4 dùng subprotocol `nhk.v1.2`, version field `0x0102`; Alpha 1.2 §4 nâng lên `0x0200` vì thêm RPC.
- **Đề xuất:** version field `0x0200`; giữ subprotocol `nhk.v1.2` hoặc đổi `nhk.v2.0`. → **D-23**

### A-22 · Trừ bền khi chết
- **Vị trí:** Lõi 1.3 §1.2 nói trừ 10% khi bị hạ; Alpha 1.2 C3 nói Alpha không trừ bền khi chết.
- **Đề xuất:** Alpha 1.2 thắng; ghi rõ luật 10% hoãn sau Alpha.

### A-23 · Manifest lịch sử
- **Vị trí:** Art 1.1 §3.2 có 8 trạng thái, 29 frame/hướng; Art 1.3 §02 rút còn 16 frame/hướng, gộp cast.
- **Đề xuất:** dùng bảng Art 1.3; chỉ giữ frame size/pivot của Art 1.1. Ghi rõ bảng cũ đã bị thay.

### A-24 · Tile 90×45 và pixel art
- **Vấn đề:** 90×45 không chia hết cho 64×32; nếu vẽ tile 90×45 và lặp theo ô 64 WU, mép sẽ lệch 0,5 px. Nếu zoom nguyên 2×, ô thành 180×90, vẫn lệch 1 px so với 181×90,5.
- **Đề xuất:** xem **D-22**; ưu tiên 96×48 hoặc 64×32 để giữ lưới pixel nguyên.

## 6. Ảnh hưởng tới W01

W01 vẫn có thể đóng phần lớn:

1. **Wire**: đã có layout và byte fixture; còn quyết định 0x0201 và subprotocol.
2. **G0**: đã có 7 cổng; còn máy benchmark.
3. **Fixture số**: C8, nhịp đánh, hitstun, thể lực, tiến trình, liên kết, palette, manifest đã có.
4. **Hợp đồng ledger/arena**: không đổi.
5. **Content**: đã có cấu trúc; giá trị trị số/EXP/pool còn chờ Alpha 1.0.
6. **Art**: đã có palette, 14 tiêu chí, frame size/pivot; còn chốt tile/projection và font.

## 7. Việc cần dev quyết ngay

| Ưu tiên | Quyết định | Chặn |
| --- | --- | --- |
| P0 | D-00 cung cấp Alpha 1.0 hoặc duyệt đặc tả thay thế | EXP, pool, giá tẩy, drop, preset, Bài B |
| P0 | D-22 tile 90×45 vs 64×32 vs 96×48 và phép chiếu | W03, map, art |
| P1 | D-02, D-03, D-04, D-06, D-09 | T-REGEN, T-REROLL, T-ARENA |
| P1 | D-20/D-23 0x0201 và subprotocol | W01 wire, W04 |
| P1 | D-18 RNG, D-19 hạ tầng | W01 exit |
| P2 | D-01, D-05, D-13, D-15, D-16, D-21 | Manifest, đặt tên, RPC, đối soát |
| P3 | D-10, D-11, D-12, D-14 | W04–W11 |

## 8. Đề xuất cấu trúc repo

```
docs/source/                     bản gốc, bất biến
docs/w01/                        hồ sơ cổng W01
fixtures/                        fixture số + lịch tick + biên bản duyệt
packages/shared/src/content/     một tệp nguồn số, có configVersion (khi code)
packages/shared/rules/           hàm thuần
server/world|ledger|session|rpc/
client/ui/
tools/qa/
```

Quy ước ID:

- Luật: `R-<MIỀN>-<số>` (ví dụ `R-REGEN-03`).
- Test: giữ `T-DMG`, `T-REGEN`…; bổ sung `T-WIRE`, `T-MANIFEST`, `T-REPLAY`, `T-CONTENT`, `T-TICK`, `T-PERF`, `T-GATE`.
- Fixture: `<miền>.<version>.json`, mỗi ca có `id`, `ruleIds`, `expected`, `derivation`, `status`.
- `configVersion`: semver + hash nội dung.
