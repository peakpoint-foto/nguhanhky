# W04 · Art pilot — 5 hướng, frame/pivot, tiêu chí chốt

## Trạng thái

- Pipeline atlas + validator: **xong** (`assets/atlas/character.json`, `packages/client/src/atlas.ts`, `tests/atlas.test.ts`).
- Sinh 5 ảnh concept: **bị chặn** — provider ảnh trả `Insufficient balance` (credit OpenCode Models). Cần user top-up rồi chạy lại 5 prompt bên dưới.
- Playtest: chưa chạy, phụ thuộc ảnh.

## Ràng buộc kỹ thuật bắt buộc

| Hạng mục | Giá trị | Nguồn |
| --- | --- | --- |
| Tile | 96×48 WU-projected, ô 64 WU | dev chốt W01 |
| Frame nhân vật | 96×96, pivot đáy-giữa `(0.5, 1.0)` | `atlas.ts` |
| Hướng | 5: S, SW, W, NW, N | `FACINGS` |
| Idle | 2 frame × 24 tick (1.2 s @20 TPS) | `character.json` |
| Run | 4 frame × 2 tick (0.4 s/vòng) | `character.json` |
| Màu ngũ hành | Kim trắng, Mộc lục, Thủy lam, Hỏa xích, Thổ hoàng | content W01 |
| Đọc được | Silhouette rõ ở 96×96, không dựa vào chi tiết <2 px | tiêu chí dưới |

## 5 hướng mỹ thuật

| # | Hướng | Palette | Điểm mạnh | Rủi ro |
| --- | --- | --- | --- | --- |
| 1 | Pixel 32-bit cổ điển | Ngũ hành bão hòa, viền đậm | Rẻ nhất, đọc tốt, xuất sprite nhanh | Dễ giống game khác, kém bản sắc |
| 2 | Mực tàu (sumi-e) | Đen/xám + son | Bản sắc Việt–Á, thanh thoát | Khó animate, dễ nhòe ở 96 px |
| 3 | Đồng Đông Sơn | Teal patina + vàng cổ | Bản sắc mạnh, hoa văn trống đồng | Hoa văn dày gây nhiễu silhouette |
| 4 | Lụa Hội An | Pastel, ánh đèn lồng | Ấm, dễ thương, thân thiện | Tương phản thấp trên nền tối |
| 5 | Sơn mài đêm | Đen sơn + chu sa + lá vàng | Tương phản cao, kịch tính | Khó giữ chi tiết nhỏ, dễ tối |

## Rubric chấm (thang 5)

1. **Readability**: nhận ra class/vũ khí trong 300 ms ở 96×96.
2. **Element coding**: phân biệt 5 hệ bằng màu + hình, không chỉ màu.
3. **Animation cost**: idle 2 + run 4 frame/hướng vẽ được trong ≤2 ngày/người.
4. **Cultural fit**: không phải "Trung Hoa phong" chung chung; có dấu ấn Việt.
5. **Production risk**: số frame phải vẽ lại khi đổi palette, khả năng atlas hoá.

Chốt khi: tổng ≥ 20/25 **và** không hướng nào thấp hơn 3 ở Readability.

## Protocol playtest

- **Máy**: dựng atlas thử, render 5 hướng × idle/run ở 1× và 2×, chụp screenshot, đo thời gian nhận diện (5 người × 10 ảnh, random thứ tự). Ngưỡng: ≥80% đúng hướng trong 300 ms.
- **Người**: 5 người chơi thử 10 phút, hỏi 3 câu: nhận ra hệ nào, hướng di chuyển có rõ, có muốn xem thêm không.
- Ghi bảng điểm vào `docs/w01/09-art-pilot-results.md` khi có ảnh.

## Prompt sinh ảnh (chạy lại khi có credit)

Lưu vào `docs/w01/art/direction-{1..5}.png`, giữ nguyên nội dung:

1. Isometric pixel art game character concept, Vietnamese five-elements fantasy warrior, clear 32-bit pixel style, bold dark outlines, saturated elemental palette, 96x96 sprite proportions, idle stance on plain dark background, no text.
2. Ink wash concept art of a Vietnamese five-elements fantasy warrior, sumi-e brush strokes, muted black and grey with one vermilion accent, ukiyo-e influenced, isometric game character pose, plain rice-paper background, no text.
3. Dong Son bronze drum motif inspired isometric game character concept, Vietnamese fantasy warrior with patina teal and aged gold, engraved spiral patterns, stylized 2D game art, idle pose on plain dark background, no text.
4. Vietnamese silk painting style isometric game character concept, soft pastel palette, Hoi An lantern light, delicate line work, fantasy warrior with five-elements charms, idle stance on plain warm background, no text.
5. Vietnamese lacquer painting style isometric game character concept, deep black lacquer with cinnabar red and gold leaf, dramatic high contrast, five-elements fantasy warrior idle pose, plain black background, no text.

## Đề xuất mặc định (nếu playtest không phân thắng bại)

Chọn **hướng 1 (pixel 32-bit)** cho prototype vì rẻ và đọc tốt, nhưng khóa palette theo ngũ hành và thêm **một** motif Đông Sơn ở vai/viền áo để giữ bản sắc. Hướng 3 và 5 giữ làm variant cho boss/elite.
