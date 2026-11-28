# Fixtures

Fixture là hợp đồng số giữa dev và agent. Test sinh từ `expected`, không sinh từ code.

## Quy ước tệp

```json
{
  "fixtureSet": "damage",
  "version": "0.1.0",
  "status": "draft_for_dev_approval",
  "configVersion": "content-0.1.0",
  "ruleIds": ["R-DMG-01"],
  "sources": [{ "doc": "01-Closed-Alpha-1.2", "section": "03", "quote": "…" }],
  "cases": []
}
```

Mỗi ca có tối thiểu:

- `id`: bất biến, không đổi nghĩa.
- `ruleIds`: trỏ về ma trận `docs/w01/01-rules-module-test-matrix.md`.
- `input` và `expected`.
- `derivation`: cách suy ra, để người đọc kiểm lại không cần chạy code.
- `status`: `verified` | `derived` | `blocked` | `open`.

## Trạng thái

- `verified`: số có trong tài liệu và đã kiểm bằng máy.
- `derived`: suy ra từ công thức/câu chữ, có thể có cách hiểu khác; phải được dev chốt.
- `blocked`: thiếu dữ liệu nguồn; không được dùng để code phần đó.
- `open`: quyết định thiết kế có chủ đích, chưa tới hạn.

## Bất biến

- Fixture đã duyệt không được sửa. Đổi nghĩa phải tạo phiên bản mới.
- Không nới `expected` để test xanh.
- Mọi ca `blocked` phải giữ nguyên trong tệp, không xóa, để CI báo phần còn thiếu.
- `configVersion` tăng khi đổi bất kỳ số nào.

## Cách chạy

```bash
npm test            # validate schema, id duy nhất, ruleIds, hash, byte fixture
npm run fixtures:check
pnpm test:fixtures  # khi có code
pnpm replay --seed ...  # chạy lại cùng seed, so hash
```

## Tệp hiện có

- `damage`, `attack-timing`, `ticks`, `regen`, `progress`: số học, nhịp, thời gian.
- `links`, `stats`, `durability`, `reroll`, `lock`: trang bị và Thợ rèn.
- `arena`, `ledger`, `economy`: sở hữu, cửa ải, kinh tế.
- `wire` (v0.2), `gates`, `manifest`, `palette`: giao thức, 7 cổng G0, hoạt ảnh, màu.
- `determinism`, `content-requirements`: replay và danh mục content.

## Duyệt

Ghi vào `APPROVALS.md`: tệp, phiên bản, SHA-256, người duyệt, ngày, ghi chú. CI so hash và chặn PR sửa tệp đã duyệt nếu thiếu nhãn.
