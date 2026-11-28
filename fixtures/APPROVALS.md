# Biên bản duyệt fixture

**Bộ:** v0.2 · **configVersion:** `content-0.1.0` · **Trạng thái:** chờ duyệt

## Quy tắc

- Mỗi tệp có một dòng. Dev ghi `approved`, `approved_with_changes`, hoặc `rejected`.
- Hash là SHA-256 của tệp tại thời điểm duyệt. Sửa một byte là hash đổi và duyệt hết hiệu lực.
- `approved_with_changes`: ghi mã quyết định hoặc mục sửa; agent tạo phiên bản mới rồi trình lại.
- Không duyệt một tệp còn ca `blocked` thuộc module sắp code.

## Bảng duyệt

| Tệp | Phiên bản | SHA-256 | Trạng thái | Người duyệt | Ngày | Ghi chú |
| --- | --- | --- | --- | --- | --- | --- |
| `arena.v0.1.json` | 0.1.0 | `46f9a3f0bb40bfc92d9a75db9a730bae3a18d7636a894e9126a06f97fa24030f` | pending |  |  |  |
| `attack-timing.v0.2.json` | 0.2.0 | `bb5e1eb6be767a825868b097fc0d1168a670be642c0fb421d66728e4788b4a96` | pending |  |  |  |
| `content-requirements.v0.1.json` | 0.1.0 | `b42e7f6a23b88e3939324c7cbf008ba203510d2db8f8f422d98c0b535a52a598` | pending |  |  |  |
| `damage.v0.1.json` | 0.1.0 | `f4c6c48d002df8834bd4f115d6240ef8e82855b77a493c35d02e9e8bcd279766` | pending |  |  |  |
| `determinism.v0.1.json` | 0.1.0 | `9c022b6f7c598757df2717457f43cf78cb23b27d953b5c6aecb3622f03cfaec7` | pending |  |  |  |
| `durability.v0.1.json` | 0.1.0 | `390d77b19ef719448d2129c90b565519a206a82363f4d7924c30e2cdc2976e9d` | pending |  |  |  |
| `economy.v0.1.json` | 0.1.0 | `60c6f70f4c3b84b70db8892126e429bdcf9fa77d22f107b770d8e079ef0e382f` | pending |  |  |  |
| `gates.v0.1.json` | 0.1.0 | `119d6864e8284203a45ad420992ee949f1681e7119beb57a7c5b9bb0730d1077` | pending |  |  |  |
| `ledger.v0.1.json` | 0.1.0 | `ca6eba52b3beba8a410387ed738a9405a2a3082447b31b331f59b40f6a93b735` | pending |  |  |  |
| `links.v0.2.json` | 0.2.0 | `d1bf5f82faf7becf70a3eb2b8184e15a1469b2f34afeafd5c44605e111c697c8` | pending |  |  |  |
| `lock.v0.1.json` | 0.1.0 | `ea11c69aa1ab089d3ba0bd2dd5c1529020c1a8685a6a31aa6da6e75484c5ac46` | pending |  |  |  |
| `manifest.v0.1.json` | 0.1.0 | `bf2376d94881244619a86d433ebfe8d4a74cf9f7aea0620f40e8b9c500e32f99` | pending |  |  |  |
| `palette.v0.1.json` | 0.1.0 | `3100b4da2c8e0300c2d53e1ccd14fa4b8a962388d183b3475b682db35de7088b` | pending |  |  |  |
| `progress.v0.1.json` | 0.1.0 | `1c6012a3b970de8605c89e534fc7a21bdc87cb7038115c01b0f87019740cacbc` | pending |  |  |  |
| `regen.v0.1.json` | 0.1.0 | `59594c71847544293aa0192856275850c0e2c7e159844a24ebfd3e0be7201762` | pending |  |  |  |
| `reroll.v0.1.json` | 0.1.0 | `bffd30285bf558010df8ba90ab3019a8da8b16b40d0f3dd5844315ba16212997` | pending |  |  |  |
| `stats.v0.1.json` | 0.1.0 | `413c4cfa89f3f8850c9d7699ae99a3673be960357a6a262c8e00f1c451c1c8c9` | pending |  |  |  |
| `ticks.v0.1.json` | 0.1.0 | `2f951b3b08f5fdc38a9c74d90c7732ec2ac53e59f48da263c99972290d8bf9a9` | pending |  |  |  |
| `wire.v0.2.json` | 0.2.0 | `2af472b73b92e6beef29aa42b73b3bf76025f6997a50d107a7452537dfcc3a07` | pending |  |  |  |

## Duyệt theo nhóm

| Nhóm | Tệp | Điều kiện mở module |
| --- | --- | --- |
| Lõi W01 | damage, attack-timing, ticks, regen, progress | Duyệt số học, nhịp, thời gian; chốt Q-02, Q-04, Q-05 |
| Sở hữu | ledger, arena | Chốt Q-06, Q-08 |
| Giao thức | wire, gates | Chốt Q-09 (0x0201, subprotocol) |
| Art | manifest, palette | Chốt Q-02 (tile), Q-03 (schemaVersion) |
| Trang bị | links, stats, durability | Chốt trị số dòng; cấu trúc đã đủ |
| Thợ rèn | reroll, lock | Cần Q-07 (bảng giá) |
| Kinh tế | economy, content-requirements | Cần Alpha 1.0 |
| Tất định | determinism | Chốt Q-10 (RNG) |

## Chữ ký

- Người duyệt: ____________________
- Vai trò: dev phụ trách
- Ngày: ____________________
- Ghi chú chung: ________________________________________________
