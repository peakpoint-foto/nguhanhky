# W01 · Đặc tả thay thế cho phần thiếu của Closed Alpha 1.0

**Trạng thái:** đã duyệt phần lớn 28/11; Bài B chờ replay · **Lý do:** dev xác nhận không có tệp Closed Alpha 1.0.

Theo 03 §03, phần thiếu tài liệu phải có đặc tả thay thế cụ thể được dev duyệt trước khi code. Tài liệu này chỉ chứa **đề xuất**, không phải nguồn gốc. Giá trị nào dev duyệt sẽ được đưa vào `shared/content` với `configVersion` và fixture tương ứng.

## 0. Nguyên tắc

1. Giữ mọi mốc đã kiểm: 60/500/1.040/1.280 EXP; cấp 2/6/9/10; 27 điểm; HP 145; 1 TP + 20 tiền cho lượt tẩy đầu; 50% drop, bảo hiểm sau 2 lần trượt, tối đa 3 lần/món.
2. Không đổi công thức C8, nhịp 13/19, hitstun 4/6, TGPH, hay caps chỉ số.
3. Mọi bảng dưới đây là **đề xuất cân bằng**, phải qua T-ECON và playtest trước khi khóa.
4. Bài B và preset cửa ải cần dev chốt luật, không chỉ số.

## 1. Bảng cấp, EXP, HP, mana, tiềm năng

Đề xuất:

| Cấp | EXP lên cấp | Cộng dồn | HP max | Mana max | Thể lực max (×10) | Điểm tiềm năng |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 60 | 0 | 100 | 46 | 1000 | 0 |
| 2 | 80 | 60 | 105 | 52 | 1000 | 3 |
| 3 | 100 | 140 | 110 | 58 | 1000 | 6 |
| 4 | 120 | 240 | 115 | 64 | 1000 | 9 |
| 5 | 140 | 360 | 120 | 70 | 1000 | 12 |
| 6 | 170 | 500 | 125 | 76 | 1000 | 15 |
| 7 | 180 | 670 | 130 | 82 | 1000 | 18 |
| 8 | 190 | 850 | 135 | 88 | 1000 | 21 |
| 9 | 240 | 1040 | 140 | 94 | 1000 | 24 |
| 10 | 300 | 1280 | 145 | 100 | 1000 | 27 |
| 11 | 360 | 1580 | 150 | 106 | 1000 | 30 |
| 12 | — | 1940 | 155 | 112 | 1000 | 33 |

Công thức:

- `hpMax = 100 + 5 × (level − 1)`.
- `manaMax = 40 + 6 × level`.
- `staminaMax = 100` (lưu ×10 = 1000).
- `potentialPoints = 3 × (level − 1)`.
- Trần cấp 12; EXP vượt trần bỏ.

Kiểm:

- Cấp 2 tại 60; cấp 6 tại 500; cấp 9 tại 1.040; cấp 10 tại 1.280. Khớp 01 §03.
- HP cấp 10 = 145. Khớp 01 phụ lục §2.
- Điểm cấp 10 = 27. Khớp 01 phụ lục §2.
- Mana cấp 10 = 100. Khớp Lõi 1.3 §2.2.

## 2. Tăng trưởng 4 chỉ số tiềm năng

Đề xuất:

| Chỉ số | Công thức | Cấp 1 | Cấp 10 | Cấp 12 |
| --- | --- | ---: | ---: | ---: |
| Sức mạnh | `10 + level` | 11 | 20 | 22 |
| Thân pháp | `10 + level` | 11 | 20 | 22 |
| Sinh khí | `10 + level` | 11 | 20 | 22 |
| Nội lực | `10 + level` | 11 | 20 | 22 |

- Mỗi điểm tiềm năng cộng +1 vào một chỉ số, không hoàn lại trong Alpha.
- Thân pháp cấp 10 = 20 → `bp = 50 × 20 = 1000`, khớp fixture C8 48/61/135/148.
- Tổng 27 điểm ở cấp 10; nếu dồn hết vào Thân pháp, bp tăng 1350, cần test lại T-DMG.

## 3. Trị số dòng trang bị Bậc 1

Đề xuất cho Bậc 1 (cấp 10). Các Bậc sau scale ×2, ×3, ×4, ×5 và sẽ có bảng riêng.

### 3.1 Dòng hiện

| Loại | Khoảng trị số | Trọng số |
| --- | --- | ---: |
| Sinh lực | 10–30 | 10 |
| Nội lực | 3–8 | 10 |
| Sát thương vật lý/nội công | 2–6 | 8 |
| Phòng thủ | 2–6 | 8 |
| Tốc đánh | 1–3% | 5 |
| Chính xác | 2–5 | 6 |
| Né tránh | 1–3% | 5 |
| TGPH | Bậc 1: 5/10/15; domain đầy đủ 5/10/15/20/25 | 5 |
| Hồi sinh lực | 1–3/tick | 4 |
| Tốc chạy | 1–3% | 4 |
| Thể lực | 5–15 | 5 |
| Hồi nội lực | 1–2/tick | 4 |
| May mắn | 1–3 | 4 |
| Kháng tất cả | 1–3% | 3 |

### 3.2 Dòng ẩn

| Loại | Khoảng trị số | Trọng số |
| --- | --- | ---: |
| Kháng nguyên tố | 2–5% | 6 |
| Giảm trúng độc/choáng | 2–5% | 5 |
| Phản đòn cận chiến | 1–3% | 3 |
| Sát thương % | 2–5% | 4 |
| Hút sinh/nội lực | 1–3% | 3 |
| Phá giáp | 2–5 | 4 |
| Độc sát/tick | 1–3 | 3 |
| Bỏ qua né tránh | 1–3% | 2 |
| Băng/hỏa/lôi sát | 2–6 | 4 |
| Sát thương chí mạng | 1–4% | 2 |
| CHSTTNL | 1–3% | 3 |
| Sinh lực tối đa | 10–20 | 4 |
| Nội lực tối đa | 3–8 | 4 |
| Hồi thể lực | 1–3 | 3 |

Quy tắc: không trùng loại dòng trên cùng món; TGPH chỉ sinh trong domain {5,10,15,20,25}; đồ thưởng +5 TGPH (3 món) theo C7.

## 4. Bảng giá tẩy

Đề xuất:

- `tp = min(8, 1 + floor((n − 1) / 2))`.
- `coin = min(160, 20 + 10 × (n − 1))`.
- `n` = số lần tẩy đã dùng + 1; trần ở lần 15, lần 16 giữ nguyên.

| Lượt | TP | Tiền |
| ---: | ---: | ---: |
| 1 | 1 | 20 |
| 2 | 1 | 30 |
| 3 | 2 | 40 |
| 4 | 2 | 50 |
| 5 | 3 | 60 |
| 6 | 3 | 70 |
| 7 | 4 | 80 |
| 8 | 4 | 90 |
| 9 | 5 | 100 |
| 10 | 5 | 110 |
| 11 | 6 | 120 |
| 12 | 6 | 130 |
| 13 | 7 | 140 |
| 14 | 7 | 150 |
| 15+ | 8 | 160 |

Kiểm: lượt 1 = 1 TP + 20 tiền; trần lần 15; lần 16 = lần 15. Khớp 01 phụ lục và Lõi 1.3 §1.1.

## 5. Drop table và pity

Đề xuất:

- Mỗi lần thử: 50% rơi; sau 2 lần trượt, lần thứ 3 bảo đảm; tối đa 3 lần/món.
- Pity theo `(character_id, item_slot)`, bảng `pity_counters`.
- Món bảo đảm của lần thắng đầu **không tăng và không reset** pity của ô đó.
- Pool Bậc 1: Kiếm, Áo, Mũ, Dây chuyền, Hộ Tâm Kính; trọng số bằng nhau 20%.
- Mỗi lần thử chọn **một ô** theo trọng số trước, rồi mới tung 50% cho ô đó; pity tính theo ô đã chọn. Không tung độc lập cho cả 5 ô trong cùng một lần.
- Thắng cửa ải lần đầu: **50 tiền + 1 món bảo đảm** từ pool.
- Phân giải Bậc 1: 1 Tinh Phách. Món bảo đảm của lần thắng đầu phân giải thành 1 TP; 1 TP này là nguồn TP của tuyến hướng dẫn, không cộng thêm TP thưởng.
- Các lần thắng sau: roll 50% + pity; tiền theo bảng thưởng (chưa chốt).

Kiểm tuyến hướng dẫn: 1 TP (phân giải món bảo đảm) + 50 tiền ≥ 1 TP + 20 tiền phí tẩy đầu. Đạt.

## 6. Preset cửa ải

Đề xuất hai preset, cùng 5 món Bậc 1, đầy tài nguyên, không ghi vào túi:

| Preset | Tốc đánh | Sát thương gốc | Ẩn | Sát thương sau ẩn | Ghi chú |
| --- | ---: | ---: | --- | ---: | --- |
| Nhanh | +43% | 48 | +10% | **53** | Vượt trần tốc đánh 12% và trần ẩn 8% |
| Nặng | +1% | 61 | +10% | **67** | Vượt trần ẩn 8% |

- HP 145, mana 100, thể lực 100.
- 48/61 là sát thương trước ẩn, khớp fixture C8 với bp = 1000 (Thân pháp 20). Preset cộng +10% ẩn → bp = 2000, sát thương 53/67.
- **Bài A/B dùng 48/61 trước ẩn** để giữ 13/10 đòn và tick 159/174. Preset thật 53/67 dùng trong T-ARENA, không dùng cho Bài A/B.
- Nhãn HUD: "Preset thử nghiệm — vượt đồ Bậc 1".
- Đối chứng khóa bình, xóa hiệu lực trước tick đầu, không đổi pity, không cấp quyền.
- Lượt có thưởng dùng đồ thật.

## 7. Bài B

Đề xuất luật cụ thể, chờ dev duyệt và replay xác nhận:

- Bia 600 HP, đứng yên, **không chết**; 600 HP chỉ là mốc đo sát thương, không phải điều kiện thắng. Người chơi dùng đánh thường.
- Mỗi đòn trúng lên bia mở một cửa sổ phản công:
  - Telegraph bắt đầu tại `hitTick + 20`, kéo dài 10 tick.
  - Impact tại `hitTick + 30`, active 2 tick.
  - Sát thương phản công 10, hitstun 3 tick.
- Người chơi đứng trong cung phản công và không né; mọi cửa sổ đều hợp lệ.
- Ghi timeline từng cửa sổ: `windowIndex`, `hitTick`, `telegraphStartTick`, `impactTick`, `damage`, `valid`, `playerHpAfter`.
- Kết thúc sau khi cửa sổ của đòn cuối kết thúc. Nếu người chơi chết trước thì thua; nếu cả hai sống, so HP còn lại. Không tính cửa sổ có impact sau khi bài kết thúc.
- Mục tiêu cân bằng: Nhanh có **13 cửa sổ**, Nặng có **10 cửa sổ**; Nặng thắng nhờ nhận ít phản công hơn.
- Replay cùng seed phải cho cùng timeline và cùng người thắng.

Tham số cần replay xác nhận: sát thương phản công 10, hitstun 3, cửa sổ 20/10/2 tick. Nếu hitstun làm lệch số đòn, điều chỉnh hitstun hoặc damage trước khi khóa.

## 8. Elite

Đề xuất Bậc 1:

| Chỉ số | Giá trị |
| --- | ---: |
| HP | 600 |
| Sát thương | 61 |
| Hitstun | 3 |
| Chu kỳ chiêu | 60 tick (phương án 80) |
| Tầm | 172 WU |
| Kích thước frame | 96×96 |

## 9. Độ bền và sửa

Đề xuất Bậc 1:

| Mục | Giá trị |
| --- | ---: |
| Độ bền gốc mỗi món | 100 |
| Số đòn mất 1 bền | 10 |
| Mất bền khi chết | 0 |
| Giá sửa | 1 tiền/điểm bền |
| Miễn phí sửa | đến lần thắng cửa ải đầu |
| Bộ đếm 10 đòn | reset khi sửa món đó; không reset khi đổi đồ |

- Sửa từ 0 khôi phục chỉ số và liên kết.
- Đòn kết liễu vẫn tính hao bền.
- Luật −10% khi chết của Lõi 1.3 hoãn sau Alpha.

## 10. Bảng duyệt

| Mục | Đề xuất | Trạng thái | Ghi chú |
| --- | --- | --- | --- |
| Bảng cấp/EXP/HP/mana | Mục 1 | **đã duyệt 28/11** | khớp 4 mốc |
| Tăng trưởng chỉ số | Mục 2 | **đã duyệt 28/11** | 10+level; Thân pháp 20 ở cấp 10 |
| Trị số dòng | Mục 3 | **đã duyệt placeholder 28/11** | T-ECON sẽ chỉnh |
| Giá tẩy | Mục 4 | **đã duyệt 28/11** | trần lần 15 |
| Drop/pity | Mục 5 | **đã duyệt 28/11** | first win 50 tiền + 1 món bảo đảm |
| Preset | Mục 6 | **đã duyệt 28/11** | Nhanh 53, Nặng 67 sau ẩn |
| Bài B | Mục 7 | **đã soạn, chờ duyệt/replay** | 13/10 cửa sổ, Nặng thắng |
| Elite | Mục 8 | **đã duyệt 28/11** | HP 600, 61 dmg, cycle 60 |
| Độ bền/sửa | Mục 9 | **đã duyệt 28/11** | max 100, 1 tiền/điểm, reset khi sửa |

Mỗi mục duyệt xong sẽ tạo fixture riêng và tăng `configVersion`.
