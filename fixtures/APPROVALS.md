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
| `arena.v0.1.json` | 0.1.0 | `5f732e8c769ebc84e4fd8a910416ea28f3e17491a49767f7823753251408b2b8` | pending |  |  |  |
| `attack-timing.v0.2.json` | 0.2.0 | `bb5e1eb6be767a825868b097fc0d1168a670be642c0fb421d66728e4788b4a96` | pending |  |  |  |
| `content-requirements.v0.1.json` | 0.1.0 | `ce890dd69c74e03064f73f6a1102ffdec1ebee5a29c29794df653a14d30cfde3` | pending |  |  |  |
| `damage.v0.1.json` | 0.1.0 | `f4c6c48d002df8834bd4f115d6240ef8e82855b77a493c35d02e9e8bcd279766` | pending |  |  |  |
| `determinism.v0.1.json` | 0.1.0 | `9c022b6f7c598757df2717457f43cf78cb23b27d953b5c6aecb3622f03cfaec7` | pending |  |  |  |
| `durability.v0.1.json` | 0.1.0 | `390d77b19ef719448d2129c90b565519a206a82363f4d7924c30e2cdc2976e9d` | pending |  |  |  |
| `economy.v0.1.json` | 0.1.0 | `60c6f70f4c3b84b70db8892126e429bdcf9fa77d22f107b770d8e079ef0e382f` | pending |  |  |  |
| `gates.v0.1.json` | 0.1.0 | `119d6864e8284203a45ad420992ee949f1681e7119beb57a7c5b9bb0730d1077` | pending |  |  |  |
| `ledger.v0.1.json` | 0.1.0 | `784d086163d618782a7c7293b3443cdafd648b211d19ad476d84211c38e4d7dc` | pending |  |  |  |
| `links.v0.2.json` | 0.2.0 | `d1bf5f82faf7becf70a3eb2b8184e15a1469b2f34afeafd5c44605e111c697c8` | pending |  |  |  |
| `lock.v0.1.json` | 0.1.0 | `ea11c69aa1ab089d3ba0bd2dd5c1529020c1a8685a6a31aa6da6e75484c5ac46` | pending |  |  |  |
| `manifest.v0.1.json` | 0.1.0 | `626197d6f2a390f0d31dc72fa114553673f53697713c623d5db2f3c811083ab7` | pending |  |  |  |
| `palette.v0.1.json` | 0.1.0 | `3100b4da2c8e0300c2d53e1ccd14fa4b8a962388d183b3475b682db35de7088b` | pending |  |  |  |
| `progress.v0.1.json` | 0.1.0 | `1c6012a3b970de8605c89e534fc7a21bdc87cb7038115c01b0f87019740cacbc` | pending |  |  |  |
| `regen.v0.1.json` | 0.1.0 | `1c6c30cd3d1fe5d7b87c832bccdb5bb8426f8d43f7cd1b261628179e7921bec7` | pending |  |  |  |
| `reroll.v0.1.json` | 0.1.0 | `bffd30285bf558010df8ba90ab3019a8da8b16b40d0f3dd5844315ba16212997` | pending |  |  |  |
| `stats.v0.1.json` | 0.1.0 | `413c4cfa89f3f8850c9d7699ae99a3673be960357a6a262c8e00f1c451c1c8c9` | pending |  |  |  |
| `ticks.v0.1.json` | 0.1.0 | `0977cf8d29302cfd4f967cc5e507da4417dd67405f146f85df056dae23a2b7dd` | pending |  |  |  |
| `wire.v0.2.json` | 0.2.0 | `c9fd41f80f8e45ea66ea52003fc05134b68811e70353e0e8ca02ebd3b060f753` | pending |  |  |  |

## Duyệt theo nhóm

| Nhóm | Tệp | Điều kiện mở module |
| --- | --- | --- |
| Lõi W01 | damage, attack-timing, ticks, regen, progress | Đã chốt Q-04 (+60), Q-05 (cửa sổ 60 mới) |
| Sở hữu | ledger, arena | Đã chốt Q-06 (pity theo món); còn Q-08 |
| Giao thức | wire, gates | Đã chốt 0x0201 + `nhk.v1.2` |
| Art | manifest, palette | Đã chốt tile 96×48; còn Q-02b (scale 1,5×), Q-03 (schemaVersion) |
| Trang bị | links, stats, durability | Chốt trị số dòng; cấu trúc đã đủ |
| Thợ rèn | reroll, lock | Cần Q-07 (bảng giá) |
| Kinh tế | economy, content-requirements | Cần Alpha 1.0 |
| Tất định | determinism | Chốt Q-10 (RNG) |

## Chữ ký

- Người duyệt: ____________________
- Vai trò: dev phụ trách
- Ngày: ____________________
- Ghi chú chung: ________________________________________________
