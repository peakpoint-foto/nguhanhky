# W01 · Duyệt bộ fixture đầu tiên

**Trạng thái:** chờ dev duyệt · **Bộ:** `fixtures/` v0.2 · **configVersion:** `content-0.1.0`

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
| `attack-timing.v0.2.json` | Chu kỳ 13/19, 14 mốc tốc đánh, Bài A 159/174, hitstun, Khinh Công, Bài B | 22 | 18 | 0 | 2 | **Có** |
| `ticks.v0.1.json` | 20 TPS, hồi, map, va chạm, AOI, input, thể lực, instance | 43 | 30 | 9 | 1 | **Có** |
| `regen.v0.1.json` | T-REGEN, ví dụ t=200, hủy ở 360, bình, vùng an toàn, cửa ải | 15 | 13 | 1 | 1 | **Có** |
| `progress.v0.1.json` | 60/500/1.040/1.280, cấp, điểm, HP, kill credit, chết | 17 | 15 | 0 | 2 | **Có** (mốc) |
| `durability.v0.1.json` | 10 đòn, chết, bền 0, sửa, đòn kết liễu | 12 | 8 | 0 | 4 | Một phần |
| `links.v0.2.json` | 5 cặp Hỏa/Thổ/Kim/Thủy/Mộc, Dòng ẩn 1/2, Áo Hỏa → Mũ Thổ, 36% | 24 | 20 | 3 | 1 partial | **Có** (cấu trúc) |
| `stats.v0.1.json` | Clamp, caps, thể lực, 4 dòng hiện, 2 dòng ẩn, 5 Bậc | 18 | 16 | 0 | 2 | **Có** (cấu trúc) |
| `reroll.v0.1.json` | Preview, reserved slot, loại trừ, hết pool, phí | 15 | 8 | 4 | 3 | Một phần |
| `lock.v0.1.json` | Bốn số dư, lây khóa khi tẩy/sửa/phân giải | 10 | 6 | 3 | 1 | Một phần |
| `arena.v0.1.json` | WON/LOST/ABANDONED, claim, preset, pity theo món, restart | 19 | 16 | 1 | 2 | **Có** (state) |
| `ledger.v0.1.json` | RPC, revision, takeover, claim, DB kill, schema, pity, property | 34 | 29 | 5 | 0 | **Có** |
| `economy.v0.1.json` | 1.000×20, phân vị, kiểm cứng, 4/7 | 22 | 8 | 1 | 13 | Sau |
| `wire.v0.2.json` | **0x0201**, 14 opcode, offset/type/size, bit 9/10, 12 byte fixture | 30 | 27 | 1 | 1 resolved | **Có** |
| `gates.v0.1.json` | 7 cổng G0, hồ sơ mạng 80 ms/jitter/1% | 10 | 9 | 0 | 1 | **Có** |
| `manifest.v0.1.json` | Drive, phaseFrames, chọn frame, hướng, 96×48, normal, 14 tiêu chí CI | 10 | 7 | 2 | 1 open + 2 resolved | **Có** (schema) |
| `palette.v0.1.json` | 3 tầng, 51 token hex, màu Hành/telegraph/UI | 1 | 1 | 0 | 0 | **Có** |
| `determinism.v0.1.json` | Seed, replay, cấm nguồn bất định, golden | 5 | 0 | 2 | 3 | **Có** (hợp đồng) |
| `content-requirements.v0.1.json` | Danh mục 28 bảng content cần nhập | 28 | 2 + 8 known | 1 | 3 blocked + 1 open + 13 partial | **Có** (checklist) |

Tổng theo trạng thái: **250 verified**, **32 derived**, **13 blocked**, **0 open**; thêm 1 `proposed` (Bài B chờ replay), 11 `resolved`, 9 `approved`, 8 bảng content `known`, 15 `partial`, 1 `deferred_w4`, 2 `deferred_w5`, 1 `deferred_w7`, 1 `pending_code`, 1 `superseded`. Toàn bộ khoảng **346 mục**.

## 3. Phạm vi duyệt ngay (P0 cho W01)

Để mở cổng W01, cần duyệt bốn nhóm:

1. **Số học sát thương và nhịp đánh** — `damage`, `attack-timing`.
2. **Lịch tick và hồi phục** — `ticks`, `regen`.
3. **Hợp đồng sở hữu** — `ledger`, `arena` phần trạng thái/claim.
4. **Manifest và tất định** — `manifest` phần schema, `determinism` phần hợp đồng.

Nhờ Lõi v1.3 và Art 1.1, các nhóm trước đây bị chặn đã duyệt được: **wire** (đủ layout + byte fixture), **gates** (đủ 7 cổng), **palette** (51 token), **links** (đủ 5 cặp), **stats** (clamp/caps). Các nhóm còn thiếu trị số: `reroll`, `economy`, `content-requirements` phần giá trị.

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

Bổ sung từ Lõi v1.3:

| Chiêu | Windup | Active | Recovery | Cung | Sát thương | Hitstun | Tài nguyên |
| --- | ---: | ---: | ---: | --- | ---: | ---: | --- |
| Đánh thường | 3 | 1 | chu kỳ − 4 | 96 WU / 60° | 45 | 4 | 0 |
| Trảm Phong | 10 | 2 | 4 | 180 WU / 45° | 140 | 6 | 25 mana, CD 80 |
| Khinh Công | 0 | 5 | 1 | 48 WU/bước, 240 WU | 0 | 0 | 40 thể lực, CD 30 |

- 14 mốc tốc đánh: 0→20, 1→19, 6→18, 12→17, 18→16, 26→15, 34→14, 43→13, 54→12, 67→11, 82→10, 101→9, 123→8, 151→7.
- Công thức: `max(7, floor(2000/(100 + atkSpeedPct)))`.
- TGPH: `max(1, baseHitstun − floor(recoveryRating/25))`; hitstun gốc 4/6.
- Tầm với 120 WU = cung 96 WU + bán kính quái 24 WU; Elite 172 WU là tầm riêng.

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

### 4.5 Wire

Đã dựng đủ 14 opcode và 11 byte fixture. Kiểm tự động: tổng byte khớp khai báo.

| Gói | Byte | Trường chính |
| --- | ---: | --- |
| WELCOME | 15 | version, selfId, serverTick, mapId, x, y |
| MOVE_TO | 11 | seq, x, y, clientTickLow |
| CAST_SKILL | 10 | seq, skillId, aimQ, clientTickLow |
| DASH | 9 | seq, dirQ, clientTickLow |
| TELEGRAPH_SPAWN | 22 | castId, startTick, impactTick, casterId, skillId, origin, dirQ |
| COMBAT_EVENT | 19 | serverTick, castId, attacker, target, damage, hitstun, chill |
| ACTION_RESULT | 10 | seq, resolutionTick, outcome |
| PONG | 13 | clientTimeMs, serverTick |
| TELEGRAPH_CANCEL | 9 | castId, serverTick |
| SNAPSHOT_DELTA | biến thiên | header 15 B + entity record |

Điểm cần chốt: snapshot thiếu `phaseStartTick`/`phaseDurationTicks` → **0x0201** (Q-09).

### 4.6 Bảy cổng G0

Đã nhập đủ: `G0-COMBAT-DET`, `G0-SEC-AUTH`, `G0-NET-FEEL`, `G0-PERF-SVR`, `G0-PERF-CLI`, `G0-ART-SHADER`, `G0-PLAYTEST`. Hồ sơ mạng: 80 ms RTT, jitter ±15 ms, mất gói 1%.

## 5. Các điểm cần dev chốt ngay trong bộ fixture

| Mã | Nội dung | Ảnh hưởng | Đề xuất |
| --- | --- | --- | --- |
| D-00 | Không có Closed Alpha 1.0 | EXP, pool, giá tẩy, drop, preset, Bài B | duyệt đặc tả thay thế `05-alpha-1.0-gap-spec.md` |
| D-01 | `schemaVersion` manifest: 1.0.0 / 1.1.0 / 1.2.0 | CI asset, client | `1.2.0` |
| D-02 | Hồi đầu khi chưa từng giao tranh | T-REGEN | **đã chốt +60** |
| D-03 | Uống lại bình | T-REGEN | **đã chốt cửa sổ 60 mới** |
| D-04 | Bảng giá tẩy đầy đủ | T-REROLL | lượt 1 = 1 TP + 20 tiền; chờ bảng |
| D-06 | Pity theo nhân vật hay theo món | T-ARENA, T-ECON | theo món, khóa `(character, itemSlot)` |
| D-09 | Bình khi vào/ra cửa ải | T-ARENA | snapshot/restore |
| D-17/D-22 | Tile 96×48 (1,5×) | W03, map, art | đã chốt; Q-02b chỉ tile, frame giữ cũ |
| D-18 | RNG | W01 exit | PCG32 hoặc xoshiro128\*\*, seed 64-bit |
| D-20/D-23 | 0x0201 và subprotocol | W01, W04 | **đã chốt 0x0201 + `nhk.v1.2`** |

Danh sách đầy đủ và mẫu trả lời ở `docs/w01/04-qa.md`; quyết định gốc ở `docs/w01/03-open-decisions.md`.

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
