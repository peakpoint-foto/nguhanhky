# Ngũ Hành Ký

Repo thực thi Closed Alpha theo bộ bàn giao 01/02/03.

## Trạng thái

- Tuần: **W01 — Nền tảng**
- Cổng hiện tại: **duyệt tài liệu nguồn + ma trận luật/module/test + bộ fixture đầu tiên**
- Chưa có dòng code sản phẩm nào. Agent chỉ được viết code sau khi dev duyệt fixture và các quyết định còn mở.

## Cấu trúc

```
docs/source/   Bản bàn giao gốc, giữ nguyên nội dung và checksum
docs/w01/      Hồ sơ W01: rà soát nguồn, ma trận, duyệt fixture, quyết định mở
fixtures/      Fixture số và lịch tick, có trạng thái và biên bản duyệt
```

## Thứ tự đọc

1. `docs/w01/00-source-audit.md` — tài liệu nào dùng được, phần nào thiếu, phần nào bị chặn.
2. `docs/w01/01-rules-module-test-matrix.md` — luật → module → test → fixture → tuần.
3. `docs/w01/02-fixture-review.md` — từng ca fixture, cách suy ra, việc cần duyệt.
4. `docs/w01/03-open-decisions.md` — quyết định dev phải chốt trước khi code.
5. `fixtures/APPROVALS.md` — biên bản duyệt và hash.

## Quy ước

- Mọi con số nằm trong `packages/shared/src/content/` với `configVersion` khi code; fixture trong repo này là hợp đồng trước code.
- Fixture đã duyệt là bất biến. Muốn đổi phải tạo phiên bản mới và có nhãn duyệt của dev.
- Agent không được sửa `fixtures/`, `docs/source/` hoặc migration SQL nếu thiếu nhãn duyệt.
