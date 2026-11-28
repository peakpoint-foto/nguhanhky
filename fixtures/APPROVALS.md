# Biên bản duyệt fixture

**Bộ:** v0.1 · **configVersion:** `content-0.1.0` · **Trạng thái:** chờ duyệt

## Quy tắc

- Mỗi tệp có một dòng. Dev ghi `approved`, `approved_with_changes`, hoặc `rejected`.
- Hash là SHA-256 của tệp tại thời điểm duyệt. Sửa một byte là hash đổi và duyệt hết hiệu lực.
- `approved_with_changes`: ghi mã quyết định hoặc mục sửa; agent tạo phiên bản mới rồi trình lại.
- Không duyệt một tệp còn ca `blocked` thuộc module sắp code.

## Bảng duyệt

| Tệp | Phiên bản | SHA-256 | Trạng thái | Người duyệt | Ngày | Ghi chú |
| --- | --- | --- | --- | --- | --- | --- |
| `arena.v0.1.json` | 0.1.0 | `46f9a3f0bb40bfc92d9a75db9a730bae3a18d7636a894e9126a06f97fa24030f` | pending |  |  |  |
| `attack-timing.v0.1.json` | 0.1.0 | `875830868c2a5f29ece0dde88c0c4357bd183968c2fa9eeed6283eecd0861293` | pending |  |  |  |
| `content-requirements.v0.1.json` | 0.1.0 | `ca161123620d9a6f13375bc9632ebfc9eec5d7c402f2190f6160ccc6ed236f29` | pending |  |  |  |
| `damage.v0.1.json` | 0.1.0 | `f4c6c48d002df8834bd4f115d6240ef8e82855b77a493c35d02e9e8bcd279766` | pending |  |  |  |
| `determinism.v0.1.json` | 0.1.0 | `9c022b6f7c598757df2717457f43cf78cb23b27d953b5c6aecb3622f03cfaec7` | pending |  |  |  |
| `durability.v0.1.json` | 0.1.0 | `390d77b19ef719448d2129c90b565519a206a82363f4d7924c30e2cdc2976e9d` | pending |  |  |  |
| `economy.v0.1.json` | 0.1.0 | `60c6f70f4c3b84b70db8892126e429bdcf9fa77d22f107b770d8e079ef0e382f` | pending |  |  |  |
| `ledger.v0.1.json` | 0.1.0 | `ca6eba52b3beba8a410387ed738a9405a2a3082447b31b331f59b40f6a93b735` | pending |  |  |  |
| `links.v0.1.json` | 0.1.0 | `820e8a4ead3a100bc57eb12c7e82a4e0a7060f867dbe6ecc4fe4a8d157dcbe61` | pending |  |  |  |
| `lock.v0.1.json` | 0.1.0 | `ea11c69aa1ab089d3ba0bd2dd5c1529020c1a8685a6a31aa6da6e75484c5ac46` | pending |  |  |  |
| `manifest.v0.1.json` | 0.1.0 | `ffa3caf26409da782fd1a878b0a1fbbf2133c03ca545ec295a08d670e25b18c5` | pending |  |  |  |
| `progress.v0.1.json` | 0.1.0 | `1c6012a3b970de8605c89e534fc7a21bdc87cb7038115c01b0f87019740cacbc` | pending |  |  |  |
| `regen.v0.1.json` | 0.1.0 | `59594c71847544293aa0192856275850c0e2c7e159844a24ebfd3e0be7201762` | pending |  |  |  |
| `reroll.v0.1.json` | 0.1.0 | `bffd30285bf558010df8ba90ab3019a8da8b16b40d0f3dd5844315ba16212997` | pending |  |  |  |
| `ticks.v0.1.json` | 0.1.0 | `05e2b3e62416509dc126952d24a83d3eff6e5ecf5a25c7f6a0c0a1d6c541e0ec` | pending |  |  |  |
| `wire.v0.1.json` | 0.1.0 | `3fbc8c09f980504cd40f3d8973d430f635cad99104f64b9831bf18fc46f62df1` | pending |  |  |  |

## Duyệt theo nhóm

| Nhóm | Tệp | Điều kiện mở module |
| --- | --- | --- |
| Số học | damage, attack-timing | Duyệt 4 fixture gốc + biên + quy ước tick |
| Thời gian | ticks, regen | Chốt D-02, D-03 |
| Tiến trình | progress | Chấp nhận bốn mốc; bảng cấp đầy đủ có thể đến sau |
| Sở hữu | ledger, arena | Chốt D-06, D-15, D-16 |
| Tẩy/khóa | reroll, lock | Cần D-04 và bảng giá |
| Art | manifest | Chốt D-01, D-17 |
| Tất định | determinism | Chốt D-18 |
| Content | content-requirements | Duyệt checklist; giá trị điền dần |

## Chữ ký

- Người duyệt: ____________________
- Vai trò: dev phụ trách
- Ngày: ____________________
- Ghi chú chung: ________________________________________________
