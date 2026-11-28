# Ngũ Hành Ký — Art Bible & Phương Án Sản Xuất Hình Ảnh (Final 1.1)

* **Phạm vi áp dụng:** Bản Final **Closed Alpha 1.1 / Closed Beta 1.1** (đồng bộ 100% với **Thiết Kế Lõi v1.3**, **Closed Alpha 1.1** và `configVersion = 'alpha-1.1.0'`).
* **Nguyên tắc khóa phạm vi:** Không thêm bớt bất kỳ tính năng hay loại tài nguyên nào ngoài bản chốt. Mọi thông số mỹ thuật đều gắn chặt với cổng nghiệm thu kỹ thuật **`G0-ART-SHADER`** và **`G0-PERF-CLI`**.
* **Mô hình sản xuất:** 1 Dev + AI Coding Agent (tài nguyên hình ảnh là đường găng duy nhất Agent không tự vẽ thay được, nên toàn bộ quy trình được thiết kế để tối ưu tối đa công sức vẽ tay và tự động hóa 100% khâu hậu kỳ, đóng gói và kiểm định).

---

## Phần 1: Định Vị Mỹ Thuật & Quy Chuẩn Hiển Thị (Technical Art Bible)

### 1.1 Phong cách thị giác (Visual Pillars)
* **Thể loại thị giác:** 2D Isometric Pixel Art võ hiệp cổ điển mang tông trầm mặc, mộc mạc (gỗ, đá, sương khói, lụa thô), nâng chiều sâu hiện đại bằng ánh sáng động **Normal Map (WebGL2)** từ đèn lồng và hiệu ứng kiếm khí.
* **Ưu tiên tuyệt đối — Khả năng đọc chiến đấu (Combat Readability First):** Mọi yếu tố trang trí (gạch nền, cỏ, ánh sáng Normal Map) không bao giờ được phép lấn át **hình dáng nhân vật**, **hướng quay mặt** và **vùng cảnh báo mặt đất (Telegraph)**. Nếu ánh sáng Normal Map làm giảm khả năng đọc Telegraph ở cổng `G0-ART-SHADER`, ưu tiên giảm cường độ đèn hoặc tắt Normal Map theo quy tắc quyết định renderer của v1.3.

### 1.2 Quy chuẩn Chiếu, Camera & Độ Sắc Nét Pixel
* **Phép chiếu Isometric 2:1:** Ô mặt đất gốc có kích thước $64 \times 32\text{ px}$ tương ứng $64 \times 64\text{ WU}$ trong World Space:
  $$s_x = \frac{w_x - w_y}{2}, \qquad s_y = \frac{w_x + w_y}{4}$$
* **Zoom & Bộ lọc Texture:**
  * Zoom cảnh chuẩn ở mức số nguyên $2\times$.
  * Mọi Texture Diffuse bắt buộc cấu hình `scaleMode: 'nearest'`, `mipmap: false`, `autoGenerateMipmaps: false`.
  * Mọi tọa độ Camera và tọa độ vẽ Sprite cuối cùng làm tròn bằng `Math.round()` để loại bỏ hoàn toàn hiện tượng rung rìa pixel (*sub-pixel shimmer*) trên cả màn hình $\text{DPR} = 1$ và $\text{DPR} = 2$.
* **Alpha nhị phân (Crisp Pixel Edges):** Ảnh Diffuse chỉ sử dụng độ mờ đục `0` (trong suốt hoàn toàn) hoặc `255` (đặc hoàn toàn) — cấm tuyệt đối pixel bán trong suốt ($0 < \alpha < 255$) ở viền nhân vật/vật thể. Trong Fragment Shader dùng ngưỡng `if (albedo.a < 0.5) discard;`. *(Ngoại lệ duy nhất: lớp VFX kiếm khí và Telegraph mặt đất được phép dùng lớp trong suốt có kiểm soát).*

### 1.3 Cấu trúc Lớp (Layering), Y-Sort & Khóa Điểm Neo (Pivot Locking)
* **Thứ tự vẽ trong Thế giới (`worldContainer`):**
  1. `Layer 0 — Ground Tilemap`: Lưới mặt đất $64 \times 64$ ô.
  2. `Layer 1 — Telegraph`: Vùng cảnh báo mặt đất (`ground_arc`) nằm **trên mặt đất, dưới chân nhân vật**.
  3. `Layer 2 — Y-Sorted Entities & Props`: Nhân vật, Quái, Elite, NPC, Props (`BLOCKED` / `LOW_OBS`) được sắp xếp mỗi khung hình theo $s_y$ tại chân; khi bằng nhau dùng `entityId ASC` làm thứ tự phụ.
  4. `Layer 3 — Floating Combat UI`: Thanh HP, nhãn trạng thái, số sát thương bay.
* **Paper-Doll Nhân vật (5 lớp cố định):** Vẽ đúng thứ tự từ sau ra trước: `back` $\to$ `body` $\to$ `head` $\to$ `weapon` $\to$ `vfx`.
* **Quy tắc Khóa Pivot Nguyên (`0 px jitter`):** Toàn bộ các lớp Paper-Doll của cùng một thực thể bắt buộc dùng chung một điểm neo nguyên `(pivotX, pivotY)` đặt chính giữa điểm chạm đất của hai bàn chân. Khi đổi frame hoạt ảnh hoặc thay đổi lớp `weapon`, điểm chạm đất không được xê dịch dù $1\text{ px}$.

### 1.4 Quy chuẩn 5 Hướng Gốc & Ánh Sáng Normal Map (OpenGL `Y+`)
* **Tiết kiệm $37.5\%$ khối lượng sản xuất:** Chỉ tạo tài nguyên cho **5 hướng gốc**: `N`, `NE`, `E`, `SE`, `S`. Ba hướng Tây tự động lật ngang bằng `uFlipX = -1.0`:
  * `SW` $\leftarrow$ lật ngang `SE`
  * `W` $\leftarrow$ lật ngang `E`
  * `NW` $\leftarrow$ lật ngang `NE`
* **Chuẩn Normal Map bắt buộc:**
  * Không gian đọc: **Linear** (không áp chuyển đổi sRGB).
  * Cực tính: **OpenGL `Y+`** ($R$: X phải $+$, $G$: Y lên $+$, $B$: Z hướng về camera $+$). Màu phẳng trung tính hướng thẳng camera là `RGB(128, 128, 255)` (`#8080ff`).
  * Bố cục: `normalAtlas` bắt buộc trùng tuyệt đối kích thước pixel và tọa độ từng frame với `diffuseAtlas`.
  * Xử lý lật ngang trong Shader: Chuyển vector hướng sáng từ World Space sang hệ cơ sở Isometric màn hình (đảo dấu $Y$ về trục lên của OpenGL), sau đó nhân `normal.x *= uFlipX` trước khi chuẩn hóa và tính tích vô hướng $\max(\vec{n} \cdot \vec{l}, 0)$.
  * Ngân sách ánh sáng: Giới hạn tối đa **8 nguồn sáng đồng thời** trong cảnh benchmark (`G0-ART-SHADER`).

---

## Phần 2: Hệ Thống Bảng Màu (Master Palette — 3 Tầng Tương Phản)

Mọi tài sản đồ họa dù vẽ tay, render 3D hay chỉnh sửa từ asset có giấy phép đều phải lượng tử hóa về **Master Palette** dưới đây để bảo đảm sự đồng bộ tuyệt đối trên toàn bộ game.

### 2.1 Nguyên tắc 3 Tầng Tương Phản (Readability Hierarchy)

| Tầng | Phạm vi áp dụng | Độ bão hòa (S) | Độ sáng (L) | Mục đích thị giác |
| :--- | :--- | :---: | :---: | :--- |
| **Tầng 1: Nền & Môi trường** | Gạch Thành, Sân tập, Ngoại Thành, Khe Đá, Sàn Cửa ải, Tường, Đá, Cây | Thấp ($10\%$–$28\%$) | Trầm ($14\%$–$38\%$) | Làm phông nền tĩnh, không tranh mắt người chơi |
| **Tầng 2: Thực thể sống** | Nhân vật Thủy, Quái thường, Elite, NPC Thợ rèn | Trung bình–Cao ($35\%$–$65\%$) | Trung bình–Sáng ($35\%$–$75\%$) | Tách rõ khối bằng viền tối `#12151f` (Sel-out đậm) |
| **Tầng 3: Chiến đấu & Cảnh báo** | Telegraph mặt đất, Kiếm khí, Băng Sát, Hitstun, Dây kích ẩn | Rất cao ($75\%$–$100\%$) | Sáng chói ($55\%$–$95\%$) | Đọc tức thì trong $< 100\text{ ms}$ ngay cả dưới 8 đèn Normal Map |

### 2.2 Mã Màu Chuẩn Khóa Cứng (Hex Tokens)

* **Tầng 1 — Môi trường (5 khu vực tuyến Alpha):**
  * *Thành (Khu an toàn):* Đá lát xám xanh `#333b42`, mạch gạch `#22272e`, gỗ nâu trầm `#4d3b2f`, mái ngói `#2c353d`.
  * *Sân tập:* Đất nện vàng xám `#4a4438`, viền gỗ `#382e26`.
  * *Ngoại Thành:* Cỏ úa trầm `#2d3d31`, đất mòn `#42382f`, thân cây `#33261e`.
  * *Khe Đá:* Đá phiến lạnh `#2c3038`, khe nứt tối `#181b21`, rêu sẫm `#27362e`.
  * *Đấu trường Cửa ải:* Đá cổ xám tro `#353238`, viền sàn `#4d464f` (tránh màu đỏ để không lẫn với Telegraph).
  * *Vật cản phân biệt nhanh:* `BLOCKED` dùng đỉnh tối `#1b2029` khối cao; `LOW_OBS` dùng đá/gỗ thấp `#574a3c` sáng hơn nhẹ để mắt nhận ra ranh giới chặn Khinh Công.
* **Tầng 2 — Nhân vật & Quái:**
  * *Nhân vật hệ Thủy:* Y phục lam trầm `#2b5c8f` $\to$ `#4d88c4`, đai trắng ngà `#d9e2ec`, viền tối `#12151f`.
  * *Kiếm tập:* Gỗ/sắt mờ `#7a6a58` / `#8b95a5`. *Kiếm Bậc 1:* Lưỡi thép sáng `#cbd5e1` $\to$ `#f1f5f9`, chuôi đồng `#b48342`.
  * *Quái Ngoại Thành:* Tông nâu đất / cam gỉ `#9c5233` $\to$ `#c97449`.
  * *Quái Khe Đá (Palette Swap):* Tông tím đá / xám lạnh `#5a4b73` $\to$ `#8975ab`.
  * *Elite Cửa ải:* Giáp đen thép `#26242b` viền đỏ sẫm `#992626` và điểm nhấn đồng cháy `#d97706`.
* **Tầng 3 — Chiến đấu, Trạng thái & 5 Ngũ Hành:**
  * *Telegraph `WINDUP`:* Nền đỏ `#ef4444` (alpha `0.18`), phần điền đầy `#ef4444` (alpha `0.42`), viền `#fca5a5` (alpha `0.95`).
  * *Telegraph `ACTIVE`:* Chớp vàng trắng `#fef08a` (alpha `0.70`), viền trắng `#ffffff`.
  * *Trạng thái:* `HITSTUNNED` vàng cảnh báo `#facc15`; `CHILLED` (Băng Sát) xanh băng `#67e8f9`; `DASHING` vệt trắng lam `#e0f2fe`.
  * *Màu 5 Ngũ Hành (Icon & Dây nối Bát Quái):*
    * **Kim:** Vàng kim `#eab308`
    * **Mộc:** Lục ngọc `#22c55e`
    * **Thủy:** Lam băng `#38bdf8`
    * **Hỏa:** Đỏ rực `#ef4444`
    * **Thổ:** Nâu hổ phách `#d97706`
* **Bảng màu UI (9-slice Panels):**
  * Nền khung chính: Xám mực bán trong suốt `#11151d` (alpha `0.92`).
  * Viền khung 9-slice: Đồng tối `#5c4d3c` / viền sáng trong `#8f7a5e`.
  * Dòng hiện (Tooltip): Chữ trắng ngà `#e2e8f0`. Dòng ẩn Bật: Xanh lam sáng `#60a5fa` / màu Hành. Dòng ẩn Tắt: Xám mờ `#64748b`. Ô khóa/bóng mờ: `#1e2430` (alpha `0.65`).

---

## Phần 3: Quy Chuẩn Tỷ Lệ Khung Hình & Hoạt Ảnh Đồng Bộ 20 TPS

Mọi hoạt ảnh đều tính tốc độ bằng **`ticksPerFrame`** (1 tick = $50\text{ ms}$) để khớp tuyệt đối với máy trạng thái kỹ năng trên Server.

### 3.1 Quy cách Kích thước Frame & Pivot chuẩn

| Loại tài sản | Kích thước Frame | Điểm neo `(pivotX, pivotY)` | Ghi chú căn chỉnh |
| :--- | :---: | :---: | :--- |
| **Nhân vật (5 lớp Paper-Doll)** | $64 \times 64\text{ px}$ | `(32, 52)` | Chiều cao thân thực tế $\sim 36\text{–}40\text{ px}$; chừa biên trên/ngang cho vung kiếm |
| **Quái thường (Ngoại Thành / Khe Đá)** | $64 \times 64\text{ px}$ | `(32, 52)` | Chiều cao thân $\sim 32\text{–}36\text{ px}$ (Collider $24\text{ WU}$) |
| **Elite Cửa ải** | $96 \times 96\text{ px}$ | `(48, 76)` | Chiều cao thân $\sim 52\text{–}56\text{ px}$ (lớn rõ rệt để đọc tầm đánh $172\text{ WU}$) |
| **NPC Thợ rèn** | $64 \times 64\text{ px}$ | `(32, 52)` | Tĩnh (`idle` 2–4 frame thở/gõ búa), 1–2 hướng cố định (`SE` / `S`) |
| **VFX Kiếm khí (Layer `vfx`)** | $96 \times 96\text{ px}$ | `(48, 68)` | Căn đồng tâm với chân nhân vật |
| **Tileset mặt đất** | $64 \times 32\text{ px}$ | `(32, 16)` | Chuẩn thoi Isometric 2:1 |
| **Props (`BLOCKED` / `LOW_OBS`)** | $64 \times 64\text{ px}$ hoặc $64 \times 96\text{ px}$ | `(32, H - 16)` | Neo tại tâm đáy ô tiếp đất để Y-sort chính xác |
| **UI Icons (Trang bị, Bình, Tài nguyên)** | $32 \times 32\text{ px}$ | Góc trên-trái `(0, 0)` | Không dùng Normal Map; vẽ sắc nét ở tỷ lệ $1:1$ hoặc $2\times$ |

### 3.2 Bảng Hoạt Ảnh 8 Trạng Thái Đồng Bộ Nhịp 20 TPS

| Trạng thái (`AnimState`) | Số Frame đề xuất | `ticksPerFrame` | `loop` | Khớp logic Combat v1.3 / Alpha 1.1 |
| :--- | :---: | :---: | :---: | :--- |
| `idle` | 4 | 6 ($300\text{ ms}$) | `true` | Nhịp thở nhẹ nhàng |
| `run` | 6 | 2 ($100\text{ ms}$) | `true` | Khớp bước đi $11\text{ WU/tick}$ |
| `attack_basic` | 4 | 1–2 | `false` | Frame 0–1: Windup (3 tick); Frame 2: Active chém (1 tick); Frame 3: Recovery (kéo giữ theo mốc tốc đánh 7–20 tick) |
| `cast_windup` | 4 | 2–3 | `false` | Khớp 10 tick ($500\text{ ms}$) tụ thế Trảm Phong Kiếm & chiêu Elite |
| `cast_active` | 2 | 1 | `false` | Khớp 2 tick chém kích nổ Trảm Phong Kiếm |
| `hitstun` | 2 | 2 | `false` | Tư thế giật ngửa rõ ràng, dễ nhận ra đang bị khóa Khinh Công |
| `dash` | 3 | 2 | `false` | Khớp 5 tick lướt Khinh Công ($240\text{ WU}$) + 1 tick tiếp đất |
| `dead` | 4 | 3 | `false` | Ngã xuống và giữ nguyên frame cuối |

---

## Phần 4: Danh Mục Toàn Bộ Tài Sản Hình Ảnh (100% Phạm Vi Bản Final 1.1)

Danh mục dưới đây bao phủ **đúng và đủ** mọi yếu tố hiển thị có trong **Thiết Kế Lõi v1.3** và **Closed Alpha 1.1** (tuyệt đối không phát sinh tài sản ngoài phạm vi như Thương, Chưởng hay 4 hệ thân nhân vật khác).

### 4.1 Nhân vật & Paper-Doll (Nhân vật hệ Thủy)
1. **Lớp `body` (Thân & Áo Bậc 1):** 8 states $\times$ 5 hướng (Diffuse + Normal).
2. **Lớp `head` (Đầu & Mũ Bậc 1):** 8 states $\times$ 5 hướng (Diffuse + Normal).
3. **Lớp `back` (Lưng / Áo choàng nhẹ hoặc vỏ kiếm sau lưng):** 8 states $\times$ 5 hướng (Diffuse + Normal — có thể tối giản vỏ kiếm đeo lưng ở Đợt 2).
4. **Lớp `weapon` (2 biến thể chung khung tay cầm):**
   * `wpn_sword_training` — **Kiếm tập** (cấp 1, 0 dòng, không Hành).
   * `wpn_sword_tier1` — **Kiếm Bậc 1** (dùng chung cho Đồ Xanh rơi & 2 preset Kiếm Nhanh / Kiếm Nặng).

### 4.2 Quái vật, Elite & NPC
5. **Quái thường Ngoại Thành (`mob_outskirt`):** 5 states (`idle`, `run`, `attack_basic`, `hitstun`, `dead`) $\times$ 5 hướng (Diffuse + Normal).
6. **Quái thường Khe Đá (`mob_ravine`):** Tái sử dụng 100% khung hoạt ảnh và Normal Map của `mob_outskirt`, xuất biến thể Diffuse bằng **Palette Swap** tự động.
7. **Elite Cửa ải (`mob_arena_elite`):** 7 states (`idle`, `run`, `attack_basic`, `cast_windup`, `cast_active`, `hitstun`, `dead`) $\times$ 5 hướng, khung $96 \times 96\text{ px}$ (Diffuse + Normal).
8. **NPC Thợ rèn (`npc_blacksmith`):** 1 state (`idle`) $\times$ 1–2 hướng cố định trong Thành (Diffuse + Normal).

### 4.3 Bản đồ 64×64 & Môi trường (5 Khu vực)
9. **Tileset Mặt đất ($64 \times 32\text{ px}$, mỗi khu 3–4 biến thể chống lặp + viền chuyển tiếp):**
   * Gạch lát Thành (Khu an toàn).
   * Đất nện Sân tập.
   * Cỏ & đất Ngoại Thành.
   * Đá phiến Khe Đá.
   * Sàn đá Đấu trường Cửa ải.
10. **Props vật cản (Diffuse + Normal, Y-sort theo chân):**
    * Nhóm `BLOCKED`: Tường thành (góc/thẳng), cột cổng, vách đá Khe Đá, 2 dáng cây Ngoại Thành, mái nhà/lò rèn trong Thành.
    * Nhóm `LOW_OBS`: Hàng rào gỗ Sân tập, đá thấp/bờ suối (chặn đi bộ & Khinh Công).
11. **Đèn tĩnh (`staticLights`):** 1 mẫu cột đèn lồng / chậu đuốc trong Thành (Diffuse + Normal + điểm phát sáng phục vụ cảnh benchmark tối đa 8 đèn của `G0-ART-SHADER`).

### 4.4 Hiệu ứng Chiến đấu (VFX) & Cảnh báo Mặt đất (Telegraph)
12. **VFX Kỹ năng Kiếm (Layer `vfx`):**
    * Vệt chém Đánh thường (cung $96\text{ WU}$, nửa góc $60^\circ$).
    * Vệt chém Trảm Phong Kiếm (cung $180\text{ WU}$, nửa góc $45^\circ$, ánh lam băng).
    * Vệt lướt Khinh Công ($240\text{ WU}$, dư ảnh mờ hướng lướt).
13. **VFX Trạng thái & Tương tác:**
    * Tia tóe sáng trúng đòn (*Hit spark*, 3 frame).
    * Hiệu ứng Băng Sát bám quanh mục tiêu (*Chill*, tinh thể/viền lam).
    * Hiệu ứng hồi phục khi uống Bình HP (hạt lục/đỏ) và Bình Mana (hạt lam).
14. **Cảnh báo Mặt đất (`ground_arc` Telegraph):** Vẽ động bằng đồ họa vector/shader sắc nét chiếu Isometric 2:1 (cho Trảm Phong Kiếm & chiêu Elite), có thanh điền đầy tiến độ theo `estimatedServerTick` ở pha `windup` và đổi màu chớp sáng ở pha `active`.

### 4.5 Giao diện Người dùng (UI / HUD / Icons)
15. **Khung dùng chung (9-slice Pixel Art):** 1 bộ khung chính, 1 bộ khung Tooltip, 1 bộ nút bấm (thường / hover / bấm / khóa), 1 thanh trượt/thanh tiến độ.
16. **HUD Chiến đấu:**
    * Thanh HP, Mana, Thể lực, EXP + huy hiệu Cấp độ.
    * 3 ô kỹ năng (Đánh thường, Trảm Phong Kiếm, Khinh Công) kèm lớp phủ Cooldown và biểu tượng khóa khi `HITSTUNNED`.
    * **2 ô Bình thuốc riêng ngoài túi 24 ô** (Bình HP tối đa 5, Bình Mana tối đa 5) kèm trạng thái ổ khóa ở lượt đối chứng.
    * Nhãn cảnh báo cố định: *"Preset thử nghiệm — vượt đồ Bậc 1"*.
17. **Sơ đồ Bát Quái Hộ Thể (11 ô + Dây nối):**
    * Nền sơ đồ Bát Quái chia 5 cặp vòng ngoài + 1 tâm Trung Cung.
    * 5 ô mở: Áo, Dây chuyền, Mũ, Hộ Tâm Kính, Kiếm (Trung Cung).
    * 6 ô chưa mở ở trạng thái **bóng mờ khóa (C4)**: Giày, Nhẫn trên, Bao tay, Ngọc bội, Thắt lưng, Nhẫn dưới.
    * **Dây nối kích ẩn theo cặp:** Trạng thái Bật (sáng theo màu Hành) và Tắt (xám đứt nét) khi trỏ chuột vào ô.
18. **Hệ thống Icon ($32 \times 32\text{ px}$ — Tổng 25 Icon):**
    * *6 Icon trang bị mở:* Kiếm tập, Kiếm Bậc 1, Áo Bậc 1, Mũ Bậc 1, Dây chuyền Bậc 1, Hộ Tâm Kính Bậc 1.
    * *6 Icon bóng mờ ô khóa (qua rà soát IP):* Giày, Nhẫn trên, Bao tay, Ngọc bội, Thắt lưng, Nhẫn dưới.
    * *6 Icon tài nguyên & bình:* Tinh Phách khóa, Tinh Phách mở, Tiền khóa, Tiền Vạn, Bình HP, Bình Mana.
    * *5 Icon Ngũ Hành:* Kim, Mộc, Thủy, Hỏa, Thổ.
    * *2 Icon kỹ năng bổ trợ UI:* Trảm Phong Kiếm, Khinh Công (+ dùng icon Kiếm cho Đánh thường).
19. **4 Cửa sổ (Panels):**
    * Túi đồ 24 ô + Kho chờ (`pending`).
    * Tooltip trang bị (4 dòng hiện, 2 dòng ẩn bật/tắt, tiến độ TGPH `15/25`, điều kiện kích ẩn, chú thích C4 cho Áo).
    * Cửa sổ Thợ rèn (Sửa đồ miễn phí/tính phí, Phân giải, Tẩy trị số / Tẩy loại dòng, hộp Preview hiển thị thẳng ứng viên duy nhất theo C15).
    * Cửa sổ Cửa ải (chọn Đối chứng / Có thưởng, bảng kết quả `WON / LOST / ABANDONED`).

---

## Phần 5: Phương Án Tạo Ảnh & Pipeline Sản Xuất Tối Ưu (Cho 1 Dev + AI Agent)

Để 1 lập trình viên hoàn thành đúng tiến độ 16 tuần mà **không rơi vào bẫy kẹt art** (vẽ tay $8\text{ states} \times 5\text{ hướng} \times 5\text{ lớp}$ là bất khả thi nếu tự vẽ từng pixel), dự án áp dụng **Chiến lược Lai 3 Kênh (Hybrid Pipeline)** kết hợp **Script Hậu Kỳ Tất Định**.

### 5.1 Chọn Phương Án Tạo Ảnh Tối Ưu Cho Từng Nhóm Tài Sản

| Nhóm tài sản | Phương án tạo ảnh khuyên dùng | Lý do tối ưu cho 1 Dev & Độ đồng bộ |
| :--- | :--- | :--- |
| **Nhân vật (Paper-Doll 5 lớp), Quái thường, Elite, NPC** | **Kênh A — Pre-render 3D Low-Poly / Voxel sang 2D Pixel Art (Blender Orthographic)** *(hoặc thuê gói Core Kit 2D vẽ tay nếu có ngân sách)* | • **Độ đồng bộ 100%:** Chỉ dựng 1 khung xương (Rig) cho nhân vật và 1 cho quái, xoay camera tự động xuất trọn 5 hướng $\times$ 8 states.<br>• **Khóa Pivot $0\text{ px}$ tự nhiên:** Gốc tọa độ `(0, 0, 0)` của Rig luôn chiếu vào đúng `(32, 52)` trên mọi frame và mọi lớp (`body`, `head`, `weapon` tách render pass riêng).<br>• **Normal Map chính xác toán học:** Blender xuất thẳng pass `View-Space Normal` chuẩn OpenGL `Y+` khớp từng pixel với Diffuse, không phải vẽ tay hay đoán chiều khối. |
| **Tileset 5 khu vực, Props, Đèn lồng & Khung UI 9-slice** | **Kênh B — Base Asset có giấy phép thương mại rõ ràng (Itch.io / OpenGameArt) + Chỉnh sửa đồng bộ bảng màu** | • Tiết kiệm 3–4 tuần vẽ môi trường.<br>• Đưa toàn bộ ảnh gốc qua script **Master Palette Quantization** để ép toàn bộ gạch, cây, tường, đá từ nhiều gói khác nhau hòa vào đúng 1 tông màu võ hiệp duy nhất.<br>• Sinh `normalAtlas` tự động bằng **Laigter / SpriteIlluminator** theo chuẩn OpenGL `Y+`. |
| **25 UI Icons ($32 \times 32$) & VFX Kiếm khí** | **Kênh C — Vẽ nhanh trong Aseprite (hoặc AI Concept $\to$ Downscale Nearest + Sửa tay 5 phút/icon)** | • Icon chỉ là hình tĩnh $32 \times 32\text{ px}$, không cần 5 hướng hay Normal Map.<br>• *Cảnh báo kỹ thuật:* **Tuyệt đối không dùng ảnh AI thô cho Sprite Animation** vì AI tạo *mixels* (hạt pixel không đều), vỡ tỷ lệ giữa 5 hướng và không giữ được điểm neo chân cố định. Chỉ dùng AI làm ảnh phác thảo tham chiếu rồi đồ lại trên lưới $32 \times 32$. |

### 5.2 Thông Số Kỹ Thuật Chuẩn Để Pre-render 3D $\to$ 2D Isometric 2:1 (Kênh A — Blender)

Nếu triển khai bằng Blender (miễn phí, chạy script Python tự động xuất toàn bộ 5 hướng trong 1 lệnh):
1. **Thiết lập Camera:** Chọn chế độ **Orthographic**, góc xoay `Rotation X = 60°` (nhìn xuống $30^\circ$ so với mặt ngang vì $\sin(30^\circ) = 0.5$ tạo tỷ lệ Isometric **2:1 chính xác tuyệt đối**), `Rotation Y = 0°`.
2. **Xoay 5 hướng gốc quanh trục Z (từ gốc nhân vật):** Render tự động lần lượt ở 5 góc `Z`: $0^\circ$ (`S`), $45^\circ$ (`SE`), $90^\circ$ (`E`), $135^\circ$ (`NE`), $180^\circ$ (`N`).
3. **Độ phân giải & Chống khử răng cưa (Crisp Pixel):**
   * Độ phân giải xuất khớp thẳng frame: $64 \times 64\text{ px}$ (Nhân vật/Quái) hoặc $96 \times 96\text{ px}$ (Elite).
   * Tắt hoàn toàn Anti-Aliasing (`Filter Size = 0.01 px` trong Cycles/Eevee), nền trong suốt (`Transparent`), dùng Shader Toon/Flat kết hợp bảng màu Master Palette.
4. **Xuất đồng thời 2 Pass đồng layout:**
   * *Pass 1 (`Diffuse`):* Màu phẳng đã qua lược màu Master Palette (chỉ bật màu không ánh sáng để WebGL2 tự tính ánh sáng động trong game).
   * *Pass 2 (`Normal`):* Xuất `Camera-Space Normal` mã hóa về dải $[0, 1]$ theo công thức `(N * 0.5) + 0.5` (khớp chuẩn OpenGL `Y+`: mặt hướng phải đỏ, hướng trên lục, hướng thẳng camera xanh lam `#8080ff`).
5. **Tách lớp Paper-Doll không bị che sai:** Khi render lớp `weapon`, bật chế độ `Holdout` (mặt nạ cắt rỗng) lên lớp `body`/`head` nếu vũ khí nằm sau thân ở các hướng `N`/`NE`, giúp ghép 5 lớp trong PixiJS chính xác như 3D thật.

### 5.3 Pipeline Hậu Kỳ & Đóng Gói Tự Động (`tools/asset-pipeline/`)

Viết một công cụ dòng lệnh (Node.js/Sharp hoặc Python/Pillow) chạy tự động sau khi có frame thô từ Kênh A/B/C:

```text
[Frame thô: Diffuse + Normal]
      │
      ▼ (1) Alpha Cleaner: Ép alpha nhị phân (a >= 128 -> 255, ngược lại -> 0)
      ▼ (2) Palette Quantizer: Ánh xạ màu Diffuse vào Master Palette (tùy chọn Palette Swap cho Quái Khe Đá)
      ▼ (3) Normal Validator: Kiểm tra chuẩn OpenGL Y+ (nền trống = #8080ff, vector có độ dài ~ 1.0)
      ▼ (4) Pivot & Atlas Packer: Khóa neo nguyên (pivotX, pivotY), ghép lưới đều vào PNG tối ưu dung lượng (oxipng)
      ▼ (5) Manifest Emitter: Tự động xuất manifest.json (schemaVersion: '1.0.0')
      ▼ (6) CI QA Gate (Fail-Closed): Kiểm tra 5 điều kiện bắt buộc trước khi cho phép commit
```

### 5.4 Quy ước Đặt tên & Cấu trúc Thư mục Tài nguyên (`packages/client/public/assets/`)

Giúp Coding Agent nạp tự động mọi tài nguyên mà không cần sửa đường dẫn thủ công:

```text
packages/client/public/assets/
├── ASSETS_LICENSE.md                # Sổ theo dõi nguồn gốc & giấy phép IP (bắt buộc theo v1.3)
├── palette/
│   └── master_palette.json          # Bảng màu chuẩn 3 tầng dùng cho script lượng tử hóa
├── sprites/
│   ├── char_water_body/             # manifest.json + diffuse.png + normal.png
│   ├── char_water_head/
│   ├── char_water_back/
│   ├── wpn_sword_training/
│   ├── wpn_sword_tier1/
│   ├── mob_outskirt/
│   ├── mob_ravine/                  # Tạo tự động bằng palette swap từ mob_outskirt
│   ├── mob_arena_elite/
│   └── npc_blacksmith/
├── vfx/
│   ├── vfx_sword_basic/
│   ├── vfx_tram_phong/
│   ├── vfx_khinh_cong/
│   └── vfx_status_particles/
├── maps/
│   ├── tileset_alpha_5zones/        # diffuse.png + normal.png + tiles.json
│   └── props_alpha/                 # BLOCKED, LOW_OBS, lantern_light
└── ui/
    ├── panels_9slice.png            # Khung 9-slice dùng chung toàn bộ UI
    ├── bat_quai_bg.png              # Nền sơ đồ Bát Quái 11 ô
    └── icons_32x32/                 # Atlas 25 icon chuẩn 32x32 px + icons.json
```

---

## Phần 6: Lộ Trình Dựng 3 Đợt & Cổng Kiểm Định CI (Fail-Closed)

### 6.1 Lộ trình 3 Đợt khớp Lịch 16 Tuần

| Đợt | Tuần thực hiện | Đầu ra hình ảnh cụ thể | Mục tiêu & Cổng nghiệm thu |
| :--- | :---: | :--- | :--- |
| **Đợt 1: Placeholder Hình Học** | Tuần 1–2 | 0 tệp ảnh — dùng `mapPlaceholder`, `telegraphPlaceholder`, `entityPlaceholder` bằng PixiJS `Graphics` tuân theo đúng 3 tầng màu. | Mở khóa ngay vòng combat 20 TPS, 2 client đấu tay đôi, cảnh 2v1, đo `G0-NET-FEEL` và `G0-PERF-SVR`. |
| **Đợt 2: Vertical Slice (`G0-ART-SHADER`)** | Tuần 3–4 | **Bộ chuẩn tối thiểu:** 1 Nhân vật Thủy (`body`+`head`+`wpn_sword_tier1`) + 1 Quái thường (`mob_outskirt`) + 1 cụm gạch Thành/Ngoại Thành + Đèn lồng + VFX Kiếm & Telegraph. | Nghiệm thu 4 điều kiện: (1) Đèn chạy 2 trục đủ 8 hướng kể cả lật Tây; (2) Điểm neo chân lệch $0\text{ px}$ khi chạy camera; (3) Đọc rõ Telegraph dưới 8 đèn; (4) $60\text{ FPS}$ (`1% low >= 55 FPS`) và tải lạnh $< 4\text{ MB}$. **Chốt quyết định giữ hay tắt Normal Map tại đây.** |
| **Đợt 3: Mở rộng Closed Alpha / Beta 1.1** | Tuần 5–10 | Quái Khe Đá (Palette Swap tự động), Elite Cửa ải ($96 \times 96$), Kiếm tập, NPC Thợ rèn, hoàn thiện Tileset 5 khu vực, Props `BLOCKED`/`LOW_OBS`, khung 9-slice, Sơ đồ Bát Quái (5 mở + 6 bóng mờ + dây nối), 25 Icon & 4 Panel UI. | Hoàn thiện 100% hình ảnh cho Playtest thăm dò (người quen) và Playtest nghiệm thu (10 người cộng đồng kiếm hiệp). |

### 6.2 Cổng Kiểm Định Tự Động (Fail-Closed CI Asset Gate)

Mọi Pull Request có thay đổi trong `packages/client/public/assets/` bắt buộc chạy script `pnpm qa:assets` và đạt 100% 6 tiêu chí sau mới được merge:

1. **Hợp lệ Manifest:** `validateAssetManifest()` trả về 0 lỗi (`schemaVersion === '1.0.0'`, `normalPolarity === 'opengl_y_plus'`, `frameWidth`, `frameHeight`, `pivotX`, `pivotY` đều là số nguyên).
2. **Đồng bộ Atlas:** `diffuse.png` và `normal.png` có kích thước rộng $\times$ cao trùng khớp tuyệt đối; chỉ số `frameIndices` không vượt quá số ô thực tế của ảnh.
3. **Alpha Nhị phân:** Trên mọi ảnh Diffuse nhân vật/quái/props/tiles, tỷ lệ pixel bán trong suốt ($0 < \alpha < 255$) bắt buộc bằng `0`.
4. **Hợp lệ Normal Map:** Mọi pixel đặc ($\alpha = 255$) trên `normal.png` có vector sau giải mã $(2c - 1)$ mang độ dài trong khoảng $[0.90, 1.10]$ và thành phần $Z > 0$ (không bị ngược mặt hoặc xuất nhầm chuẩn DirectX `Y-`).
5. **Ngân sách Dung lượng Tải Lạnh (`G0-PERF-CLI`):** Tổng dung lượng nén truyền tải (JS bundle + Map JSON + toàn bộ Asset bắt buộc lúc vào game) nhỏ hơn cứng **$4\text{ MB}$**.
6. **Tuân thủ Pháp lý IP:** Mọi thư mục asset mới thêm đều phải có dòng khai báo nguồn gốc/giấy phép tương ứng trong `ASSETS_LICENSE.md`.