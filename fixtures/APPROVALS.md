# Biên bản duyệt fixture

**Bộ:** v0.2 · **configVersion:** `content-0.1.0` · **Trạng thái:** chờ duyệt fixture (quyết định đã chốt)

## Quy tắc

- Mỗi tệp có một dòng. Dev ghi `approved`, `approved_with_changes`, hoặc `rejected`.
- Hash là SHA-256 của tệp tại thời điểm duyệt. Sửa một byte là hash đổi và duyệt hết hiệu lực.
- `approved_with_changes`: ghi mã quyết định hoặc mục sửa; agent tạo phiên bản mới rồi trình lại.
- Không duyệt một tệp còn ca `blocked` thuộc module sắp code.

## Bảng duyệt

| Tệp | Phiên bản | SHA-256 | Trạng thái | Người duyệt | Ngày | Ghi chú |
| --- | --- | --- | --- | --- | --- | --- |
| `arena.v0.1.json` | 0.1.0 | `0599904f51731de2172d62bd9f71dc5694ba34b03e51604f2b2eca449229193e` | pending |  |  |  |
| `attack-timing.v0.2.json` | 0.2.0 | `164e4ee50cf624b62ef8ee64a7d5390c6b3e8e30b7cf4096c3b4a92b6705316d` | pending |  |  |  |
| `content-requirements.v0.1.json` | 0.1.0 | `f4ed67d51e5a73032a3fe33430082f7b1444fd1ecceafc5fa03bcc560373464e` | pending |  |  |  |
| `damage.v0.1.json` | 0.1.0 | `f4c6c48d002df8834bd4f115d6240ef8e82855b77a493c35d02e9e8bcd279766` | pending |  |  |  |
| `determinism.v0.1.json` | 0.1.0 | `1b1bc01ffb5f9039e10574096f6b6342f4d43aa38789a4c1ab87a204ff17d562` | pending |  |  |  |
| `durability.v0.1.json` | 0.1.0 | `fcdf70fde4d66388c909cf01153478c0eace42764a310bd11f22b4f19c24c47a` | pending |  |  |  |
| `economy.v0.1.json` | 0.1.0 | `ffa4f71c470401aedc038838ddcdd2f1ce0683a70ebe73eebf9c303d50d41da0` | pending |  |  |  |
| `gates.v0.1.json` | 0.1.0 | `610c18d4c1d60e98457c59dd62212ac5a7c2413091dea4b1209ef030a2f1b0d8` | pending |  |  |  |
| `ledger.v0.1.json` | 0.1.0 | `4e9c4919a0c0ca9ad786413414fe0fce7a401474fee53b40f31ea3369072824a` | pending |  |  |  |
| `links.v0.2.json` | 0.2.0 | `d1bf5f82faf7becf70a3eb2b8184e15a1469b2f34afeafd5c44605e111c697c8` | pending |  |  |  |
| `lock.v0.1.json` | 0.1.0 | `3ca0b2122b053868a8e14735720fe435904255cba2b35e1ae5224ac8179db13d` | pending |  |  |  |
| `manifest.v0.1.json` | 0.1.0 | `3d82c2b4cbd67a4356e3be449e1658cd54416e75ed7cb3f2e4a86decb4aa8c95` | pending |  |  |  |
| `palette.v0.1.json` | 0.1.0 | `3100b4da2c8e0300c2d53e1ccd14fa4b8a962388d183b3475b682db35de7088b` | pending |  |  |  |
| `progress.v0.1.json` | 0.1.0 | `6ec5132b5af3ab3df3a4156136dcc4d2e81054238d3e1f6fb9ea7ae213657fa1` | pending |  |  |  |
| `regen.v0.1.json` | 0.1.0 | `d21854b1f6ba64a437e20ef6994d7773d83b06f7500c4cd285845838befcddda` | pending |  |  |  |
| `reroll.v0.1.json` | 0.1.0 | `a4d6ca279eb0cf28b87215e1de8d9623dbdcc596ee878268bf6650969333501d` | pending |  |  |  |
| `stats.v0.1.json` | 0.1.0 | `361fe4a728e000ba05da8f083dd92028cb110188e82ea7c785b7f93e6403f9a1` | pending |  |  |  |
| `ticks.v0.1.json` | 0.1.0 | `daf97c9e5736af0932f8712006d9180d605d65149b8f5d9c12b6b4e910f30bae` | pending |  |  |  |
| `wire.v0.2.json` | 0.2.0 | `c9fd41f80f8e45ea66ea52003fc05134b68811e70353e0e8ca02ebd3b060f753` | pending |  |  |  |

## Duyệt theo nhóm

| Nhóm | Tệp | Điều kiện mở module |
| --- | --- | --- |
| Lõi W01 | damage, attack-timing, ticks, regen, progress | Đã chốt Q-04 (+60), Q-05 (cửa sổ 60 mới) |
| Sở hữu | ledger, arena | Đã chốt Q-06 (pity theo món); còn Q-08 |
| Giao thức | wire, gates | Đã chốt 0x0201 + `nhk.v1.2` |
| Art | manifest, palette | Đã chốt tile 96×48, Q-02b chỉ tile; còn Q-03 (schemaVersion) |
| Trang bị | links, stats, durability | Chốt trị số dòng; cấu trúc đã đủ |
| Thợ rèn | reroll, lock | Cần Q-07 (bảng giá) |
| Kinh tế | economy, content-requirements | Duyệt gap spec §4/5 |
| Tất định | determinism | Chốt Q-10 (RNG) |

## Chữ ký

- Người duyệt: ____________________
- Vai trò: dev phụ trách
- Ngày: ____________________
- Ghi chú chung: ________________________________________________
