# W01 · Duyệt bộ fixture đầu tiên

**Trạng thái:** chờ dev duyệt · **Bộ:** `fixtures/*.v0.1.json` · **configVersion:** `content-0.1.0`

## 0. Mục đích

Đây là hợp đồng số trước khi agent viết code. Mỗi ca ghi rõ đầu vào, kết quả mong đợi, cách suy ra và trạng thái. Agent chỉ được viết module khi fixture tương ứng được duyệt. Fixture đã duyệt là bất biến; mọi thay đổi phải tạo `v0.2` và có nhãn duyệt mới.

## 1. Quy ước trạng thái

| Trạng thái | Nghĩa | Dev cần làm |
| --- | --- | --- |
| `verified` | Số hoặc khẳng định có trong tài liệu và đã kiểm lại bằng máy | Duyệt hoặc bác |
| `derived` | Suy ra từ công thức/câu chữ, có thể có cách hiểu khác | Chốt cách hiểu |
| `blocked` | Thiếu dữ liệu nguồn, không thể tính | Cung cấp tài liệu hoặc duyệt đặc tả thay thế |
| `open` | Quyết định thiết kế có chủ đích, chưa tới hạn | Chốt ở tuần ghi trong ma trận |

## 2. Bộ fixture

| Tệp | Nội dung | Mục | verified | derived | blocked/open | Duyệt ngay? |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `damage.v0.1.json` | C8, bốn fixture gốc, biên làm tròn, tối thiểu 1, giảm Băng Sát | 13 | 9 | 4 | 0 | **Có** |
| `attack-timing.v0.1.json` | Chu kỳ 13/19, Bài A 159/174, TGPH, Bài B | 11 | 9 | 0 | 2 | **Có** (Bài A) |
| `ticks.v0.1.json` | 20 TPS, cửa sổ giao tranh, hồi, hồi sinh, instance, tầm với | 31 | 23 | 8 | 0 | **Có** |
| `regen.v0.1.json` | T-REGEN, ví dụ t=200, hủy ở 360, bình, vùng an toàn, cửa ải | 15 | 10 | 4 | 1 | **Có** |
| `progress.v0.1.json` | 60/500/1.040/1.280, cấp, điểm, HP, kill credit, chết | 17 | 15 | 0 | 2 | **Có** (mốc) |
| `durability.v0.1.json` | 10 đòn, chết, bền 0, sửa, đòn kết liễu | 12 | 8 | 0 | 4 | Một phần |
| `links.v0.1.json` | Thủy/Mộc/Kim, Áo Hỏa → Mũ Thổ, 0/1/2 nguồn, 36% | 16 | 11 | 3 | 3 | Một phần |
| `reroll.v0.1.json` | Preview, reserved slot, loại trừ, hết pool, phí | 15 | 8 | 4 | 3 | Một phần |
| `lock.v0.1.json` | Bốn số dư, lây khóa khi tẩy/sửa/phân giải | 10 | 6 | 3 | 1 | Một phần |
| `arena.v0.1.json` | WON/LOST/ABANDONED, claim, preset, pity, restart | 19 | 15 | 1 | 3 | **Có** (state) |
| `ledger.v0.1.json` | RPC, revision, takeover, claim, DB kill, schema, property | 32 | 27 | 5 | 0 | **Có** |
| `economy.v0.1.json` | 1.000×20, phân vị, kiểm cứng, 4/7 | 22 | 8 | 1 | 13 | Sau |
| `wire.v0.1.json` | 0x0200, opcode, kích thước gói, snapshot, 0x0201 | 16 | 6 | 0 | 10 | **Không** |
| `manifest.v0.1.json` | Drive, phaseFrames, chọn frame, hướng, chiếu, normal, CI | 7 anim + 4 frame + 10 hướng | 5 | 0 | 4 | **Có** (schema) |
| `determinism.v0.1.json` | Seed, replay, cấm nguồn bất định, golden | 5 | 0 | 2 | 3 | **Có** (hợp đồng) |
| `content-requirements.v0.1.json` | Danh mục bảng content cần nhập | 28 bảng | 7 known | 2 | 19 partial/blocked/open | **Có** (checklist) |

Tổng theo trạng thái: **160 verified**, **37 derived**, **39 blocked**, **8 open**; thêm 7 bảng content `known`, 13 bảng `partial` và 12 mục metadata `pending_*`/`required`. Toàn bộ khoảng **275 mục**.

## 3. Phạm vi duyệt ngay (P0 cho W01)

Để mở cổng W01, cần duyệt bốn nhóm:

1. **Số học sát thương và nhịp đánh** — `damage`, `attack-timing`.
2. **Lịch tick và hồi phục** — `ticks`, `regen`.
3. **Hợp đồng sở hữu** — `ledger`, `arena` phần trạng thái/claim.
4. **Manifest và tất định** — `manifest` phần schema, `determinism` phần hợp đồng.

Các nhóm còn lại (`reroll`, `links`, `economy`, art palette, wire) có thể duyệt từng phần khi có tài liệu gốc.

## 4. Kiểm chứng số học tiêu biểu

### 4.1 Sát thương C8

Công thức:

```
dmg = max(1, floor((base + flat) × (10000 + bp) × 100 / (10000 × (100 + def))))
```

| Ca | base | flat | bp | def | Tử số | Mẫu số | Thương | Kết quả |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Nhanh | 45 | 8 | 1000 | 20 | 58.300.000 | 1.200.000 | 48,58 | **48** |
| Nặng | 45 | 22 | 1000 | 20 | 73.700.000 | 1.200.000 | 61,42 | **61** |
| Trảm Nhanh | 140 | 8 | 1000 | 20 | 162.800.000 | 1.200.000 | 135,67 | **135** |
| Trảm Nặng | 140 | 22 | 1000 | 20 | 178.200.000 | 1.200.000 | 148,50 | **148** |
| Biên 99 | 100 | 0 | 99 | 0 | 100.990.000 | 1.000.000 | 100,99 | **100** |
| Biên 100 | 100 | 0 | 100 | 0 | 101.000.000 | 1.000.000 | 101,00 | **101** |
| Biên 101 | 100 | 0 | 101 | 0 | 101.010.000 | 1.000.000 | 101,01 | **101** |
| Tối thiểu | 1 | 0 | 0 | 999 | 1.000.000 | 10.990.000 | 0,09 | **1** |

Điểm cần duyệt: dùng số nguyên basis point, `floor` đúng một lần ở cuối. Ca 148,50 sẽ thành 149 nếu code dùng số thực và đổi thứ tự nhân — fixture này bắt lỗi đó.

### 4.2 Nhịp đánh

- Nhanh: `floor(2000/143) = 13` tick/đòn.
- Nặng: `floor(2000/101) = 19` tick/đòn.
- Bài A Nhanh: `ceil(600/48) = 13` đòn; đòn 13 bắt đầu tick `12×13 = 156`, active `156+3 = 159`.
- Bài A Nặng: `ceil(600/61) = 10` đòn; đòn 10 bắt đầu `9×19 = 171`, active `174`.

Quy ước: đòn đầu bắt đầu tick 0; nếu đánh số từ 1 thì mọi giá trị +1. Cần dev xác nhận quy ước này.

### 4.3 Hồi phục

Với `t = 200`:

| Tick | Trong giao tranh | Được đổi đồ | Hồi |
| ---: | --- | --- | --- |
| 299 | có | không | không |
| 300 | không | có | không |
| 359 | không | có | không |
| 360 | không | có | **có** |
| 380 | không | có | **có** |

Lượng hồi: HP 145 → `max(1, floor(145×5/100)) = 7`; mana 100 → 5. Mana 100 là giả định, cần bảng thật.

### 4.4 Kinh tế loot

- 50% mỗi lần thử, bảo đảm sau 2 lần trượt, tối đa 3 lần/món.
- Số lần thử kỳ vọng: `1 + 0,5 + 0,25 = 1,75`.
- Món trên mỗi lần thử: `1/1,75 = 4/7 ≈ 0,5714`.
- Tài liệu ghi "0,571 món/lượt" — đề xuất đổi thành "món/lần thử" để tránh lẫn với lượt cửa ải.

## 5. Các điểm cần dev chốt ngay trong bộ fixture

| Mã | Nội dung | Ảnh hưởng | Đề xuất |
| --- | --- | --- | --- |
| D-01 | `schemaVersion` manifest là `1.2.0` hay `1.1.0` | CI asset, client | `1.2.0` |
| D-02 | Hồi đầu khi chưa từng giao tranh: +60 hay +160 | T-REGEN, cảm giác vào game | +60 từ lúc spawn/rời thành |
| D-03 | Uống lại bình: nối 60 tick mới hay giữ hạn cũ | T-REGEN, kinh tế bình | nối 60 tick mới |
| D-04 | Giá tẩy lượt 1 `min(1,15)` | T-REROLL | 1 TP + 20 tiền; lượt 15/16 chờ Alpha 1.0 |
| D-05 | "0,571 món/lượt" | T-ECON, đặt tên | 4/7 món/lần thử |
| D-06 | Pity theo nhân vật hay theo món | T-ARENA, T-ECON | theo món, thêm khóa `(character, itemSlot)` |
| D-09 | Bình khi vào/ra cửa ải | T-ARENA | snapshot/restore |
| D-17 | Ô = 64 WU hay 45,25 WU; collider vuông/tròn | W03, map, art | chốt trước W03 |
| D-18 | RNG | W01 exit | PCG32 hoặc xoshiro128\*\*, seed 64-bit |
| D-20 | Snapshot có đủ phase fields hay lên 0x0201 | W01, W04 | chờ Lõi v1.3 |

Danh sách đầy đủ ở `docs/w01/03-open-decisions.md`.

## 6. Quy trình duyệt

1. Dev đọc `fixtures/*.v0.1.json` hoặc bảng trong tài liệu này.
2. Với mỗi tệp, ghi **duyệt**, **duyệt kèm sửa**, hoặc **bác** vào `fixtures/APPROVALS.md`.
3. Nếu sửa: tạo `v0.1.1` hoặc `v0.2`, ghi lý do, cập nhật hash.
4. Agent chỉ bắt đầu module khi tệp fixture tương ứng có trạng thái `approved`.
5. CI sẽ tính hash và chặn PR sửa fixture đã duyệt nếu thiếu nhãn.

## 7. Định nghĩa "fixture đã duyệt"

Một fixture được coi là đã duyệt khi:

- Mọi ca `verified` và `derived` đã được dev đọc và chấp nhận cách hiểu.
- Mọi ca `blocked` đã được đánh dấu rõ là ngoài phạm vi module, hoặc đã có đặc tả thay thế.
- `configVersion` được chốt.
- Hash trong `APPROVALS.md` khớp tệp.
- Không còn câu hỏi mở thuộc phạm vi module sắp code.

## 8. Cách agent dùng fixture

- Sinh test từ `expected`, không từ code.
- Không sửa `expected` để test xanh.
- Mỗi ca thất bại phải chỉ ra luật nào sai, không nới fixture.
- Mutation testing ≥ 80% trên `shared/rules` và `server/ledger`; mutant sống ở phiên, phí, cấp thưởng phải được duyệt riêng.
- Replay cùng seed phải cho cùng hash; nếu khác, dừng và báo.
