# W01 · Ma trận luật → module → test

**Trạng thái:** draft để dev duyệt · **Phiên bản:** 0.1 · **Nguồn:** 01/02/03 trong `docs/source/`

## 0. Cách đọc

| Cột | Ý nghĩa |
| --- | --- |
| ID | Mã luật bất biến, dùng trong code review và PR |
| Luật | Phát biểu kiểm được, không chép nguyên văn |
| Nguồn | Tài liệu + mục; nguồn thiếu ghi rõ |
| Module | Nơi luật sống theo 01 §4 |
| Test | Mã test phải xanh; `T-*` theo tài liệu, chữ thường là test bổ sung |
| Fixture | Tệp trong `fixtures/` |
| Tuần | Tuần implement theo 03 §02 |
| TT | `verified` = có trong tài liệu và đã kiểm; `derived` = suy ra từ công thức, cần dev xác nhận; `blocked` = thiếu nguồn; `open` = quyết định mở |

Quy tắc: một luật chỉ thuộc **một** module sở hữu. Module khác gọi hàm thuần, không chép luật. Mọi luật kinh tế/chỉ số nằm trong `packages/shared/rules` để client preview và server commit chạy cùng code.

## 1. Tick, thế giới, instance

| ID | Luật | Nguồn | Module | Test | Fixture | Tuần | TT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-TICK-01 | 20 tick/giây; 1 tick = 50 ms; mọi luật thời gian tính bằng tick, không dùng ms thực | 01 §02 | `server/world` | T-TICK | `ticks` | W03 | verified |
| R-TICK-02 | Xử lý instance theo ID tăng dần; mỗi instance có EntityStore 256 slot riêng; trần 16 instance/worker | 01 §04 C14 | `server/world` | T-TICK | `ticks` | W03 | verified |
| R-TICK-03 | Nếu p99 tick > 5 ms ở 16 instance thì đo lại ở 8; đạt thì chốt 8 phiên và chia ca | 01 §04 | `server/world` | T-PERF | `ticks` | W06 | verified |
| R-TICK-04 | A* trên lưới 64×64, tính lại mỗi 10 tick; leash 512 WU; tầm quái 100, Kiếm 120, Elite 172 WU | 01 §4, phụ lục §3 | `server/world` | T-TICK, T-DMG | `ticks` | W03 | verified |
| R-TICK-05 | Cờ LOW_OBS thay HIGH_OBS và chặn cả Khinh Công | 01 phụ lục ghi chú v1.1 | `server/world` | T-TICK | `ticks` | W03 | verified |
| R-TICK-06 | Định danh lần sinh là UUID bất biến qua restart; kill credit theo `spawn_id`; không dùng slot EntityStore làm ID lâu dài | 01 §01, §04 | `server/world`, `server/ledger` | T-EXP, T-OWN | `ticks`, `progress` | W03 | verified |
| R-TICK-07 | Một map worker chạy nhiều instance; replay hai instance không lẫn entity hoặc kill credit | 03 §02 W03 | `server/world` | T-TICK, T-REPLAY | `ticks`, `determinism` | W03 | verified |
| R-TICK-08 | Giao tranh = đã gây/nhận sát thương hoặc đang bị quái nhắm trong 100 tick gần nhất; vùng an toàn luôn ngoài giao tranh | 01 phụ lục C11 | `shared/rules` | T-REGEN | `regen` | W05 | verified |

## 2. Hồi phục và bình

| ID | Luật | Nguồn | Module | Test | Fixture | Tuần | TT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-REGEN-01 | `t` = tick cuối gây/nhận sát thương hoặc bị quái nhắm; cập nhật mỗi tick khi còn bị nhắm | 01 §02 | `shared/rules` | T-REGEN | `regen` | W05 | verified |
| R-REGEN-02 | Ra khỏi giao tranh tại `t+100`; hồi lần đầu tại `t+160`; sau đó mỗi 20 tick | 01 §02 | `shared/rules` | T-REGEN | `regen` | W05 | verified |
| R-REGEN-03 | Mỗi thanh cộng `max(1, floor(max × 5/100))`, chặn tại max; HP và mana tính riêng | 01 §02 | `shared/rules` | T-REGEN | `regen` | W05 | verified |
| R-REGEN-04 | Vùng an toàn: ngoài giao tranh, đầy HP/mana ngay, nạp hai ô bình lên 5; ưu tiên cao nhất | 01 §02 | `server/world` | T-REGEN | `regen` | W05 | verified |
| R-REGEN-05 | Cả hai chế độ cửa ải tắt hồi tự nhiên HP và mana | 01 §02 | `shared/rules` | T-REGEN | `regen` | W05 | verified |
| R-REGEN-06 | Spawn/rời thành không có quái nhắm: hồi đầu tại `clockStart + 60`; nếu đã có giao tranh thì `lastCombatTick + 160` | 01 §02, Q-04 | `shared/rules` | T-REGEN | `regen` | W05 | verified |
| R-REGEN-07 | Chết xóa hiệu lực; hồi sinh sau 60 tick tại điểm an toàn; không trừ EXP/bền do chết; hao bền đòn kết liễu vẫn tính | 01 §02 | `server/world` | T-REGEN, T-DUR | `regen` | W05 | verified |
| R-POTION-01 | Hai ô bình ngoài túi 24 ô, mỗi ô tối đa 5; cấp sẵn 5 HP + 5 mana; lưu trên hồ sơ | 01 phụ lục Q3 | `shared/content`, `shared/rules` | T-REGEN | `regen` | W05 | verified |
| R-POTION-02 | Uống hợp lệ tại `u` tiêu 1 bình; cộng +1 mỗi tick từ `u+1` đến `u+60`; chặn trần; mỗi loại tối đa +1/tick | 01 §02 | `shared/rules` | T-REGEN | `regen` | W05 | verified |
| R-POTION-03 | Uống lại trước khi hết tạo cửa sổ 60 tick mới; lịch còn lại bị thay | 01 §02, Lõi 1.3 §1.2, Q-05 | `shared/rules` | T-REGEN | `regen` | W05 | verified |
| R-POTION-04 | Từ chối khi hết bình, hitstun, đã chết hoặc ở đối chứng; không tiêu bình | 01 §02 | `shared/rules` | T-REGEN | `regen` | W05 | verified |
| R-POTION-05 | Đối chứng snapshot/restore bình, hạn hiệu lực, vật phẩm, độ bền; khóa bình; lượt có thưởng dùng bình thật | 01 §02, Q-08 | `server/world` | T-REGEN, T-ARENA | `regen`, `arena` | W08 | verified |
| R-POTION-06 | Xử lý sát thương/chết trước hồi; dùng mã thao tác để retry không uống hai lần; hạn hiệu lực theo đồng hồ server, reconnect không kéo dài | 01 §02 | `shared/rules`, `server/ledger` | T-REGEN, T-OWN | `regen`, `ledger` | W05 | verified |

## 3. Sát thương và nhịp đánh

| ID | Luật | Nguồn | Module | Test | Fixture | Tuần | TT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-DMG-01 | `dmg = max(1, floor((base+flat) × (10000+bp) × 100 / (10000 × (100+def))))`; chia nguyên đúng một lần ở cuối; toàn bộ số nguyên | 01 §03, phụ lục C8 | `shared/rules` | T-DMG | `damage` | W04 | verified |
| R-DMG-02 | `bp = 50 × Thân pháp + bp Kiếm + bp vật lý`; `def` là phần trăm nguyên | 01 phụ lục C8 | `shared/rules` | T-DMG | `damage` | W04 | verified |
| R-DMG-03 | Bốn fixture gốc: 48 / 61 / 135 / 148 | 01 §03 | `shared/rules` | T-DMG | `damage` | W04 | verified |
| R-DMG-04 | Biên làm tròn: def=0, base+flat=100, bp=99/100/101 → 100/101/101; sát thương tối thiểu 1 | 01 §03 | `shared/rules` | T-DMG | `damage` | W04 | verified |
| R-DMG-05 | Tử số lớn nhất trong Alpha dưới 10⁹; không dùng số thực ở bất kỳ bước nào | 01 phụ lục C8 | `shared/rules` | T-DMG | `damage` | W04 | verified |
| R-ATK-01 | Chu kỳ đánh = `floor(2000 / speedPercent)` tick; Nhanh 143% → 13, Nặng 101% → 19 | 01 phụ lục §2 | `shared/rules` | T-DMG | `attack-timing` | W04 | verified |
| R-ATK-02 | Bài A Nhanh: `ceil(600/48)=13` đòn; đòn 13 bắt đầu tick 156, active tick 159 | 01 phụ lục §2 | `shared/rules` | T-DMG | `attack-timing` | W04 | verified |
| R-ATK-03 | Bài A Nặng: `ceil(600/61)=10` đòn; đòn 10 bắt đầu tick 171, active tick 174 | 01 phụ lục §2 | `shared/rules` | T-DMG | `attack-timing` | W04 | verified |
| R-ATK-04 | Bài B: bia 600 HP, mỗi đòn mở cửa sổ phản công tại hit+20/impact+30, damage 10, hitstun 3; mục tiêu 13/10 cửa sổ, Nặng thắng | 01 §03, Gap spec §7 | `shared/rules`, `tools/qa` | T-DMG | `attack-timing` | W04 | verified — replay `tests/tdmg-replay.test.ts` |
| R-ATK-05 | TGPH thuộc {5,10,15,20,25}; giảm hitstun `floor(TGPH/25)` tick; 25 → hitstun Elite 3→2 | 01 phụ lục C7 | `shared/rules` | T-DMG | `attack-timing` | W04 | verified |
| R-ATK-06 | Giảm thời gian Băng Sát: `ceil(base × (10000 − min(bp,8000)) / 10000)` | 01 phụ lục C8 | `shared/rules` | T-DMG | `damage` | W04 | verified |
| R-ATK-07 | Chu kỳ chiêu Elite 60 tick; phương án 80 chỉ bật nếu replay A/B chứng minh | 01 §7 | `shared/content` | T-DMG, T-ARENA | `attack-timing` | W08 | open |

## 4. Tiến trình

| ID | Luật | Nguồn | Module | Test | Fixture | Tuần | TT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-EXP-01 | EXP chặng: Sân tập 60; Ngoại Thành `160 + 8×35`; Khe Đá `180 + 8×45`; Elite `110 + 130` | 01 phụ lục §2 | `shared/content` | T-EXP | `progress` | W05 | verified |
| R-EXP-02 | Cộng dồn 60 / 500 / 1.040 / 1.280 → cấp 2 / 6 / 9 / 10 | 01 §03 | `shared/rules` | T-EXP | `progress` | W05 | verified |
| R-EXP-03 | Cấp 10 có 27 điểm tiềm năng (9 cấp × 3) | 01 phụ lục §2 | `shared/rules` | T-EXP | `progress` | W05 | verified |
| R-EXP-04 | HP gốc cấp 10 = `100 + 9×5 = 145` | 01 phụ lục §2 | `shared/content` | T-EXP | `progress` | W05 | verified |
| R-EXP-05 | Trần cấp 12; chết giữ EXP; kill lặp cùng `spawn_id` không cộng | 01 §01, §6 | `shared/rules`, `server/ledger` | T-EXP | `progress` | W05 | verified |
| R-EXP-06 | Bảng EXP theo cấp 1–12, max mana theo cấp, tăng trưởng chỉ số và cách tiêu điểm tiềm năng | Gap spec §1–2, đã duyệt 28/11 | `shared/content` | T-EXP | `progress` | W05 | approved |
| R-EXP-07 | Mục tiêu nhịp: sân tập 3–5 phút; cấp 10 trong 8–15 phút; build 2 trong 15–25; tẩy đầu trong 60 phút | 01 phụ lục C9 | `tools/qa` | T-EXP, T-ECON | `progress` | W11 | verified |
| R-EXP-08 | Phương án B (`12×25+140`, `12×30+180`) chỉ bật khi trung vị dưới 8 phút; giữ tổng hai khu | 01 §03 | `shared/content` | T-EXP | `progress` | W07 | open |

## 5. Liên kết và độ bền

| ID | Luật | Nguồn | Module | Test | Fixture | Tuần | TT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-LINK-01 | Chu trình Hành: Kim sinh Thủy, Thủy sinh Mộc, Mộc sinh Hỏa, Hỏa sinh Thổ, Thổ sinh Kim | 01 phụ lục C13 (chỉ nêu Thủy→Mộc) | `shared/rules` | T-LINK | `links` | W05 | derived — cần xác nhận đủ năm cặp |
| R-LINK-02 | Dòng ẩn 1 của Kiếm bật khi vũ khí đồng Hành hoặc Hành nhân vật sinh Hành vũ khí; Thủy: Thủy/Mộc bật, Kim tắt | 01 phụ lục C13 | `shared/rules` | T-LINK | `links` | W05 | verified |
| R-LINK-03 | Ma trận 0/1/2 nguồn × hợp lệ/sai ô/thiếu cấp/bền 0; hai đích khác Hành cùng cặp | 01 §6 T-LINK | `shared/rules` | T-LINK | `links` | W05 | verified |
| R-LINK-04 | Áo Hỏa → Mũ Thổ; dòng ẩn Áo cần Cặp 5 (Thắt lưng/Nhẫn dưới), chỉ kiểm bằng fixture GM; tooltip ghi "mở ở mốc sau" | 01 phụ lục C4 | `shared/rules`, `client/ui` | T-LINK | `links` | W05 | verified |
| R-LINK-05 | Hộ Tâm Kính Thủy bật dòng ẩn 2 của Kiếm | 01 §6 T-LINK | `shared/rules` | T-LINK | `links` | W05 | blocked — D-10 |
| R-LINK-06 | Bảng cặp liên kết 1–5 và định nghĩa "cùng cặp" | Lõi 1.3 §1.1 + Gap spec §3 | `shared/content` | T-LINK | `links` | W05 | approved — cặp verified, trị số placeholder đã duyệt |
| R-LINK-07 | Hai Dây chuyền ngẫu nhiên, mỗi món 1/5 Hỏa → xác suất ít nhất một món Hỏa = 36% | 01 phụ lục C5 | `shared/rules` | T-LINK | `links` | W05 | verified |
| R-LINK-08 | Bền 0 tắt liên kết; sửa xong bật lại | 01 §6 T-LINK | `shared/rules` | T-LINK, T-DUR | `links`, `durability` | W05 | verified |
| R-DUR-01 | 10 đòn trúng → −1 bền vũ khí; 10 đòn nhận → −1 bền mỗi món vòng ngoài | 01 phụ lục C3 | `shared/rules` | T-DUR | `durability` | W05 | verified |
| R-DUR-02 | Chết không trừ bền; hao bền của đòn kết liễu vẫn tính; luật −10% của v1.3 hoãn sau Alpha | 01 phụ lục C3 | `shared/rules` | T-DUR | `durability` | W05 | verified |
| R-DUR-03 | Bền về 0 → mất chỉ số sau tick đó; sửa miễn phí trước lần thắng cửa ải đầu | 01 §6 T-DUR, C12 | `shared/rules`, `server/ledger` | T-DUR | `durability` | W05 | verified |
| R-DUR-04 | Độ bền gốc từng món và giá sửa | Gap spec §9, đã duyệt 28/11 | `shared/content` | T-DUR | `durability` | W05 | approved |

## 6. Tẩy và lây khóa

| ID | Luật | Nguồn | Module | Test | Fixture | Tuần | TT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-REROLL-01 | Preview cam kết ô, tập kết quả hợp lệ và phí tại revision đã xem | 01 §04 | `shared/rules` | T-REROLL | `reroll` | W05 | verified |
| R-REROLL-02 | Server chỉ roll khi apply, trong transaction; kết quả xác định phải khớp preview khi revision còn đúng | 01 §04 | `server/ledger` | T-REROLL, T-OWN | `reroll` | W05 | verified |
| R-REROLL-03 | Ghi `reservedAffixIndex`; chặn thao tác lên ô thứ hai | 01 §6 T-REROLL | `shared/ledger` | T-REROLL | `reroll` | W05 | verified |
| R-REROLL-04 | Loại trị số hiện tại khỏi pool; Áo/Mũ/Hộ Tâm Kính chỉ còn 1 loại → preview nói thẳng loại + khoảng trị số | 01 phụ lục C15 | `shared/rules` | T-REROLL | `reroll` | W05 | verified |
| R-REROLL-05 | Hết pool → trả lỗi trước khi trừ phí | 01 §6 T-REROLL | `shared/rules` | T-REROLL | `reroll` | W05 | verified |
| R-REROLL-06 | Giá theo `reroll_count`: lượt 1, 15, 16; lượt 1 = 1 TP + 20 tiền (đề xuất) | 01 phụ lục §2 | `shared/content` | T-REROLL | `reroll` | W05 | blocked — D-04 |
| R-REROLL-07 | Thiếu từng loại số dư → lỗi, không trừ phí; ẩn bước chọn nguồn phí khi chỉ một loại khác 0 | 01 §6 T-REROLL, C6 | `client/ui`, `server/rpc` | T-REROLL | `reroll` | W09 | verified |
| R-LOCK-01 | Bốn số dư `coin_locked`, `coin_open`, `tp_locked`, `tp_open`; tẩy bằng TP khóa → kết quả khóa | 01 §04, §6 T-LOCK | `shared/rules` | T-LOCK | `lock` | W05 | verified |
| R-LOCK-02 | Sửa bằng tiền khóa → khóa; sửa bằng Tiền Vạn → giữ mở; phân giải đồ khóa → Tinh Phách khóa | 01 §6 T-LOCK | `shared/rules` | T-LOCK | `lock` | W05 | verified |
| R-LOCK-03 | Fixture GM cấp đồ mở; Alpha ẩn chọn nguồn phí khi chỉ một loại số dư | 01 phụ lục C6 | `tools/qa` | T-LOCK | `lock` | W10 | verified |
| R-LOCK-04 | Lan khóa khi gộp/tách/ghép: kết quả khóa nếu bất kỳ thành phần nào khóa | Q-28 | `shared/rules` | T-LOCK | `lock` | W09 | verified |

## 7. Sở hữu, phiên, RPC, cửa ải

| ID | Luật | Nguồn | Module | Test | Fixture | Tuần | TT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-OWN-01 | Xác thực `session_owner`, thế hệ lease, `lease_until` theo giờ DB; takeover tăng thế hệ trong transaction | 01 §04 | `server/session` | T-OWN | `ledger` | W04 | verified |
| R-OWN-02 | Logout/gia hạn của phiên cũ không được tác động phiên mới | 01 §04 | `server/session` | T-OWN | `ledger` | W04 | verified |
| R-RPC-01 | Mọi RPC đổi tài sản mang `requestId`, `expectedRevision`, `configVersion` | 01 §04 | `server/rpc` | T-OWN | `ledger` | W05 | verified |
| R-RPC-02 | Tra `operations` trước khi so revision; cùng ID + hash trả kết quả cũ; khác hash báo xung đột | 01 §04 | `server/rpc`, `server/ledger` | T-OWN | `ledger` | W05 | verified |
| R-RPC-03 | Yêu cầu mới kiểm revision/config trong transaction; lỗi trả mã + trạng thái cần tải lại, không thu phí | 01 §04 | `server/rpc` | T-OWN | `ledger` | W05 | verified |
| R-RPC-04 | Hash gồm loại thao tác và tham số nghiệp vụ; một người ghi cho mỗi nhân vật; `SELECT … FOR UPDATE` + revision + session_owner khi commit | 01 §04 | `server/ledger` | T-OWN | `ledger` | W05 | verified |
| R-OWN-03 | Claim trong transaction riêng: khóa quyền nhận + nhân vật, cộng tiền, đưa từng món vào túi hoặc pending, đánh dấu, tăng revision, lưu kết quả, commit | 01 §04 | `server/ledger` | T-OWN | `ledger` | W05 | verified |
| R-OWN-04 | Claim lặp không roll lại, không cấp lại; túi đầy → pending; bằng chứng đầy túi → thắng → mất phản hồi → takeover → retry → nhận đúng một lần | 01 §04 | `server/ledger` | T-OWN | `ledger` | W10 | verified |
| R-OWN-05 | Ràng buộc schema: `items` unique (owner, location, slot) cho bag/equip; `operations` unique (character, request); `reward_claims` unique (character, source); `arena_runs` một RUNNING mỗi nhân vật; `kill_credits` unique (character, spawn); `quest_progress`; `pity_counters` unique (character, item_slot) | 01 §04 | `server/ledger` | T-OWN | `ledger` | W05 | verified |
| R-OWN-06 | Tên nhân vật: NFC + casefold, chỉ chữ và số, cho dấu tiếng Việt, không khoảng trắng, unique toàn server | 01 §04 | `server/ledger` | T-OWN | `ledger` | W07 | verified |
| R-OWN-07 | Property test: mỗi item đúng một chủ và một vị trí; tổng tài sản chỉ đổi theo log | 01 §4 quy trình | `tools/qa` | T-OWN | `ledger` | W10 | verified |
| R-OWN-08 | Đối soát hằng đêm theo loại số dư, itemId, phí, nguồn cấp, nguồn tiêu, quyền thưởng; lệch = dừng mời | 01 §04, §4 | `tools/qa` | T-OWN | `ledger` | W10 | verified |
| R-OWN-09 | Bảng `ledger_entries` append-only có cột nguồn/thu truy vấn được; `operations.result` JSON không đủ | 01 §04, Q-13 | `server/ledger` | T-OWN | `ledger` | W05 | verified |
| R-ARENA-01 | Trạng thái RUNNING → WON/LOST/ABANDONED; cả hai chết cùng tick → LOST; chuyển trạng thái bằng `UPDATE … WHERE state='RUNNING'` | 01 §04 | `server/ledger` | T-ARENA | `arena` | W08 | verified |
| R-ARENA-02 | Thắng có thưởng: trong một transaction khóa nhân vật, chuyển WON một lần, cập nhật `first_arena_win`, pity tối đa một lần cho mỗi `(character, item_slot)`, tạo `reward_claim` duy nhất theo runId kèm roll/tiền/đồ; tiền và đồ ở trạng thái chờ | 01 §04 | `server/ledger` | T-ARENA | `arena` | W08 | verified |
| R-ARENA-03 | Lượt đối chứng chỉ ghi kết quả bài thử; LOST/ABANDONED không cấp quyền; đối chứng không đổi pity | 01 §04, §6 | `server/ledger` | T-ARENA | `arena` | W08 | verified |
| R-ARENA-04 | Preset là trạng thái tạm: mỗi bài bắt đầu cùng preset, đầy tài nguyên, hết hiệu ứng; không ghi vào túi, không ghi hao bền đồ thật; kết thúc trả tài sản thật | 01 §02 | `server/world` | T-ARENA | `arena` | W08 | verified |
| R-ARENA-05 | Ngắt phiên: tick thắng đã phân xử thì xử lý trước ngắt; bỏ trước tick phân xử → ABANDONED | 01 §04 | `server/ledger` | T-ARENA | `arena` | W08 | verified |
| R-ARENA-06 | Khởi động lại: RUNNING không có worker hợp lệ → ABANDONED; quyền thưởng đã commit vẫn nhận được | 01 §04 | `server/ledger` | T-ARENA | `arena` | W08 | verified |
| R-ARENA-07 | Replay sự kiện thắng → cùng quyền nhận; pity đúng sau 2 lần trượt | 01 §6 T-ARENA | `server/ledger` | T-ARENA | `arena` | W08 | verified |
| R-ARENA-08 | Pity theo từng món; khóa `(character_id, item_slot)`; tối đa 3 lần thử/món | 01 §04, Q-06 | `server/ledger` | T-ARENA, T-ECON | `arena` | W08 | verified |

## 8. Kinh tế

| ID | Luật | Nguồn | Module | Test | Fixture | Tuần | TT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-ECON-01 | Sim 1.000 nhân vật × 20 lượt, seed lưu; báo p10/50/90 số dư, số lượt tẩy khả dụng, số lượt tới TGPH ≥ 25, kể cả chưa đạt sau 20 lượt | 01 §03 | `tools/qa` | T-ECON | `economy` | W11 | verified |
| R-ECON-02 | Kiểm cứng: mọi số dư không âm; bảo hiểm tối đa 3 lượt đủ điều kiện/món; đủ phí theo tuyến hướng dẫn | 01 §03 | `shared/rules` | T-ECON | `economy` | W11 | verified |
| R-ECON-03 | Thắng lần đầu nhận 50 tiền + 1 món bảo đảm; 1 TP đến từ phân giải món, đủ phí tẩy lượt 1 | 01 phụ lục §2, Q-23 | `shared/content` | T-ECON | `economy` | W11 | verified |
| R-ECON-04 | Kỳ vọng 4/7 món mỗi lần thử; tối đa 3 lần/món; 50% mỗi lần, bảo đảm sau 2 lần trượt | 01 phụ lục §2 | `shared/rules` | T-ECON | `economy` | W11 | verified |
| R-ECON-05 | Drop table, giá trị phân giải, nguồn thu, trọng số roll | Gap spec §4–6, đã duyệt 28/11 | `shared/content` | T-ECON | `economy` | W11 | approved |

## 9. Wire và giao thức

| ID | Luật | Nguồn | Module | Test | Fixture | Tuần | TT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-WIRE-01 | Giao thức 0x0201; RPC tách kênh tick, opcode 0x20 REQUEST / 0x21 RESPONSE trên cùng WebSocket, payload JSON có schema | 01 §4, Q-09 | `server/rpc`, `client/ui` | T-WIRE | `wire` | W01 | verified |
| R-WIRE-02 | Kích thước gói: WELCOME 15, TELEGRAPH 22, COMBAT_EVENT 19, ACTION_RESULT 10, PONG 13, CANCEL 9 byte; cộng đúng từng trường | 01 phụ lục §2 | `server/rpc` | T-WIRE | `wire` | W01 | blocked — thiếu layout |
| R-WIRE-03 | SNAPSHOT header có `lastResolvedMoveSeq` | 01 phụ lục ghi chú v1.1 | `server/rpc` | T-WIRE | `wire` | W04 | verified |
| R-WIRE-04 | Snapshot 0x0201 thêm bit 9 `phaseStartTick` (u32) và bit 10 `phaseDurationTicks` (u16); cập nhật serializer, byte fixture, handshake | 02 §02, Q-09 | `server/rpc` | T-WIRE, T-MANIFEST | `wire`, `manifest` | W01 | verified |
| R-WIRE-05 | Client/server khác phiên bản từ chối có thông báo | 02 §02 | `server/rpc`, `client/ui` | T-WIRE | `wire` | W04 | verified |

## 10. Manifest hoạt ảnh và art

| ID | Luật | Nguồn | Module | Test | Fixture | Tuần | TT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-MAN-01 | Manifest có `drive: clock|phase`; `ticksPerFrame` chỉ dùng cho clock; phase có `phaseFrames` cho đúng các pha server phát | 02 §02, phụ lục §3.4 | `shared/content`, `client/ui` | T-MANIFEST | `manifest` | W01 | verified |
| R-MAN-02 | Chọn frame `frames[min(k−1, floor(t × k / L))]`; snapshot giữa pha phải xác định được `phaseStartTick` và `phaseDurationTicks`, kể cả hitstun biến thiên | 02 §02 | `client/ui` | T-MANIFEST | `manifest` | W04 | verified |
| R-MAN-03 | Nhân vật 16 frame/hướng × 5 = 80: idle 2, run 4, attack 3, cast 3, hitstun 1, dash 1, dead 2; quái 12 × 5 = 60 | 02 §02, phụ lục §3.4 | `shared/content` | T-MANIFEST | `manifest` | W01 | verified |
| R-MAN-04 | Asset CI từ chối pha thiếu, mảng rỗng, frame sai chỉ số, manifest sai phiên bản | 02 §02 | `tools/qa` | T-MANIFEST | `manifest` | W01 | verified |
| R-MAN-05 | Năm hướng gốc SE/S/E/NE/N + lật SW/W/NW; `i = round(θ/45°) mod 8`; pivot (32,52) khung 64 và (48,76) khung 96; `artScale = max(2, round(2×DPR))` | 02 §3.1, §3.3 | `client/ui`, `tools/qa` | T-MANIFEST, T-ART-CI | `manifest` | W01 | verified |
| R-ART-01 | Pixel 2D, kiếm liền thân, 3 màu palette riêng cho Kiếm tập; không atlas kiếm; không lớp back; gộp head vào body | 02 §01, phụ lục A12 | `tools/qa` | T-ART-CI | `manifest` | W01 | verified |
| R-ART-02 | Normal sinh tự động: khoảng cách tới viền (trần 6 px) + 30% độ sáng diffuse mờ, Sobel, lượng tử 256 hướng; dốc 1,0 nhân vật/quái, 1,5 props; tile phẳng #8080ff; không yêu cầu AI vẽ normal | 02 §3.2 | `tools/qa` | T-ART-CI | `manifest` | W06 | verified |
| R-ART-03 | Diffuse nướng sáng trên-trái + AO nhẹ; đèn động cộng tối đa +60%; basis R/U/B và vị trí pixel tính từ neo chân | 02 §3.2 | `client/ui` | T-ART-CI | `manifest` | W06 | verified |
| R-ART-04 | Telegraph địch đỏ + vạch chéo 6 px chạy 1 px/tick + viền sáng; của mình viền #e0f2fe alpha 0,9 không tô nền; tương phản ≥ 3:1, có ảnh giả lập mù màu đỏ–lục | 02 §3.5 | `client/ui`, `tools/qa` | T-ART-CI | `manifest` | W04 | verified |
| R-ART-05 | Vệt chém là mesh theo đúng hitbox (96 WU/60°, 180 WU/45°), texture 64×8, 4 bậc alpha, thời lượng active + 2 tick mờ; Khinh Công 3 bóng 0,5/0,3/0,15 #e0f2fe | 02 §3.5 | `client/ui` | T-ART-CI | `manifest` | W04 | verified |
| R-ART-06 | Tải lạnh < 4 MB, cảnh báo > 2,5 MB; tách manifest tải lạnh/tải nền; đo từ mở trang cache sạch đến `control_ready` | 02 §03, §7 CI 13 | `client/ui`, `tools/qa` | T-PERF | `manifest` | W06 | verified |
| R-ART-07 | Tám tiêu chí CI 7–14 (khung chuẩn, chân chạm đất, mask normal, phaseFrames, font 134 chữ, tương phản, dung lượng, giấy phép từng file) | 02 §07 | `tools/qa` | T-ART-CI | `manifest` | W06 | verified |
| R-ART-08 | Sáu tiêu chí CI 1–6 và bảng palette hex | Art 1.1 | `tools/qa` | T-ART-CI | `manifest` | W01 | blocked |
| R-ART-09 | Font Google Fonts đủ 134 chữ cái có dấu, dấu chồng không chạm dòng trên; chốt trước tuần 5 | 02 §01, §7 CI 11 | `client/ui` | T-ART-CI | `manifest` | W05 | verified |
| R-ART-10 | Sổ nguồn từng file: URL, giấy phép, ghi công, công cụ AI/model; đọc điều khoản Gemini trước hết tuần 1 | 02 §4.4, §7 CI 14 | `tools/qa` | T-ART-CI | `manifest` | W01 | verified |

## 11. Content và tất định

| ID | Luật | Nguồn | Module | Test | Fixture | Tuần | TT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-CONTENT-01 | Một tệp nguồn số duy nhất trong `shared/content`, có `configVersion`; tài liệu trỏ tới tệp thay vì lặp số | 01 phụ lục §1 | `shared/content` | T-CONTENT | `content-requirements` | W01 | verified |
| R-CONTENT-02 | `configVersion` dạng `content-<semver>+<8 hash>`; mọi RPC và telemetry mang chuỗi đầy đủ | 01 §04, phụ lục §1, Q-12 | `shared/content`, `server/rpc` | T-CONTENT, T-OWN | `content-requirements` | W01 | verified |
| R-REPLAY-01 | Cùng seed + cùng input + cùng configVersion → cùng chuỗi trạng thái; PCG32, seed 64-bit, 3 stream; cấm `Math.random`, đồng hồ thực, thứ tự object không xác định | 03 §02 W01, Q-10 | `tools/qa` | T-REPLAY | `determinism` | W01 | verified |

## 12. Tổng hợp theo module

| Module | Số luật | Test chính | Ghi chú |
| --- | ---: | --- | --- |
| `shared/content` | 9 | T-EXP, T-REROLL, T-CONTENT | Phần lớn đã duyệt gap spec |
| `shared/rules` | 34 | T-DMG, T-REGEN, T-LINK, T-DUR, T-REROLL, T-LOCK, T-EXP | Nơi chạy mutation ≥ 80% |
| `server/world` | 12 | T-TICK, T-REGEN, T-ARENA | Instance, AI, spawn |
| `server/ledger` | 17 | T-OWN, T-ARENA, T-REROLL | Nơi chạy mutation ≥ 80%; cần Postgres thật |
| `server/session` | 2 | T-OWN | Lease/takeover |
| `server/rpc` | 6 | T-OWN, T-WIRE | requestId/revision/config |
| `client/ui` | 7 | T-MANIFEST, T-ART-CI, T-REROLL | Preview dùng chung rules |
| `tools/qa` | 8 | T-ECON, T-REPLAY, T-ART-CI, T-PERF | Fixture GM, replay, đối soát |

## 13. Tổng hợp theo test

| Test | Luật phủ | Fixture | Chạy ở |
| --- | --- | --- | --- |
| T-DMG | R-DMG-01…05, R-ATK-01…07 | `damage`, `attack-timing` | Unit mỗi commit |
| T-REGEN | R-REGEN-01…07, R-POTION-01…06 | `regen` | Unit mỗi commit |
| T-EXP | R-EXP-01…08, R-TICK-06 | `progress` | Unit + replay |
| T-LINK | R-LINK-01…08 | `links` | Unit + property |
| T-DUR | R-DUR-01…04, R-LINK-08 | `durability` | Unit + sim |
| T-REROLL | R-REROLL-01…07 | `reroll` | Unit |
| T-LOCK | R-LOCK-01…04 | `lock` | Unit |
| T-OWN | R-OWN-01…09, R-RPC-01…04 | `ledger` | Tích hợp + bơm lỗi, hằng đêm |
| T-ARENA | R-ARENA-01…08 | `arena` | Tích hợp |
| T-ECON | R-ECON-01…05, R-EXP-07 | `economy` | `tests/econ-sim.test.ts` + `npm run econ:sim` trong CI; mô phỏng provisional, fixture vẫn `blocked` |
| T-WIRE | R-WIRE-01…05 | `wire` | Unit + byte fixture |
| T-MANIFEST | R-MAN-01…05, R-ART-07 | `manifest` | CI asset |
| T-ART-CI | R-ART-01…10 | `manifest` | CI asset |
| T-TICK | R-TICK-01…08 | `ticks` | Unit + replay |
| T-REPLAY | R-REPLAY-01, R-TICK-02/07 | `determinism` | W01 exit |
| T-CONTENT | R-CONTENT-01…02 | `content-requirements` | CI mỗi commit |

## 14. Phủ cổng W01

W01 ra khi clean checkout chạy fixture mẫu và replay cùng seed cho cùng kết quả. Phạm vi W01:

| Hạng mục W01 | Luật liên quan | Trạng thái fixture |
| --- | --- | --- |
| Nhập nguồn, ghi phiên bản/vị trí | — | Đã nhập Lõi 1.1/1.3, Art 1.1; Alpha 1.0 không có, đang duyệt gap spec |
| Ma trận luật → module → test | tất cả | Bản này |
| Fixture số và lịch tick | T-DMG, T-REGEN, T-EXP, T-TICK, T-DUR, T-LINK, T-REROLL, T-LOCK, T-ARENA, T-ECON | Bộ `fixtures/` v0.1 |
| `configVersion` | R-CONTENT-01/02 | Đã chốt semver+hash |
| CI | T-* | Đề xuất pipeline, chờ hạ tầng |
| DB thử | T-OWN, T-ARENA | Đã chốt Postgres 16 |
| Manifest schema | T-MANIFEST | Đã có schema + ca kiểm |
| Trace combat tối thiểu | T-TICK, T-DMG | Chờ chốt tick/ô |
| Replay cùng seed | T-REPLAY | Hợp đồng đã có, hash chờ code |
| Placeholder | R-ART-01 | Checklist, chưa dựng |
| Art: checklist nguồn + khung 5 hướng | R-ART-10, R-MAN-05 | Checklist, chưa dựng |

## 15. Bổ sung sau khi nhập Lõi v1.3 và Art 1.1

Nguồn mới: `docs/source/05-Thiet-Ke-Loi-v1.3.md`, `docs/source/06-Art-Bible-1.1.md`. Lõi v1.1 chỉ để tham khảo lịch sử, không dùng số khi xung đột.

### 15.1 Quyết định/điểm đã giải quyết

| Mã | Trước | Nay | Nguồn |
| --- | --- | --- | --- |
| D-07 | 96 WU vs 120 WU mơ hồ | 96 WU là bán kính cung đánh thường; 120 WU = 96 + bán kính quái 24 | Lõi 1.3 §2.2, §2.1 |
| D-08 | Thiếu 3/7 cổng G0 | Đủ 7 cổng và ngưỡng: COMBAT-DET, SEC-AUTH, NET-FEEL, PERF-SVR, PERF-CLI, ART-SHADER, PLAYTEST | Lõi 1.3 §3 |
| D-10 | Thiếu định nghĩa Dòng ẩn 2 | Điều kiện: Hộ Tâm Kính ở Cặp 2 hợp lệ và đồng Hành gốc với nhân vật; trị số vẫn thiếu | Lõi 1.3 §1.1 |
| D-11 | Thiếu bảng cặp | Đủ 5 cặp: 1 Hỏa, 2 Thổ, 3 Kim, 4 Thủy, 5 Mộc; mỗi cặp nhận từ cặp trước | Lõi 1.3 §1.1 |
| D-20 | Chưa biết có cần 0x0201 | **Đã chốt 0x0201**, thêm bit 9/10; giữ subprotocol `nhk.v1.2` | Lõi 1.3 §2.4, Art 1.3 §02, Q-09 |
| Palette | Thiếu bảng hex | Đủ 3 tầng, 51 token, màu Hành, telegraph, UI | Art 1.1 §2 |
| 6 kiểm asset | Thiếu 1–6 | Đủ 14 tiêu chí CI | Art 1.1 §6.2 |
| D-17 | Ô/WU mâu thuẫn | Dev chốt ô = 64 WU, tile 96×48 px (1,5×); Q-02b chỉ tile, frame giữ cũ | Quyết định dev 28/11 |

### 15.2 Luật bổ sung

| ID | Luật | Nguồn | Module | Test | Fixture | Tuần | TT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-TICK-10 | Map 64×64 ô, mỗi ô 64 WU, tọa độ 0..4095; cờ BLOCKED/SAFE_ZONE/MOB_ZONE/LOW_OBS; LOW_OBS chặn đi bộ và Khinh Công, cho đạn tầm xa đi qua | Lõi 1.3 §2.1 | `server/world` | T-TICK | `ticks` | W03 | verified |
| R-TICK-11 | Player radius 20 WU, mob 24 WU; thực thể đi xuyên nhau; va chạm cứng chỉ với BLOCKED/LOW_OBS/biên; trượt theo từng trục | Lõi 1.3 §2.1 | `server/world` | T-TICK | `ticks` | W03 | verified |
| R-TICK-12 | Đi bộ 11 WU/tick; Băng Sát −35% tốc; thể lực thang ×10 max 1000, +15/tick, khi Băng Sát luân phiên +7/+8 | Lõi 1.3 §2.1, §2.2 | `shared/rules` | T-TICK | `ticks`, `stats` | W03 | verified |
| R-TICK-13 | Spatial grid 256 WU; AOI 768 WU; mở rộng truy vấn cung theo bán kính collider mục tiêu 24 WU | Lõi 1.3 §2.3 | `server/world` | T-TICK | `ticks` | W03 | verified |
| R-TICK-14 | Buffer 3 tick; tối đa 25 message/giây/socket; giữ 32 lệnh; hiệu chỉnh <2 WU bỏ, 2–48 WU mượt 100 ms, >48 WU snap; nội suy 100 ms | Lõi 1.3 §2.4 | `client/ui`, `server/rpc` | T-TICK, T-WIRE | `ticks` | W04 | verified |
| R-ATK-08 | Đánh thường: windup 3, active 1, recovery = chu kỳ − 4; cung 96 WU/60°, 45 sát thương, 4 hitstun | Lõi 1.3 §2.2 | `shared/rules` | T-DMG | `attack-timing` | W04 | verified |
| R-ATK-09 | Trảm Phong: windup 10, active 2, recovery 4; cung 180 WU/45°, 140 sát thương, 6 hitstun, Băng Sát 60 tick, 25 mana, cooldown 80 | Lõi 1.3 §2.2 | `shared/rules` | T-DMG | `attack-timing` | W04 | verified |
| R-ATK-10 | Khinh Công: active 5, mỗi bước ≤48 WU, recovery 1, tổng 240 WU, 40 thể lực, cooldown 30, không i-frame | Lõi 1.3 §2.2 | `shared/rules` | T-DMG | `attack-timing` | W04 | verified |
| R-ATK-11 | Tốc đánh 0–200%; chu kỳ `max(7, floor(2000/(100+pct)))`; 14 mốc 0..151 → 20..7 tick | Lõi 1.3 §2.2 | `shared/rules` | T-DMG | `attack-timing` | W04 | verified |
| R-ATK-12 | Hitstun khóa đi bộ/cast/dash, ngắt windup và dash, xóa buffer; đòn đã phát giữ hiệu lực; nhiều hitstun/Băng Sát lấy hạn xa nhất | Lõi 1.3 §2.2 | `shared/rules` | T-DMG | `attack-timing` | W04 | verified |
| R-ATK-13 | Một mục tiêu tối đa một cú trúng mỗi lần thi triển; bỏ cặp đánh nếu một bên ở ô an toàn; tâm/hướng khóa lúc windup | Lõi 1.3 §2.2 | `shared/rules` | T-DMG | `attack-timing` | W04 | verified |
| R-ATK-14 | Chỉ tiêu tài nguyên và bắt đầu cooldown ở tick thực thi; lệnh bị từ chối/hết hạn giữ tài nguyên; chiêu đã bắt đầu bị ngắt giữ phí và cooldown | Lõi 1.3 §2.2 | `shared/rules` | T-DMG | `attack-timing` | W04 | verified |
| R-STAT-01 | Chỉ số dùng `clamp((Base+ΣFlat)×(1+ΣPct), Min, Max)`; trần kháng 75% (âm −50%), tốc đánh 0–200%, giảm thời gian hiệu ứng 80% | Lõi 1.3 §1.1 | `shared/rules` | T-DMG | `stats` | W05 | verified |
| R-STAT-02 | Thể lực thang ×10, max 1000, +15/tick, Băng Sát +7/+8, chặn trần sau mỗi tick | Lõi 1.3 §2.2 | `shared/rules` | T-DMG | `stats`, `ticks` | W04 | verified |
| R-AFFIX-01 | 4 dòng hiện theo ô; không trùng loại trên cùng món; danh sách loại theo ô | Lõi 1.3 §1.2 | `shared/content` | T-REROLL | `stats` | W05 | verified |
| R-AFFIX-02 | 2 dòng ẩn theo Hành món; 5 Bậc cấp 10/30/50/70/90; phân giải 1/3/8/20/50 Tinh Phách | Lõi 1.3 §1.2 | `shared/content` | T-REROLL, T-ECON | `stats` | W05 | verified |
| R-GATE-01 | Bảy cổng G0 với kịch bản/ngưỡng: COMBAT-DET, SEC-AUTH, NET-FEEL, PERF-SVR, PERF-CLI, ART-SHADER, PLAYTEST | Lõi 1.3 §3 | `tools/qa` | T-PERF, T-REPLAY | `gates` | W06 | verified |
| R-GATE-02 | Hồ sơ mạng 80 ms RTT, jitter ±15 ms, mất gói 1%; đo cả mạng sạch; đạt cả 7 cổng trên cùng build | Lõi 1.3 §3 | `tools/qa` | T-PERF, T-REPLAY | `gates` | W06 | verified |
| R-ART-11 | Sáu tiêu chí asset 1–6: manifest, đồng bộ atlas, alpha nhị phân, normal hợp lệ, tải lạnh <4 MB, giấy phép | Art 1.1 §6.2 | `tools/qa` | T-ART-CI | `manifest` | W01 | verified |
| R-ART-12 | Palette 3 tầng, 51 token hex; màu Hành, telegraph, UI, LOW_OBS/BLOCKED | Art 1.1 §2 | `client/ui` | T-ART-CI | `palette` | W01 | verified |

### 15.3 Cập nhật trạng thái dòng cũ

| ID | Trạng thái mới | Ghi chú |
| --- | --- | --- |
| R-TICK-04 | verified | 96 WU cung + 24 WU collider quái = 120 WU; Elite 172 WU |
| R-TICK-05 | verified | LOW_OBS chặn đi bộ và Khinh Công, cho đạn tầm xa |
| R-ATK-01 | verified | 14 mốc tốc đánh; công thức `max(7, floor(2000/(100+pct)))` |
| R-ATK-05 | verified | Hitstun gốc: đánh thường 4, Trảm 6; TGPH `max(1, base − floor(RR/25))` |
| R-LINK-05 | partial | Điều kiện Dòng ẩn 2 đã rõ; trị số còn thiếu |
| R-LINK-06 | partial | Bảng 5 cặp đã rõ; trị số/cộng dồn còn thiếu |
| R-WIRE-02 | verified | Đủ offset/type/size từng gói; byte fixture trong `wire` |
| R-WIRE-04 | verified | Đã chốt 0x0201, thêm bit 9/10 |
| R-ART-07 | verified | Đủ 14 tiêu chí CI (6 gốc + 8 mới) |
| R-ART-08 | verified | Palette đã nhập |
| R-DUR-02 | verified | Alpha 1.2 thắng: không trừ bền khi chết; Lõi 1.3 −10% bị hoãn |
| R-REROLL-06 | partial | Biết giá tăng lũy tiến và chạm trần ở lần 15; chưa có bảng giá |
| R-EXP-06 | blocked | Có 5 Bậc và phân giải; vẫn thiếu bảng EXP theo cấp/max mana |

### 15.4 Tổng hợp lại

| Hạng mục | Trước | Sau |
| --- | ---: | ---: |
| Luật trong ma trận | 113 | 133 |
| Nguồn gốc đã nhập | 3 | 5 (Lõi 1.1/1.3, Art 1.1; Alpha 1.0 không có, gap spec đã duyệt phần lớn) |
| Cổng G0 có ngưỡng | 4 tên, rời rạc | 7/7 |
| Kích thước gói wire có layout | 0/6 | 6/6 + 4 gói C2S + snapshot |
| Tiêu chí asset CI | 8/14 | 14/14 |
| Palette | 0 token | 51 token |
