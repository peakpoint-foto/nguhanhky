# Ngũ Hành Ký

Repo thực thi Closed Alpha theo bộ bàn giao 01/02/03, đã nhập thêm Lõi v1.1/v1.3 và Art Bible 1.1.

## Trạng thái

- Tuần: **W01 — Nền tảng**
- Cổng hiện tại: **đã duyệt tài liệu nguồn, ma trận, fixture và Q&A; code nền W01–W05 + W08 mở đầu chạy 147 test (7 PG skip khi không có DATABASE_URL) + browser E2E + bench p99**
- Chưa có dòng code sản phẩm nào. Agent chỉ được viết code sau khi dev duyệt fixture và các quyết định còn mở.
- Đã chốt: **ô = 64 WU, tile vẽ 96×48 px (1,5×)**; chỉ tile, frame nhân vật/Elite giữ cũ (D-17/Q-02/Q-02b).
- Closed Alpha 1.0 **không có**; đang soạn đặc tả thay thế tại `docs/w01/05-alpha-1.0-gap-spec.md`.

## Cấu trúc

```
docs/source/   Tài liệu gốc, giữ nguyên nội dung và checksum
docs/w01/      Hồ sơ W01: rà soát, ma trận, duyệt fixture, quyết định, Q&A
fixtures/      Fixture số, lịch tick, wire, cổng G0, palette, manifest
```

## Thứ tự đọc

1. `docs/w01/00-source-audit.md` — tài liệu nào dùng được, phần nào còn thiếu.
2. `docs/w01/01-rules-module-test-matrix.md` — 133 luật → module → test → fixture → tuần.
3. `docs/w01/02-fixture-review.md` — từng nhóm fixture, cách suy ra, việc cần duyệt.
4. `docs/w01/04-qa.md` — **Q&A chốt các điểm còn mở**.
5. `docs/w01/05-alpha-1.0-gap-spec.md` — đặc tả thay thế cho phần Alpha 1.0 bị thiếu.
6. `docs/w01/03-open-decisions.md` — quyết định gốc và trạng thái.
7. `docs/w01/06-code-plan.md` — kiến trúc code và acceptance criteria.
8. `docs/w01/07-w01-evidence.md` — bằng chứng clean checkout + gate.
9. `docs/w01/08-next-plan.md` — kế hoạch W04–W06 và các phương án thứ tự.
10. `fixtures/APPROVALS.md` — biên bản duyệt và hash.

## Nguồn

| Tệp | Vai trò |
| --- | --- |
| `01-Closed-Alpha-1.2.txt` | Luật Alpha mới |
| `02-Art-Bible-1.3.txt` | Luật hình ảnh mới |
| `03-Ke-hoach-ban-giao-agent.txt` | Quy trình, cổng |
| `04-Thiet-Ke-Loi-v1.1.md` | Lịch sử, không dùng khi xung đột |
| `05-Thiet-Ke-Loi-v1.3.md` | Chuẩn combat/tick/wire |
| `06-Art-Bible-1.1.md` | Palette + 6 kiểm asset |

## Chạy

```bash
npm test
~/harness/gates/verify.sh .
```

DB thử:

```bash
export DATABASE_URL=postgresql://postgres:postgres@localhost:5432/nguhanhky
psql "$DATABASE_URL" -f db/schema.sql
```

## Quy ước

- Mọi con số nằm trong `packages/shared/src/content/` với `configVersion` khi code; fixture là hợp đồng trước code.
- Fixture đã duyệt là bất biến. Muốn đổi phải tạo phiên bản mới và có nhãn duyệt của dev.
- Agent không được sửa `fixtures/`, `docs/source/` hoặc migration SQL nếu thiếu nhãn duyệt.
