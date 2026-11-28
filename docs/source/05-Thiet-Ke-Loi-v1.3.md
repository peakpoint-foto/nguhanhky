# Ngũ Hành Ký — Thiết Kế Lõi và Đặc Tả Giai Đoạn 0

**Phiên bản:** 1.3  
**Thể loại:** Web MMORPG võ hiệp 2D isometric, server-authoritative  
**Ngăn xếp dự kiến:** TypeScript, pnpm workspaces, Node.js 22, uWebSockets.js, Vite, PixiJS v8 WebGL2  
**Trạng thái:** Đặc tả để triển khai prototype. Các ngưỡng chất lượng chờ xác nhận bằng đo tải và playtest.

## 1. Thiết kế lõi

| Trụ cột | Định hướng |
|---|---|
| Nhịp độ và Auto | Tiến trình chậm, Đồ Xanh `4 hiện + 2 ẩn` làm trung tâm. Dự kiến 2 giờ Auto/ngày phía server, thưởng EXP, tiền khóa và nguyên liệu khóa. Đồ Xanh giao dịch được và Bí Kíp đến từ hoạt động chơi tay. Trước Beta, kiểm tra lợi ích gián tiếp từ EXP và việc dùng vật liệu khóa lên đồ giao dịch được. |
| Nhân vật và build | Vô Môn Phái. Chọn một trong 5 Hành gốc, dùng Tâm Pháp Chủ Đạo thuộc Hành và đổi Vũ Khí Trung Cung ngoài giao tranh. Thiết kế hai nhánh Tâm Pháp mỗi Hành, mở dần từ một nhánh. Đổi nóng hai vũ khí thuộc phạm vi xem xét ở Season 2. Vũ khí khóa theo Cấp độ của 5 Bậc; 4 chỉ số Tiềm Năng nhân sát thương theo nhóm vũ khí và giữ chung 1 bảng mốc tốc đánh 20 TPS. |
| Chiến đấu | Click-to-Move, đánh thường theo mốc tốc đánh, xen đại chiêu có cảnh báo mặt đất. Khinh Công phục vụ định vị và có thể chịu sát thương suốt hành trình. Thời gian cảnh báo 500 ms là điểm xuất phát của Kiếm. Dải 400–650 ms chỉ dùng khi mở rộng sau playtest. |
| Trang bị | Đồ Xanh là tầng trang bị đích (`4 dòng hiện + 2 dòng ẩn`, chia 5 Bậc ứng với cấp 10, 30, 50, 70, 90). Phân giải lấy Tinh Phách phẳng để tẩy trị số dòng hiện có hoặc tẩy loại dòng ở ô bảo lưu duy nhất (`reservedAffixIndex`), khóa cứng 5 ô còn lại ngay khi chọn ô đầu tiên; chi phí tăng lũy tiến và chạm trần ở lần 15. Áp dụng Luật Lây Khóa nếu dùng Tinh Phách khóa hoặc Tiền khóa lên đồ mở. |
| Sàn và chống RMT | Giao dịch qua sàn. Nguyên liệu, Tinh Phách mở và Bí Kíp dùng sổ lệnh ẩn danh. Đồ Xanh hiếm (Bậc 4–5, đủ 6 dòng, có ít nhất 1 Dòng Lõi) dùng đấu giá 12 giờ theo giá đặt, gia hạn 5 phút gần giờ chốt với tổng gia hạn tối đa 60 phút. Đồ Xanh phổ thông dùng Mua đứt kèm độ trễ niêm yết ngẫu nhiên 15–30 phút và trần giá theo Bậc. Dùng giá vượt 5 lần trung vị của nhóm so sánh đủ dữ liệu làm tín hiệu rà soát. Sàn cần escrow, hoàn tiền, quyết toán an toàn khi retry và nhật ký giao dịch. |
| F2P | Tài khoản miễn phí có hạn mức đăng bán cơ bản, với điều kiện tiến trình như tài khoản trả phí. Thẻ Hành Hiệp dự kiến 69–99 nghìn đồng/tháng, tập trung vào ngoại trang và tiện ích đã đánh giá tác động kinh tế. Duyệt từng lợi ích theo khả năng làm tăng tốc độ tích lũy sức mạnh. |
| Quy mô | 100–120 người/worker là mục tiêu cần benchmark. Bãi thường có thể phân kênh. Vùng Đỏ và Boss hướng tới một kênh, cần chốt quy tắc nhận người khi đầy. Biên Quan Tranh Bá dự kiến 30v30. Công Thành dự kiến ba khu 30v30, có điều kiện kiểm chứng điều phối người chơi và kết quả liên khu. |
| IP | Dùng tên, nội dung và tài nguyên có nguồn gốc rõ ràng. Lưu thông tin giấy phép và rà soát riêng thuật ngữ, UI, hình ảnh, âm thanh và nội dung trước phát hành. |

### 1.1. Bát Quái Hộ Thể và Trung Cung Binh Khí

- **Vòng ngoài:** 10 món phòng ngự và phụ kiện, gồm 5 cặp chạy theo vòng Mộc → Hỏa → Thổ → Kim → Thủy → Mộc. Hộ Tâm Kính đảm nhiệm vị trí phòng ngự trước đây gắn với vũ khí. Giao diện hiển thị dây nối kích ẩn theo cặp khi trỏ vào từng ô.
  - **Cặp 1:** Áo (`armor`) + Dây chuyền (`amulet`) — nhận kích từ Cặp 5.
  - **Cặp 2:** Mũ (`helm`) + Hộ Tâm Kính (`heart_mirror`) — nhận kích từ Cặp 1.
  - **Cặp 3:** Giày (`boots`) + Nhẫn trên (`ring_top`) — nhận kích từ Cặp 2.
  - **Cặp 4:** Bao tay (`bracer`) + Ngọc bội (`pendant`) — nhận kích từ Cặp 3.
  - **Cặp 5:** Thắt lưng (`belt`) + Nhẫn dưới (`ring_bottom`) — nhận kích từ Cặp 4.
- **Trung Cung:** Vũ khí nằm độc lập ở tâm sơ đồ, kích ẩn Dòng ẩn 1 khi đồng Hành với nhân vật hoặc được Hành gốc của nhân vật sinh ra, và kích ẩn Dòng ẩn 2 khi Hộ Tâm Kính ở Cặp 2 đang hợp lệ và đồng Hành gốc với nhân vật. Đổi vũ khí ngoài giao tranh giữ nguyên điều kiện kích ẩn của vòng ngoài.
- **Luật kích 2 dòng ẩn (`4 hiện + 2 ẩn`):** Một món trang bị được coi là hợp lệ (`isFunctional`) khi mặc đúng ô, đủ cấp yêu cầu và có độ bền $> 0$ (độ bền về `0` mất toàn bộ chỉ số và mất tư cách kích hoạt cặp sau). Ở vòng ngoài, có $\ge 1$ món hợp lệ ở cặp trước mang đúng Hành sinh mở Dòng ẩn 1; đủ $2$ món hợp lệ mang đúng Hành sinh mở tiếp Dòng ẩn 2.
- **Thứ tự tính chỉ số và trần cứng:** Áp dụng công thức $\text{clamp}\big((\text{Base} + \sum \text{Flat}) \times (1 + \sum \text{Pct}),\ \text{Min},\ \text{Max}\big)$ với trần cứng Kháng ngũ hành 75% (âm không quá -50%), tốc đánh 0–200%, giảm thời gian hiệu ứng tính toán tối đa 80%, và TGPH áp vào công thức `max(1, baseHitstun - floor(recoveryRating/25))`.

### 1.2. Bể thuộc tính, 5 loại vũ khí và vật phẩm tiêu hao

- **Phân bậc trang bị (5 Bậc — cấp 10, 30, 50, 70, 90):** Phân giải lấy Tinh Phách trả về lượng tăng dần theo Bậc (1 / 3 / 8 / 20 / 50).
- **4 Dòng hiện theo ô:** Khóa theo từng loại ô (Vũ khí: sát thương vật lý/nội công, tốc đánh %, chính xác, sinh/nội lực; Áo/Mũ/Hộ Tâm Kính: sinh lực, phòng thủ, TGPH, né tránh, hồi sinh lực; Giày: tốc chạy %, né tránh, sinh lực, thể lực, TGPH; Bao tay/Thắt lưng: sinh lực, nội lực, phòng thủ, chính xác, TGPH; Dây chuyền/Nhẫn/Ngọc bội: sinh/nội lực, hồi nội lực, chính xác, may mắn, kháng tất cả trên dây chuyền). Không trùng loại dòng trên cùng 1 món.
- **2 Dòng ẩn theo Ngũ Hành món đồ:**
  - *Kim:* Kháng độc %, giảm trúng độc %, phản đòn cận chiến (đồ thủ/phụ kiện); sát thương vật lý %, hút sinh lực %, phá giáp (vũ khí).
  - *Mộc:* Kháng lôi %, giảm choáng %, sinh lực tối đa (đồ thủ/phụ kiện); độc sát theo tick, hút nội lực %, bỏ qua né tránh (vũ khí).
  - *Thủy:* Kháng hỏa %, giảm thời gian làm chậm %, nội lực tối đa (đồ thủ/phụ kiện); băng sát, hút sinh/nội lực % (vũ khí).
  - *Hỏa:* Kháng băng %, giảm thời gian làm chậm %, hồi thể lực (đồ thủ/phụ kiện); hỏa sát, sát thương chí mạng %, hút nội lực % (vũ khí).
  - *Thổ:* Kháng vật lý (phòng thủ %), CHSTTNL %, giảm choáng % (đồ thủ/phụ kiện); lôi sát, CHSTTNL %, sát thương nội công % (vũ khí).
- **5 Vũ khí & 4 Tiềm Năng (Sức mạnh, Thân pháp, Sinh khí, Nội lực):** Tất cả chỉ khóa theo cấp của 5 Bậc và dùng chung 1 bảng 14 mốc 20 TPS. Sức mạnh nhân sát thương Đao/Thương; Thân pháp nhân sát thương Kiếm/Ám Khí và tăng chính xác/né tránh; Sinh khí tăng sinh lực; Nội lực nhân sát thương Chưởng và tăng nội lực.
- **Dược phẩm, độ bền và Bí Kíp:** Bình hồi máu/mana hồi theo tick trong 60 tick (3 giây), không cộng dồn (uống bình cùng loại chỉ làm mới thời lượng; bình cấp cao hơn ghi đè trị số hồi/tick). Độ bền giảm khi chiến đấu và trừ 10% khi bị hạ gục (không trừ chết ở đấu trường sự kiện); về `0` mất chỉ số và đứt kích ẩn tới khi sửa bằng tiền khóa hoặc Tiền Vạn. Bí Kíp và Tâm Pháp là vật phẩm tiêu hao học vĩnh viễn vào nhân vật.

## 2. Phạm vi Giai đoạn 0

**Mục tiêu:** Người chơi đọc được hai nhịp combat của Kiếm, hiểu lý do trúng đòn và có thể chủ động né dưới mạng mục tiêu.

- Một map **Thanh Khê Trấn – Ngoại Thành**, một vũ khí **Kiếm**, một loại quái và ba hành động **đánh thường, Trảm Phong Kiếm, Khinh Công**.
- Bản build hỗ trợ hai client, một cảnh đấu tay đôi và một cảnh hai người dồn một mục tiêu. Dùng bot nội bộ để đo mô phỏng và client headless qua socket để đo mạng.
- Trình bày hình tạm cho tới khi chạy được vòng combat qua mạng. Sau đó hoàn thiện một bộ sprite mẫu và một cảnh Normal Map tham chiếu.
- Giai đoạn 0 dùng dữ liệu phiên trong bộ nhớ. PostgreSQL, Redis, sàn, Auto và Thẻ Hành Hiệp thuộc các giai đoạn sau.

| Workspace | Trách nhiệm |
|---|---|
| `packages/shared` | Hằng số tick, phép chiếu, hình học, bước di chuyển dùng chung, schema map/asset/skill/item, protocol và codec. TypeScript thuần, độc lập Node và DOM. |
| `packages/server` | WebSocket gateway, vòng tick, quản lý thực thể, va chạm, FSM, hitbox, AOI và công cụ tải. Có thể bắt đầu với SoA TypedArray dung lượng 256 slot, đo cấp phát, GC và thời gian tick trên đường chạy thật. |
| `packages/client` | Clock sync, prediction/reconciliation, nội suy thực thể từ xa, sprite paper-doll, cảnh báo và Normal Map. |

### 2.1. World Space và tài nguyên

- Map 64 × 64 ô, mỗi ô 64 WU. Tọa độ gửi qua wire nằm trong `0..4095` theo từng trục. Server tính trên mặt phẳng Descartes. Client chiếu sang isometric 2:1 bằng `sx=(wx-wy)/2`, `sy=(wx+wy)/4`. Với click, bỏ offset camera, zoom và quy đổi tọa độ canvas trước phép chiếu ngược `wx=sx+2*sy`, `wy=2*sy-sx`. Làm tròn ở bước vẽ cuối cùng.
- Giữ cấu trúc `MapDataContract` với ID, kích thước, cờ ô, điểm spawn, spawner và đèn tĩnh. `flagsBase64` giải mã thành đúng `cols × rows` byte. Bit 0 `BLOCKED` chặn đi bộ, Khinh Công và đường đạn. Bit 1 `SAFE_ZONE` đánh dấu vùng an toàn. Bit 2 `MOB_ZONE` đánh dấu vùng sinh quái. Bit 3 `LOW_OBS` chặn đi bộ và Khinh Công, cho đường đạn đi qua khi có kỹ năng tầm xa.
- Bán kính collider chuẩn: `PLAYER_RADIUS = 20 WU`, `MOB_RADIUS = 24 WU`. Thực thể cho phép đi xuyên qua nhau để tránh chặn cửa kẹt bản đồ; va chạm cứng chỉ áp dụng với `BLOCKED`, `LOW_OBS` và biên map.
- Bước đi bộ chuẩn 11 WU/tick, áp hệ số Băng Sát khi có hiệu ứng. Kiểm tra collider và biên map trên đường đi, cho trượt tường theo từng trục khi đi bộ. Click sau vật cản có thể khiến nhân vật dừng ở phía gần. Dùng chung hàm bước di chuyển và va chạm cho dự đoán client và mô phỏng server.
- Asset manifest v1.0 giữ `schemaVersion`, `assetId`, lớp, atlas diffuse/normal, kích thước khung, pivot nguyên ở chân và bảng animation theo trạng thái, hướng, frame, tick/frame và loop. Năm hướng gốc N, NE, E, SE, S cung cấp ba hướng Tây bằng lật ngang. Diffuse dùng nearest, atlas normal đọc tuyến tính, hai atlas cùng layout.
- Paper-doll vẽ `back → body → head → weapon → vfx`. Y-sort theo chân, với ID làm thứ tự phụ khi bằng nhau. Dùng zoom nguyên 2× ở cảnh tham chiếu. Đưa vector sáng và pháp tuyến vào cùng hệ cơ sở trước khi tính ánh sáng, đảo thành phần X của pháp tuyến khi lật sprite. Kiểm tra đèn di chuyển theo cả hai trục world, lớp trong suốt, DPI và pixel khi camera chạy. Giới hạn cảnh benchmark ở 8 đèn Normal Map.

### 2.2. Combat 20 TPS

Tick dài 50 ms. Với kỹ năng bắt đầu ở tick `T`, windup chiếm `[T, T+windup)`, active chiếm `[T+windup, T+windup+active)` và recovery chiếm phần còn lại của chu kỳ. Nhân vật trở lại IDLE ngay đầu tick kế tiếp chu kỳ.

| Hành động | Pha và hiệu ứng | Tài nguyên |
|---|---|---|
| Đánh thường | Windup 3 tick, active 1 tick, phần còn lại là recovery. Cung bán kính 96 WU, nửa góc 60°, 45 sát thương và 4 tick hitstun cơ sở. | Không tốn tài nguyên, nhịp do chu kỳ tốc đánh quyết định. |
| Trảm Phong Kiếm | Windup 10 tick, active 2 tick, recovery 4 tick. Cung bán kính 180 WU, nửa góc 45°, 140 sát thương, 6 tick hitstun cơ sở, Băng Sát 60 tick. | 25 mana, cooldown 80 tick. |
| Khinh Công | Active 5 tick, mỗi bước tối đa 48 WU theo hướng khóa, rồi recovery 1 tick. Khi chạm vật cản, dừng ở điểm hợp lệ cuối và bắt đầu recovery ở tick tiếp theo. Có thể hủy recovery của hai đòn Kiếm nếu đủ điều kiện. | 40 thể lực, cooldown 30 tick. |

- Tâm và hướng của đòn Kiếm khóa lúc bắt đầu windup. Nhân vật đứng yên trong windup và active của hai đòn Kiếm, được đi bộ trong recovery. Lệnh di chuyển cập nhật đích ngay và được dùng khi di chuyển hợp lệ. Dash khóa hướng lúc bắt đầu, chịu hitbox bình thường và dùng bước cố định kể cả khi Băng Sát.
- Hitbox giao với collider hình tròn của mục tiêu trên World Space. Một mục tiêu nhận tối đa một cú trúng mỗi lần thi triển. Mục tiêu bước vào ở tick active thứ hai của Trảm Phong Kiếm vẫn có thể trúng. Khi xét va chạm, bỏ cặp đánh nếu người đánh hoặc mục tiêu đang đứng ở ô an toàn.
- Kỹ năng chỉ tiêu tài nguyên và bắt đầu cooldown ở tick thực thi. Lệnh bị từ chối hoặc hết hạn buffer giữ nguyên tài nguyên. Chiêu đã bắt đầu rồi bị ngắt giữ chi phí và cooldown đã áp. Giá trị thử nghiệm là 100 mana và 100 thể lực lúc spawn. Mana chưa tự hồi trong một lượt thử, khôi phục khi bắt đầu lượt mới.
- Tốc độ đánh nguyên được giới hạn 0–200%. Chu kỳ đánh thường là `max(7, floor(2000/(100+atkSpeedPct)))`. Các mốc phần trăm là 0, 1, 6, 12, 18, 26, 34, 43, 54, 67, 82, 101, 123, 151, tương ứng 20 đến 7 tick.
- TGPH là chỉ số rút ngắn hitstun. Với đòn gây hitstun, thời lượng còn lại là `max(1, baseHitstun - floor(recoveryRating/25))`. Hitstun khóa đi bộ, cast và dash, ngắt windup chưa phát đòn và dash đang chạy, đồng thời xóa lệnh đệm. Đòn đã phát giữ hiệu lực ở tick hiện tại. Khi nhận nhiều hitstun hoặc Băng Sát, lấy thời hạn kết thúc xa nhất của từng trạng thái.
- Băng Sát giảm 35% tốc độ đi bộ và 50% hồi thể lực. Lưu thể lực theo thang ×10, tối đa 1000. Hồi thường +15 mỗi tick. Khi Băng Sát, tích phần dư để luân phiên +7 và +8. Giá trị tối đa được áp sau mỗi tick hồi.
- Lưu trạng thái pha và thời hạn theo tick, HP/mana/thể lực, chỉ số TGPH, tốc đánh, cooldown, hướng và tâm chiêu, ID lần thi triển và tập mục tiêu đã trúng. Tách slot lưu trữ nội bộ khỏi ID vòng đời thực thể gửi qua mạng.

### 2.3. Thứ tự xử lý mỗi tick

1. Đọc và kiểm tra input, ghi lại tick nhận và thứ tự xử lý. Lệnh chỉ bắt đầu từ tick server xử lý hợp lệ.
2. Hết hạn hiệu ứng và hồi thể lực. Hiệu ứng trúng ở tick `T` khóa hành động từ `T+1` đến hết `T+d` với thời lượng `d`.
3. Chuyển pha và thực thi input. Chỉ đệm một cast hoặc dash nếu còn 1–3 tick recovery và lệnh chưa thể thực thi ngay. Lệnh hợp lệ mới thay lệnh đệm cũ (khi `MOVE_TO` đến trong lúc đang có cast/dash nằm trong buffer, `MOVE_TO` vẫn cập nhật đích di chuyển bình thường và không tự hủy lệnh cast/dash đệm trừ khi người chơi chủ động bấm hủy/đổi lệnh cast/dash). Lệnh đệm đến tick `T` được thử đến hết `T+3`, kiểm tra lại trạng thái, tài nguyên và cooldown. Báo kết quả khi lệnh thực thi, bị thay, bị ngắt, bị từ chối hoặc hết hạn.
4. Tiến hành di chuyển và rebuild spatial grid 256 WU. Khi truy vấn cung chiêu, mở rộng vùng quét theo bán kính collider tối đa của mục tiêu (`MOB_RADIUS = 24 WU`).
5. Thu thập toàn bộ cú trúng hợp lệ từ vị trí sau di chuyển với trạng thái trước khi áp sát thương. Áp các kết quả đã thu thập theo thứ tự ổn định `(attackerEntityId ASC, targetEntityId ASC)`, rồi cập nhật chết, hitstun và hủy chiêu. Hai đòn cùng phát trong tick có thể cùng trúng. Nếu windup đã qua và đòn bị ngắt, các tick active còn lại của đòn kết thúc sau tick hiện tại.
6. Lên input cho bot ở tick tiếp theo và phát trạng thái/sự kiện. AOI vị trí thông thường có bán kính 768 WU. Luồng cảnh báo đi thêm tới người có collider có thể bước hoặc lướt vào hitbox trước impact.

### 2.4. Hợp đồng mạng

WebSocket nhị phân little-endian. Đàm phán WebSocket subprotocol `nhk.v1.2` khi kết nối. WELCOME gửi giá trị version `0x0102` để client kiểm tra. `u8/u16/u32` là số nguyên không dấu, `i8/i16` là số nguyên có dấu, `f64` là số thực 64 bit. Phạm vi góc `[-π, π]`. Hướng input và chiêu dùng `round(rad × 10000)`, hướng snapshot dùng `round(rad × 40)`. Mọi client bắt đầu mỗi phiên với sequence 1. Tái lập phiên trước khi hết miền sequence.

| Opcode | Gói | Bố cục sau opcode `u8` |
|---|---|---|
| 0x01 | MOVE_TO · 11 B | `u32 seq, u16 x, u16 y, u16 clientTickLow` |
| 0x02 | CAST_SKILL · 10 B | `u32 seq, u8 skillId, i16 aimQ, u16 clientTickLow` |
| 0x03 | DASH · 9 B | `u32 seq, i16 dirQ, u16 clientTickLow` |
| 0x04 | PING · 9 B | `f64 clientTimeMs` |
| 0x10 | WELCOME · 15 B | `u16 version, u16 selfId, u32 serverTick, u16 mapId, u16 x, u16 y` |
| 0x11 | SNAPSHOT_DELTA | `u32 serverTick, u32 ackSeq, u32 lastResolvedMoveSeq, u16 entityCount`, rồi danh sách thực thể |
| 0x12 | TELEGRAPH_SPAWN · 22 B | `u32 castId, u32 startTick, u32 impactTick, u16 casterId, u8 skillId, u16 originX, u16 originY, i16 dirQ` |
| 0x13 | COMBAT_EVENT · 19 B | `u32 serverTick, u32 castId, u16 attackerId, u16 targetId, u16 damage, u16 hitstunTicks, u16 chillTicks` |
| 0x14 | PONG · 13 B | `f64 clientTimeMs, u32 serverTick` |
| 0x15 | TELEGRAPH_CANCEL · 9 B | `u32 castId, u32 serverTick` |
| 0x16 | ACTION_RESULT · 10 B | `u32 seq, u32 resolutionTick, u8 outcome` |
| 0x17 | SNAPSHOT_FULL | Header như DELTA, chứa đầy đủ trạng thái thực thể đang quan sát. Tái tạo danh sách cảnh báo còn hiệu lực bằng các gói TELEGRAPH_SPAWN đi ngay sau FULL. |

- Mỗi bản ghi thực thể bắt đầu bằng `u16 entityId, u16 mask`. Gửi các trường theo thứ tự bit tăng dần. Bit 0 vị trí `u16 x, u16 y`. Bit 1 hướng `i8 dirQ`. Bit 2 cờ `u16`. Bit 3 HP `u16 hp, u16 maxHp`. Bit 4 thể lực `u16`. Bit 5 hành động `u8 skillId, u8 phaseTicksLeft`. Bit 6 despawn, đứng riêng và không payload. Bit 7 mana `u16`. Bit 8 loại thực thể `u8`. Thể lực và mana chỉ gửi cho chính chủ. Ràng buộc dữ liệu Giai đoạn 0 theo miền wire. ID thực thể và ID cast không tái sử dụng trong cùng phiên của map.
- `ackSeq` là dãy liên tục cao nhất đã xử lý xong. Lệnh còn đệm giữ ACK ở trước sequence đó. Kết quả hành động gồm `0 applied, 1 rejected, 2 expired, 3 replaced, 4 interrupted`. `lastResolvedMoveSeq` là sequence MOVE_TO mới nhất đã xử lý xong, kể cả khi ACK chung còn chờ một hành động đệm. Xử lý MOVE_TO theo thứ tự nhận. Client phát lại riêng các MOVE_TO sau mốc này và dùng ACTION_RESULT để xác nhận cast/dash. `clientTickLow` phục vụ đo đạc, server quyết định tick thực thi.
- Thực thể mới vào AOI nhận đủ trường công khai. Khi rời AOI nhận despawn. Giữ baseline riêng trên từng kết nối. Nếu bỏ delta do backpressure, phục hồi bằng FULL ở lần gửi khả dụng. Sau reconnect, bắt đầu phiên mới với WELCOME, FULL và cảnh báo hiện hành. Nếu hàng gửi liên tục vượt giới hạn đã cấu hình, đóng kết nối sau khi ghi nguyên nhân.
- Nội suy thực thể khác theo buffer ban đầu 100 ms. Đồng hồ tick server ước lượng qua `PONG` tại thời điểm nhận ở `nowMs` tính bằng `estimatedServerTick = serverTick + ((nowMs - clientTimeMs) / 2) / 50` (có thể làm mượt EMA theo mẫu RTT ổn định). Cảnh báo dùng đồng hồ tick này với tiến độ `clamp((estimatedServerTick-startTick)/(impactTick-startTick), 0, 1)`. Ở tick impact, hiển thị riêng pha active tới `impactTick + activeTicks`. Gói đến muộn bắt đầu ở pha hiện tại nếu còn hiệu lực. Gói hủy kết thúc hiển thị theo `castId`.
- Client dự đoán phản hồi đi bộ, đối chiếu theo snapshot và phát lại các lệnh di chuyển chưa xử lý theo `lastResolvedMoveSeq`. Hiệu chỉnh hiển thị dưới 2 WU có thể bỏ qua, 2–48 WU làm mượt trong 100 ms, trên 48 WU hoặc đổi trạng thái cứng thì sửa ngay. Trạng thái mô phỏng dùng kết quả đã reconcile. Lưu tối thiểu 32 lệnh gần nhất và resync đầy đủ nếu thiếu lịch sử.
- Gateway kiểm tra phiên bản, opcode, chiều dài, thứ tự sequence và miền dữ liệu trước khi chuyển lệnh vào mô phỏng. Khởi điểm giới hạn 25 message/giây/socket trung bình, burst và điều kiện ngắt kết nối ghi trong cấu hình benchmark. Server quyết định va chạm, sát thương, trạng thái và tài nguyên.

## 3. Tiêu chí nghiệm thu Giai đoạn 0

Ghi build, cấu hình máy, tham số bài chạy, số mẫu, log và kết quả cho từng cổng. Chạy mạng sạch và hồ sơ **80 ms RTT, jitter ±15 ms, mất gói IP 1%**. Đo và ghi RTT thực tế, ghi kiểu jitter và chiều áp dụng. Dùng công cụ tạo suy hao trên đường truyền để bao phủ hành vi truyền lại và chờ đúng thứ tự của TCP. Bài thử chủ động thiếu message ở tầng ứng dụng được ghi thành kịch bản riêng.

| Cổng | Kịch bản và tiêu chí |
|---|---|
| **G0-COMBAT-DET** | Replay cùng input theo tick cho cùng trạng thái và sự kiện trên cùng môi trường chạy. Fixture bao phủ 14 mốc tốc đánh, hit hai tick chỉ gây sát thương một lần, đòn đồng thời, windup bị ngắt, dash 240 WU trên đường trống, va chạm dọc dash, vùng an toàn, hitstun và tỷ lệ Băng Sát. |
| **G0-SEC-AUTH** | Fixture wire và kiểm thử phòng thủ cho opcode, chiều dài, miền dữ liệu, input quá tần suất và hành động bất hợp lệ. Xác nhận state và tài nguyên chỉ thay đổi khi server chấp nhận, di chuyển không xuyên tường và gateway xử lý quá tải theo cấu hình. |
| **G0-NET-FEEL** | Ghi phân bố input → phản hồi hình ảnh → kết quả server, hiệu chỉnh vị trí/phút, độ lớn hiệu chỉnh và sai lệch hiển thị với `impactTick`. Buffer thực thi trên 98% trong nhóm lệnh đến đúng cửa sổ, đủ điều kiện và không bị thay hoặc ngắt. Báo số mẫu và tỷ lệ input đến muộn riêng. Khóa ngưỡng độ trễ và hiệu chỉnh sau chạy thăm dò, trước lần nghiệm thu. |
| **G0-PERF-SVR** | Soak 30 phút với 10 socket + 40 bot, rồi 30 phút với 50 socket hoạt động tập trung cùng AOI. Mục tiêu p99 xử lý tick dưới 5 ms và 0 GC pause quá 5 ms trong từng bài. Báo riêng tick trễ lịch, hàng gửi và ngắt kết nối. So sánh RSS ở đầu và cuối cửa sổ ổn định sau khi làm nóng, mục tiêu tăng dưới 5%. Chạy thêm chu kỳ kết nối/ngắt để tìm xu hướng giữ bộ nhớ. |
| **G0-PERF-CLI** | 50 thực thể hiển thị, 8 đèn và cảnh báo đồng thời trên laptop GPU tích hợp tham chiếu. Ghi model, GPU, browser, độ phân giải và DPR. Mục tiêu 60 FPS, 1% low ít nhất 55 FPS. Lần tải lạnh từ mở trang đến điều khiển được nhân vật dưới 4 MB byte truyền, gồm tài nguyên bắt buộc. |
| **G0-ART-SHADER** | Đèn chạy theo hai trục world, đủ 8 hướng, cả đứng yên và di chuyển. Ánh sáng theo đúng hướng kể cả sprite lật. Điểm neo chân giữa các frame lệch 0 px trong cảnh chuẩn. Cảnh báo vẫn đọc được khi hiệu ứng và đèn hoạt động đồng thời. |
| **G0-PLAYTEST** | Dự kiến 8–12 người, thử ở cả hai hồ sơ mạng. Quan sát nhận biết cảnh báo, né bằng đi bộ/Khinh Công, hiểu lý do trúng đòn và khả năng hành động khi hai người dồn hitstun. Chốt trước lượt nghiệm thu số lượt hợp lệ, ngưỡng nhận biết/né/giải thích và tiêu chí lỗi lặp lại. Chạy lại cùng kịch bản sau khi sửa. |

**Quyết định mở Alpha:** Đạt cả bảy cổng trên cùng một build ứng viên. Nếu thay đổi luật hoặc tắt Normal Map để giữ khả năng đọc cảnh báo, cập nhật phạm vi và tiêu chí liên quan trước khi chạy lại.

## 4. Lộ trình sản xuất

| Mốc | Đầu ra và quyết định |
|---|---|
| **Tuần 1** | Hợp đồng theo tick, sơ đồ FSM, fixture codec và một trận dùng hình tạm. Chốt cách tiêu tài nguyên, số lần trúng, thứ tự phân xử, hủy chiêu và va chạm. |
| **Tuần 2** | Hai client đấu dưới hồ sơ mạng mục tiêu. Log nối input, tick thi triển, impact và hiển thị. Sửa sai lệch trước khi tăng nội dung. |
| **Tuần 3–4** | Một bộ asset mẫu, cảnh shader, bài tải socket và playtest thăm dò. Chốt thông số nghiệm thu còn mở. Nếu Normal Map làm giảm khả năng đọc hoặc vượt ngân sách khung hình, đo hai cấu hình trước khi quyết định renderer. |
| **Tuần 5–6** | Chạy nghiệm thu trên build ứng viên, lặp lại playtest sau sửa đổi và ghi quyết định mở Alpha. Xác nhận lịch 4–6 tuần theo người phụ trách code, asset, thiết bị đo và tuyển playtest. |
| **Giai đoạn 1 · Closed Alpha, dự kiến tháng 2–4** | Mốc đầu kiểm tra vòng đánh → nhặt đồ → đổi build → đánh lại bằng Kiếm và một build đối chứng. Mốc sau mở dần Đao, Ám Khí, 5 Hành với một Tâm Pháp mỗi Hành, vòng 10 món + Hộ Tâm Kính + Trung Cung (`4 hiện + 2 ẩn`), Tinh Phách & Luật Lây Khóa, Boss Vùng Đỏ và 15v15. Đo số người kích hoạt, D1/D7 theo cohort và kiểm tra bất biến sở hữu đồ khi retry hoặc có lỗi giao dịch. |
| **Giai đoạn 2 · Open Beta, dự kiến tháng 5–8** | Mở Thương, Chưởng, nhánh Tâm Pháp thứ hai, Auto, sàn (Order Book + Đấu giá 12h + Mua đứt trễ 15–30 phút), Thẻ Hành Hiệp, Bang Hội, 30v30 và Công Thành theo mức kiểm chứng. Trước khi mở kinh tế, chốt luồng nguồn–đích của tiền/vật liệu/Tinh Phách, trạng thái khóa sau nâng cấp, quyền đăng bán miễn phí và vòng đời quyết toán. |

Các mốc tháng là dự kiến sản xuất. Sau Giai đoạn 0, cập nhật lịch theo số liệu vận hành, playtest và khối lượng asset đã đo.