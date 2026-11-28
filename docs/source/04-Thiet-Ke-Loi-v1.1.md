# Ngũ Hành Ký — Bản Thiết Kế Lõi (v1.1) & Đặc Tả Kỹ Thuật Giai Đoạn 0

*   **Phiên bản tài liệu:** `v1.1` (Đã chấn chỉnh logic & khóa phạm vi sản xuất)
*   **Thể loại:** Web MMORPG 2D Isometric Võ Hiệp (Server-Authoritative)
*   **Ngăn xếp công nghệ:** Full-stack TypeScript Monorepo (`PixiJS v8 WebGL2` + `Node.js 22 LTS` / `uWebSockets.js` + `Redis` + `PostgreSQL`)
*   **Trạng thái:** Sẵn sàng khởi tạo Giai đoạn 0 (*Technical Vertical Slice*)

---

## Phần 1: Bản Thiết Kế Lõi (Core Game Blueprint v1.1)

### 1.1 Bảng chốt 8 trụ cột cốt lõi (Đã rà soát & chấn chỉnh từ v1.0)

| Trụ cột | Chốt thiết kế v1.1 | Giải quyết vấn đề cốt lõi |
| :--- | :--- | :--- |
| **Nhịp độ & Auto** | Cày chậm, Đồ Xanh 6 dòng là trung tâm. Cấp sẵn **2h Auto/ngày phía Server** nhưng **chỉ rớt EXP + Tiền khóa + Nguyên liệu khóa**. Toàn bộ **Đồ Xanh không khóa & Bí Kíp** chỉ rớt khi **chơi tay** (Vùng Đỏ, Boss, Phó bản, Giang Hồ Mật Lệnh). | Chiều lòng dân văn phòng muốn bắt kịp cấp độ, đồng thời triệt tiêu hoàn toàn động lực farm 500 acc clone vì Auto tạo ra `0` cung ứng đồ/tiền giao dịch được. |
| **Nhân vật & Build** | **Vô Môn Phái** theo kiến trúc 3 lớp: **5 Ngũ Hành gốc** + **Tâm Pháp Chủ Đạo khóa theo Hành** (mỗi hành 2 nhánh, MVP mở 1 nhánh) + **Vũ Khí Trung Cung** tự do đổi ngoài giao tranh *(đổi nóng 2 vũ khí dời sang Season 2)*. | Bảo toàn vai trò chiến thuật 5 Hành trong Bang hội; tránh đứt gãy vòng kích ẩn 10 món khi đổi vũ khí; giảm 50% áp lực cày đồ và cân bằng ở giai đoạn đầu. |
| **Chiến đấu (Combat)** | **Click-to-Move** kết hợp **Combat 2 nhịp**: đánh thường theo **mốc tốc đánh 20 TPS** + gây TGPH/Băng sát; 1–2 đại chiêu có **vùng cảnh báo Hitbox rõ (400–650ms)**. **Bỏ i-frame Khinh Công** (lướt định vị thuần, bị khóa cứng khi dính TGPH/Choáng). | Loại bỏ cảm giác ức chế do ping trình duyệt 40–100ms, vừa tay người chơi văn phòng nhưng vẫn giữ nguyên giá trị sinh tử của chỉ số TGPH/Băng sát và kỹ năng đọc chiêu né Hitbox. |
| **Trang bị & Bể xả** | **Bỏ hoàn toàn Đồ Tím & Trùng Sinh.** Đồ Xanh 6 dòng giữ ngôi vương vĩnh viễn. Phân giải Đồ Xanh thừa lấy **Tinh Phách** chỉ để: (1) Tẩy lại trị số dòng hiện có, hoặc (2) Tẩy/Khóa tối đa 1 dòng duy nhất trên 1 món đồ. | Bảo vệ cảm giác "trúng độc đắc" khi nhặt Đồ Xanh tự nhiên, đồng thời tạo đầu ra tiêu thụ liên tục cho nguồn cung Đồ Xanh trung bình. |
| **Sàn Đấu Giá & Chống RMT** | Khóa giao dịch tay đôi & vứt đồ ra đất. Nguyên liệu chạy **Order Book khớp lệnh ẩn danh**. Đồ Xanh hiếm (4–6 dòng điểm cao) bắt buộc **Đấu Giá Công Khai 12h (Bid-only)** + ẩn danh người bán + gia hạn `+5` phút chống cướp giây cuối + gắn cờ kiểm tra nếu giá đẩy bất thường vượt 5 lần trung vị. | Để thị trường tự định giá đồ cực phẩm mà không cần thuật toán đoán giá trần; triệt tiêu kẽ hở rửa tiền/chuyển Tiền Vạn qua đồ rác. |
| **Doanh thu (F2P)** | Miễn phí giờ chơi + **Thẻ Hành Hiệp** (69k–99k/tháng, không tăng lực chiến: mở cổng đăng bán Sàn Đấu Giá, tăng ô rương, lọc nhặt đồ thông minh) + Ngoại trang nổi bật trên 2D Pixel Art (**Thú cưỡi, Hào quang vũ khí, Vệt Khinh Công, Skill VFX**). | Tạo dòng tiền định kỳ nuôi hạ tầng Server Authoritative, bổ sung lớp lọc kinh tế chặn acc rác mà vẫn giữ cam kết 100% không Pay-to-Win. |
| **Quy mô & Hạ tầng** | Giới hạn cứng **100–120 người/Map Worker**. Bãi thường phân kênh tự động; Vùng Đỏ/Boss **1 kênh duy nhất**. Biên Quan Tranh Bá chuẩn **30v30**; Công Thành chia **3 phân khu song song (30v30/trụ)**. | Đảm bảo Node.js 20 TPS không vỡ ngân sách 50ms/tick và màn hình WebGL2 60 FPS hiển thị rõ vùng cảnh báo Hitbox cùng ánh sáng Normal Map. |
| **An toàn IP & Pháp lý** | Tẩy sạch 100% danh từ riêng của JX1, xây dựng bộ thuật ngữ võ hiệp nguyên bản (*Thanh Khê Trấn*, *Biên Quan Tranh Bá*, *Giang Hồ Mật Lệnh*, *Tinh Phách*, *Thẻ Hành Hiệp*). | Loại trừ rủi ro tranh chấp sở hữu trí tuệ theo khung pháp lý bản quyền số hiện hành và sẵn sàng phát hành độc lập lâu dài. |

---

### 1.2 Tô-pô Trang Bị: "Bát Quái Hộ Thể + Trung Cung Binh Khí"

*   **Vòng ngoài (10 món phòng ngự & phụ kiện — 5 cặp khép kín):** Thay vị trí Vũ khí trong cặp 2 cổ điển bằng ô **Hộ Tâm Kính**. Năm cặp trang bị nối tiếp theo vòng Tương Sinh ($Mộc \to Hỏa \to Thổ \to Kim \to Thủy \to Mộc$) để kích hoạt 3 dòng ẩn phòng ngự (Kháng ngũ hành, TGPH, Giảm làm chậm, Sinh lực, Nội lực, CHSTTNL). Giao diện Web hiển thị **dây nối phát sáng (Visual Link)** khi di chuột vào từng ô.
*   **Trung Cung (Ô Vũ Khí chính):** Tách riêng ở tâm sơ đồ, nhận kích ẩn trực tiếp từ **Ngũ Hành gốc của nhân vật** (quy tắc: *Đồng hành* hoặc *Hành nhân vật sinh Hành vũ khí*). Nhờ đó người chơi tự do đổi giữa các loại vũ khí (Kiếm, Đao, Ám Khí...) mà không bao giờ làm đứt dây chuyền kích ẩn 10 món phòng ngự.

---

## Phần 2: Đặc Tả Kỹ Thuật & Hợp Đồng Dữ Liệu — Giai Đoạn 0 (Technical Vertical Slice)

**Mục tiêu kiểm chứng Giai đoạn 0:** Chứng minh 4 năng lực cốt lõi trước khi sản xuất hàng loạt nội dung:
1. Vòng lặp Server Authoritative 20 TPS không nghẽn Garbage Collection (`uWebSockets.js` + SoA `TypedArray`).
2. Giao thức nhị phân chịu tải dưới mạng giả lập **80ms RTT + 1% packet loss**.
3. Cảm giác chiến đấu 2 nhịp của vũ khí **Kiếm** (mốc tốc đánh 20 TPS + Telegraph 500ms + Khinh Công không i-frame).
4. Pipeline đồ họa **2D Isometric Pixel Art + Normal Map** chạy 60 FPS ổn định trên PixiJS v8.

---

### 2.1 Cấu trúc Monorepo (`pnpm workspaces`)

```text
ngu-hanh-ky/
├── packages/
│   ├── shared/                     # 100% Pure TypeScript, zero Node/DOM deps
│   │   ├── src/
│   │   │   ├── constants.ts        # Tick rate, map bounds, 20 TPS breakpoints
│   │   │   ├── math/
│   │   │   │   ├── iso.ts          # World <-> Isometric Screen projection
│   │   │   │   └── geometry.ts     # Circle-Arc, Circle-OBB, Circle-Circle
│   │   │   ├── contracts/
│   │   │   │   ├── asset.schema.ts # manifest.json contract (Pixel Art + Normal)
│   │   │   │   ├── map.schema.ts   # Thanh Khe Tran collision & zone grid
│   │   │   │   └── skill.schema.ts # Deterministic Skill FSM definitions
│   │   │   └── protocol/
│   │   │       ├── opcodes.ts      # C2S / S2C binary opcodes & bitmasks
│   │   │       └── codec.ts        # Zero-alloc DataView encoder/decoder
│   ├── server/                     # Node.js 22 LTS + uWebSockets.js
│   │   ├── src/
│   │   │   ├── world/
│   │   │   │   ├── entityStore.ts  # Fixed-capacity SoA TypedArrays
│   │   │   │   ├── spatialHash.ts  # Int32 linked-list AOI grid
│   │   │   │   └── tickLoop.ts     # Fixed 50ms loop + Input Buffer (3 ticks)
│   │   │   ├── systems/
│   │   │   │   ├── movement.ts     # Grid collision + sliding response
│   │   │   │   ├── combat.ts       # Skill FSM + Hitbox resolution + TGPH
│   │   │   │   └── botHarness.ts   # 20–50 load-testing AI entities
│   │   │   └── net/
│   │   │       ├── gateway.ts      # uWebSockets.js binary transport
│   │   │       └── netem.ts        # Artificial 80ms RTT + 1% loss simulator
│   └── client/                     # Vite + TypeScript + PixiJS v8 (WebGL2)
│       ├── src/
│       │   ├── net/
│       │   │   ├── clientNet.ts    # WebSocket + Ping/Clock sync
│       │   │   ├── predictor.ts    # Client-side Prediction + Reconciliation
│       │   │   └── interpolator.ts # 100ms (2-tick) remote entity buffer
│       │   └── render/
│       │       ├── normalShader.ts # Custom GLSL (OpenGL Y+ + vFlipX)
│       │       ├── paperDoll.ts    # 5-dir sprite + integer pivot locking
│       │       └── telegraph.ts    # Pixel-crisp ground hitbox indicators
```

---

### 2.2 Hệ Quy Chiếu Không Gian (Deterministic World Space)

Server **chỉ tính toán trên mặt phẳng Descartes 2D đẳng hướng (World Space)** có đơn vị **World Unit (WU)** (`1 Tile = 64 WU`). Mọi phép biến đổi Isometric chỉ diễn ra ở tầng hiển thị của Client.

*   **Phép chiếu sang màn hình Isometric 2:1 (`TILE_W = 64 px`, `TILE_H = 32 px`):**
    $$\text{screenX} = \text{round}\left((\text{wx} - \text{wy}) \times 0.5\right)$$
    $$\text{screenY} = \text{round}\left((\text{wx} + \text{wy}) \times 0.25\right)$$
*   **Phép chiếu ngược từ con trỏ chuột (Click-to-Move & Aiming):**
    $$\text{wx} = \text{screenX} + 2 \times \text{screenY}, \qquad \text{wy} = 2 \times \text{screenY} - \text{screenX}$$
*   **Quy tắc khóa nguyên (Pixel Stability):** Tọa độ Camera và vị trí vẽ cuối cùng của mọi Sprite trên Client bắt buộc làm tròn bằng `Math.round()` để loại bỏ hoàn toàn hiện tượng nhòe hoặc rung rìa pixel (*sub-pixel shimmer*).

---

### 2.3 Hợp Đồng Dữ Liệu (`packages/shared`)

#### A. Asset Manifest Contract (`asset.schema.ts`)

Chuẩn hóa tài nguyên 5 hướng (tái sử dụng lật ngang cho 3 hướng Tây) và khóa điểm neo nguyên `(pivotX, pivotY)` cùng cực tính `opengl_y_plus` cho Normal Map.

```ts
export type Direction5 = 'N' | 'NE' | 'E' | 'SE' | 'S';
// 3 hướng Tây ('SW', 'W', 'NW') tái sử dụng ('SE', 'E', 'NE') với flipX = -1.0

export type AnimState =
  | 'idle'
  | 'run'
  | 'attack_basic'
  | 'cast_windup'
  | 'cast_active'
  | 'hitstun'
  | 'dash'
  | 'dead';

export interface SpriteAssetManifest {
  readonly schemaVersion: '1.0.0';
  readonly assetId: string;                 // VD: "char_base_body", "wpn_sword_iron"
  readonly layer: 'back' | 'body' | 'head' | 'weapon' | 'vfx';
  readonly diffuseAtlas: string;            // PNG (sRGB, Nearest, no mipmap)
  readonly normalAtlas: string;             // PNG (Linear, OpenGL Y+ polarity)
  readonly normalPolarity: 'opengl_y_plus'; // X: phải+, Y: lên+, Z: ra ngoài+
  readonly frameWidth: number;              // Số nguyên dương (64 hoặc 96)
  readonly frameHeight: number;
  readonly pivotX: number;                  // Số nguyên tuyệt đối từ góc trên-trái
  readonly pivotY: number;                  // Điểm chạm đất giữa 2 bàn chân
  readonly animations: Record<AnimState, {
    readonly directions: Record<Direction5, {
      readonly frameIndices: readonly number[];
      readonly ticksPerFrame: number;       // Đồng bộ nhịp 20 TPS (50ms/tick)
      readonly loop: boolean;
    }>;
  }>;
}
```

#### B. Map Collision & Zone Grid Contract (`map.schema.ts`)

Bản đồ Giai đoạn 0 (*Thanh Khê Trấn - Ngoại Thành*) có kích thước `64 × 64` ô (`4096 × 4096 WU`).

```ts
export const enum TileFlags {
  NONE      = 0,
  BLOCKED   = 1 << 0, // Vật cản cứng — chặn đi bộ & chặn đường đạn
  SAFE_ZONE = 1 << 1, // Khu an toàn — cấm gây sát thương
  MOB_ZONE  = 1 << 2, // Vùng sinh quái luyện công
  HIGH_OBS  = 1 << 3, // Vật cản thấp — chặn đi bộ, không chặn đạn tầm xa
}

export interface MapDataContract {
  readonly mapId: number;                   // uint16
  readonly name: string;                    // "Thanh Khê Trấn - Ngoại Thành"
  readonly cols: number;                    // 64
  readonly rows: number;                    // 64
  readonly tileSizeWu: number;              // 64
  readonly flagsBase64: string;             // Uint8Array(cols * rows) mã hóa Base64
  readonly playerSpawn: { readonly wx: number; readonly wy: number };
  readonly mobSpawners: readonly {
    readonly spawnerId: number;
    readonly mobTemplateId: number;
    readonly centerX: number;
    readonly centerY: number;
    readonly radiusWu: number;
    readonly maxCount: number;
    readonly respawnTicks: number;          // VD: 100 ticks (5 giây)
  }[];
  readonly staticLights: readonly {         // Nguồn sáng tĩnh cho Normal Map
    readonly wx: number;
    readonly wy: number;
    readonly heightZ: number;
    readonly radiusWu: number;
    readonly colorRgb: readonly [number, number, number];
    readonly intensity: number;
  }[];
}
```

#### C. Deterministic Skill FSM Contract (`skill.schema.ts`)

```ts
export const enum SkillId {
  SWORD_BASIC = 1, // Nhịp 1: Đánh thường theo mốc 20 TPS + gây TGPH
  SWORD_ARC   = 2, // Nhịp 2: Trảm Phong Kiếm (Telegraph 500ms = 10 ticks, hình quạt + Băng Sát)
  KHINH_CONG  = 3, // Khinh Công lướt định vị (0 tick i-frame, khóa khi dính TGPH/Choáng)
}

export type HitboxShape =
  | { readonly kind: 'arc'; readonly radiusWu: number; readonly halfAngleRad: number }
  | { readonly kind: 'obb'; readonly lengthWu: number; readonly widthWu: number }
  | { readonly kind: 'circle'; readonly radiusWu: number; readonly rangeWu: number };

export interface SkillDefinition {
  readonly id: SkillId;
  readonly staminaCost: number;
  readonly manaCost: number;
  readonly cooldownTicks: number;
  readonly usesAtkSpeedBreakpoint: boolean;
  readonly baseTotalTicks: number;
  readonly windupTicks: number;
  readonly activeTicks: number;
  readonly canCancelRecoveryWithDash: boolean;
  readonly telegraphType: 'none' | 'ground_arc' | 'ground_line' | 'ground_circle';
  readonly hitbox: HitboxShape;
  readonly baseDamage: number;
  readonly hitstunTicks: number;
  readonly chillTicks: number;
}

export const PHASE0_SKILLS: Record<SkillId, SkillDefinition> = {
  [SkillId.SWORD_BASIC]: {
    id: SkillId.SWORD_BASIC,
    staminaCost: 0,
    manaCost: 0,
    cooldownTicks: 0,
    usesAtkSpeedBreakpoint: true,
    baseTotalTicks: 20,
    windupTicks: 3,
    activeTicks: 1,
    canCancelRecoveryWithDash: true,
    telegraphType: 'none',
    hitbox: { kind: 'arc', radiusWu: 96, halfAngleRad: Math.PI / 3 },
    baseDamage: 45,
    hitstunTicks: 4,                        // 200ms giật khựng ở 0 điểm TGPH
    chillTicks: 0,
  },
  [SkillId.SWORD_ARC]: {
    id: SkillId.SWORD_ARC,
    staminaCost: 0,
    manaCost: 25,
    cooldownTicks: 80,                      // 4 giây
    usesAtkSpeedBreakpoint: false,
    baseTotalTicks: 16,
    windupTicks: 10,                        // 500ms cảnh báo mặt đất
    activeTicks: 2,
    canCancelRecoveryWithDash: true,
    telegraphType: 'ground_arc',
    hitbox: { kind: 'arc', radiusWu: 180, halfAngleRad: Math.PI / 4 },
    baseDamage: 140,
    hitstunTicks: 6,                        // 300ms khựng nặng
    chillTicks: 60,                         // 3 giây Băng Sát
  },
  [SkillId.KHINH_CONG]: {
    id: SkillId.KHINH_CONG,
    staminaCost: 40,                        // Tốn 40/100 Thể lực
    manaCost: 0,
    cooldownTicks: 30,                      // 1.5 giây
    usesAtkSpeedBreakpoint: false,
    baseTotalTicks: 6,                      // 300ms lướt (240 WU), KHÔNG i-frame
    windupTicks: 0,
    activeTicks: 5,
    canCancelRecoveryWithDash: false,
    telegraphType: 'none',
    hitbox: { kind: 'circle', radiusWu: 0, rangeWu: 240 },
    baseDamage: 0,
    hitstunTicks: 0,
    chillTicks: 0,
  },
};
```

#### D. Zero-Allocation Server SoA Layout (`entityStore.ts`)

Cấp phát một lần duy nhất lúc khởi động Map Worker (`MAX_ENTITIES = 256` ở Phase 0, mở rộng thẳng lên `2048` ở Phase 2) để triệt tiêu V8 Garbage Collection Pause.

```ts
export const MAX_ENTITIES = 256;

export const enum EntityKind { NONE = 0, PLAYER = 1, MOB = 2, LOAD_BOT = 3 }

export const enum StateFlags {
  ALIVE       = 1 << 0,
  MOVING      = 1 << 1,
  WINDUP      = 1 << 2,
  ACTIVE      = 1 << 3,
  RECOVERY    = 1 << 4,
  DASHING     = 1 << 5,
  HITSTUNNED  = 1 << 6, // Đang trong TGPH — KHÓA CỨNG Khinh Công & Cast Skill
  CHILLED     = 1 << 7, // Dính Băng Sát — giảm 35% tốc chạy & 50% hồi Thể lực
}

export class EntityStoreSoA {
  readonly kind           = new Uint8Array(MAX_ENTITIES);
  readonly flags          = new Uint16Array(MAX_ENTITIES);
  readonly posX           = new Float32Array(MAX_ENTITIES);
  readonly posY           = new Float32Array(MAX_ENTITIES);
  readonly targetX        = new Float32Array(MAX_ENTITIES);
  readonly targetY        = new Float32Array(MAX_ENTITIES);
  readonly dirRad         = new Float32Array(MAX_ENTITIES);
  readonly radiusWu       = new Float32Array(MAX_ENTITIES);

  // Chỉ số sinh tồn & chiến đấu
  readonly hp             = new Int32Array(MAX_ENTITIES);
  readonly maxHp          = new Int32Array(MAX_ENTITIES);
  readonly stamina        = new Uint16Array(MAX_ENTITIES);  // Scale x10 (1000 = 100.0)
  readonly moveSpeedWu    = new Float32Array(MAX_ENTITIES); // Mặc định 11 WU/tick (220 WU/s)
  readonly atkSpeedPct    = new Uint16Array(MAX_ENTITIES);
  readonly recoveryRating = new Uint16Array(MAX_ENTITIES);  // Điểm TGPH

  // Bộ đếm FSM (số tick còn lại)
  readonly activeSkillId  = new Uint8Array(MAX_ENTITIES);
  readonly skillDirRad    = new Float32Array(MAX_ENTITIES);
  readonly phaseTicksLeft = new Uint16Array(MAX_ENTITIES);
  readonly totalRecTicks  = new Uint16Array(MAX_ENTITIES);
  readonly hitstunTicks   = new Uint8Array(MAX_ENTITIES);
  readonly chillTicks     = new Uint16Array(MAX_ENTITIES);
  readonly skillCdTick    = new Uint32Array(MAX_ENTITIES * 4);

  // Mạng & Delta Mask
  readonly lastAckSeq     = new Uint32Array(MAX_ENTITIES);
  readonly dirtyMask      = new Uint16Array(MAX_ENTITIES);
}
```

---

### 2.4 Giao Thức Mạng Nhị Phân (Binary Wire Protocol)

Truyền qua `uWebSockets.js` ở dạng `ArrayBuffer` (Little-Endian), tái sử dụng bộ đệm tĩnh `16 KB` mỗi tick.

#### Gói tin Client $\to$ Server (`C2S`)

| Opcode | Tên gói tin | Kích thước | Bố cục Byte |
| :--- | :--- | :--- | :--- |
| `0x01` | `C2S_MOVE_TO` | **11 bytes** | `[u8 opcode][u32 inputSeq][u16 targetX][u16 targetY][u16 clientTick]` |
| `0x02` | `C2S_CAST_SKILL` | **10 bytes** | `[u8 opcode][u32 inputSeq][u8 skillId][i16 aimAngleQ][u16 clientTick]` *(lượng tử hóa `rad * 10000`)* |
| `0x03` | `C2S_DASH` | **9 bytes** | `[u8 opcode][u32 inputSeq][i16 dirAngleQ][u16 clientTick]` |
| `0x04` | `C2S_PING` | **9 bytes** | `[u8 opcode][f64 clientTimeMs]` |

#### Gói tin Server $\to$ Client (`S2C`)

| Opcode | Tên gói tin | Bố cục Byte & Quy tắc nén Delta |
| :--- | :--- | :--- |
| `0x10` | `S2C_WELCOME` | `[u8 0x10][u16 selfEntityId][u32 serverTick][u16 mapId][u16 spawnX][u16 spawnY]` |
| `0x11` | `S2C_SNAPSHOT_DELTA` | Header (11B): `[u8 0x11][u32 serverTick][u32 lastAckInputSeq][u16 entityCount]`<br>Mỗi thực thể trong AOI gồm `[u16 entityId][u16 bitmask]` + chỉ đính kèm trường có bit bật:<br>• `0x0001` **POS:** `[u16 posX][u16 posY]` (4B)<br>• `0x0002` **DIR:** `[i8 dirQ]` (1B — `rad * 40`)<br>• `0x0004` **FLAGS:** `[u16 stateFlags]` (2B)<br>• `0x0008` **HP:** `[u16 hp][u16 maxHp]` (4B)<br>• `0x0010` **STAMINA:** `[u16 stamina]` (2B — chỉ gửi cho chính chủ)<br>• `0x0020` **ACTION:** `[u8 skillId][u8 phaseTicksLeft]` (2B)<br>• `0x0040` **DESPAWN:** không payload (xóa thực thể khỏi AOI) |
| `0x12` | `S2C_TELEGRAPH_SPAWN` | `[u8 0x12][u32 startTick][u16 casterId][u8 skillId][u16 originX][u16 originY][i16 dirAngleQ][u8 windupTicks]` (14B) |
| `0x13` | `S2C_COMBAT_EVENT` | `[u8 0x13][u16 attackerId][u16 targetId][u16 damage][u8 hitstunTicks][u8 chillApplied]` (9B) |
| `0x14` | `S2C_PONG` | `[u8 0x14][f64 clientTimeMs][u32 serverTick]` |

#### Chiến lược xử lý độ trễ (Ping 80ms + 1% Packet Loss)

1.  **Server Input Buffering (3 ticks = 150ms):** Nếu người chơi gửi lệnh `C2S_CAST_SKILL` hoặc `C2S_DASH` khi nhân vật còn 1–3 ticks trong pha `RECOVERY`, Server lưu vào hàng đợi 1 ô (`TTL = 3 ticks`) và tự động thực thi ở tick hợp lệ đầu tiên.
2.  **Client-side Prediction & Reconciliation (Nhân vật chính):** Client dùng chung hàm `stepMovement()` từ `packages/shared` trên vòng đệm 32 input gần nhất. Khi nhận `lastAckInputSeq`, nếu sai số vị trí dưới `2 WU` thì bỏ qua; từ `2–48 WU` thì nội suy mượt trong 100ms; lớn hơn `48 WU` (dính TGPH hoặc kẹt cứng) thì snap tức thì về tọa độ Server.
3.  **Entity Interpolation (Thực thể khác):** Giữ hàng đợi 4 snapshot gần nhất và hiển thị thực thể khác trễ hơn hiện tại **100ms (2 server ticks)** để kéo mượt chuyển động kể cả khi rớt 1 gói tin.

---

### 2.5 Vòng Lặp Server 20 TPS & Công Thức Chiến Đấu

#### 7 Pha thực thi tất định mỗi Tick (Ngân sách 50ms)

1.  **Drain & Validate Inputs:** Xử lý gói tin nhị phân, rate-limit tối đa 25 gói/giây/socket, clamp tọa độ `0..4095`.
2.  **Status Decay & Stamina Regen:** Giảm `hitstunTicks` & `chillTicks`; hồi Thể lực (`+15`/tick = 30 Thể lực/giây; giảm còn `+7`/tick khi bật cờ `CHILLED`).
3.  **Input Buffer & Skill FSM:** Nếu `hitstunTicks > 0` khóa cứng mọi lệnh Cast Skill & Khinh Công. Xử lý chuyển pha `WINDUP -> ACTIVE -> RECOVERY -> IDLE`; cho phép bấm Khinh Công hủy `RECOVERY` nếu đủ `400` Thể lực (`40.0`).
4.  **Movement & Grid Sliding Collision:** Giảm 35% tốc độ khi `CHILLED`; nhân `2.4x` tốc độ khi `DASHING`. Kiểm tra va chạm lưới `TileFlags.BLOCKED` tách rời trục X và trục Y để trượt tường mượt.
5.  **Rebuild Spatial Hash Grid (`cellSize = 256 WU`):** Đặt `head.fill(-1)` và chèn lại thực thể sống vào bảng băm liên kết chỉ số nguyên (`O(N)` zero-allocation).
6.  **Hitbox Resolution:** Quét các ô Spatial Hash giao AABB Hitbox; kiểm tra giao điểm hình học (`Circle vs Arc`), bỏ qua mục tiêu đứng trong `TileFlags.SAFE_ZONE`, áp sát thương + tính `hitstunTicks` theo TGPH + phát `S2C_COMBAT_EVENT`.
7.  **Bot AI & AOI Delta Broadcast:** Cập nhật 20–50 bot kiểm thử tải, lọc AOI bán kính `768 WU` và gửi gói tin Delta nén Bitmask.

#### Công thức Mốc Tốc Độ Đánh 20 TPS & Thời Gian Phục Hồi (TGPH)

$$\text{Chu kỳ xuất chiêu (tick)} = \max\left(7,\ \left\lfloor \frac{20 \times 100}{100 + \text{Tốc độ đánh (\%)}} \right\rfloor\right)$$

14 mốc tốc đánh chuẩn trên Server 20 TPS: **0% (20) – 1% (19) – 6% (18) – 12% (17) – 18% (16) – 26% (15) – 34% (14) – 43% (13) – 54% (12) – 67% (11) – 82% (10) – 101% (9) – 123% (8) – 151% (7)**.

```ts
export const SERVER_TPS = 20;
export const TICK_MS = 50;

export function calcAttackCycleTicks(atkSpeedPct: number): number {
  const clamped = Math.max(0, Math.min(200, atkSpeedPct));
  return Math.max(7, Math.floor((SERVER_TPS * 100) / (100 + clamped)));
}

export function calcEffectiveHitstunTicks(baseHitstun: number, recoveryRating: number): number {
  if (baseHitstun <= 0) return 0;
  const reduction = Math.floor(recoveryRating / 25); // Mốc thực chiến: 25, 50, 75, 100
  return Math.max(1, baseHitstun - reduction);
}
```

---

### 2.6 Đặc Tả Renderer WebGL2 (PixiJS v8 — Pixel Art + Normal Map)

*   **Quy tắc Texture:** `scaleMode: 'nearest'`, `mipmap: false`, `autoGenerateMipmaps: false`. Phóng đại thế giới bằng hệ số nguyên (`2x`).
*   **Y-Sort & Paper-Doll:** Sắp xếp thực thể mỗi frame theo `screenY` của điểm neo chân `pivotY`. Thứ tự lớp cố định: `back -> body -> head -> weapon -> vfx`.
*   **Telegraph (`telegraph.ts`):** Vẽ vùng cảnh báo hình quạt chiếu lên mặt đất Isometric (nằm trên Tilemap, dưới chân nhân vật) với tiến độ điền đầy theo `(currentTick - startTick) / windupTicks`.
*   **Custom Fragment Shader (Chuẩn OpenGL `Y+`, đảo trục X khi lật hướng Tây):**

```glsl
#version 300 es
precision mediump float;

in vec2 vUv;
in vec2 vWorldPos;    // Tọa độ World (wx, wy) từ Vertex Shader
in float vFlipX;      // +1.0 cho 5 hướng gốc (N, NE, E, SE, S); -1.0 cho 3 hướng Tây (SW, W, NW)

uniform sampler2D uDiffuseMap;
uniform sampler2D uNormalMap;
uniform vec3 uAmbientColor;

#define MAX_LIGHTS 8
uniform int uLightCount;
uniform vec3 uLightPos[MAX_LIGHTS];  // (wx, wy, heightZ)
uniform vec3 uLightColor[MAX_LIGHTS];
uniform float uLightRadius[MAX_LIGHTS];

out vec4 fragColor;

void main() {
  vec4 albedo = texture(uDiffuseMap, vUv);
  if (albedo.a < 0.05) discard;

  // Giải mã Normal Map chuẩn OpenGL Y+ (X: phải+, Y: lên+, Z: hướng camera+)
  vec3 normal = texture(uNormalMap, vUv).rgb * 2.0 - 1.0;
  normal.x *= vFlipX; // Đảo dấu kênh Đỏ (X) khi sprite bị lật ngang hướng Tây
  normal = normalize(normal);

  vec3 totalLight = uAmbientColor;

  for (int i = 0; i < MAX_LIGHTS; i++) {
    if (i >= uLightCount) break;
    vec3 lightDir = vec3(uLightPos[i].xy - vWorldPos, uLightPos[i].z);
    float dist = length(lightDir);
    if (dist < uLightRadius[i]) {
      float atten = 1.0 - (dist / uLightRadius[i]);
      atten *= atten;
      float ndotl = max(dot(normal, normalize(lightDir)), 0.0);
      totalLight += uLightColor[i] * ndotl * atten;
    }
  }

  fragColor = vec4(albedo.rgb * totalLight, albedo.a);
}
```

---

## Phần 3: Cổng Kiểm Chứng Chất Lượng Giai Đoạn 0 (Fail-Closed Exit Gates)

Giai đoạn 0 chỉ được phép đóng lại và mở khóa Giai đoạn 1 (MVP) khi vượt qua toàn bộ **6 cổng kiểm chứng tự động** dưới đây:

| Mã cổng | Hạng mục | Kịch bản kiểm chứng | Ngưỡng đạt bắt buộc (Pass Criteria) |
| :--- | :--- | :--- | :--- |
| **G0-PERF-SVR** | Hiệu năng & GC Server | Soak test 30 phút với **50 thực thể hoạt động** (10 client thật + 40 bot giao tranh liên tục). | Thời gian tick **p99 dưới 5.0 ms** (ngân sách 50ms); **0 lần GC pause vượt 5 ms**; bộ nhớ RSS ổn định (biên độ tăng dưới 5%). |
| **G0-PERF-CLI** | Tốc độ khung hình WebGL2 | Chrome/Edge trên laptop văn phòng (GPU tích hợp), 50 thực thể + 8 đèn Normal Map + Telegraph cùng lúc. | Duy trì **60 FPS ổn định** (`1% low` đạt tối thiểu 55 FPS); tổng gói tải ban đầu dưới **4 MB**. |
| **G0-NET-FEEL** | Khả năng chịu độ trễ | Bật `netem.ts` phía Server ở mức **80ms RTT (±15ms jitter) + 1% packet loss**. | Click-to-Move phản hồi tức thì; 0 hiện tượng giật lùi khi di chuyển thường; Input Buffer 3 tick khớp lệnh hủy `Recovery` đạt trên 98%. |
| **G0-COMBAT-DET** | Tính tất định & Luật Combat | Bộ unit test tự động (`Vitest`) chạy trên `packages/shared` & `packages/server`. | 100% pass: 14 mốc tốc đánh 20 TPS; khóa Khinh Công trong `hitstunTicks`; Băng Sát giảm đúng 35% tốc chạy & 50% hồi Thể lực; Khinh Công chịu sát thương nếu chưa thoát khỏi Hitbox. |
| **G0-ART-SHADER** | Normal Map & Pivot | Test cảnh tĩnh 1 đèn điểm hướng Đông, xoay nhân vật đủ 8 hướng (5 gốc + 3 lật ngang). | Mặt hướng về nguồn sáng nhận ánh sáng đúng chiều ở cả 3 hướng Tây (`vFlipX = -1.0`); điểm neo `(pivotX, pivotY)` lệch `0 px` giữa các frame. |
| **G0-SEC-AUTH** | An toàn Server-Authoritative | Fuzzing gửi `C2S_CAST_SKILL` 100 lần/giây, giả mạo tọa độ xuyên tường và gửi `C2S_DASH` khi đang `HITSTUNNED`. | Server từ chối 100% gói vi phạm, không phát sinh sát thương gian lận và tự ngắt kết nối khi vượt ngưỡng spam. |

---

## Phần 4: Lộ Trình Sản Xuất Tổng Thể (v1.1)

1.  **Giai đoạn 0 — Technical Vertical Slice (4–6 tuần):** 1 bản đồ (*Thanh Khê Trấn*), 1 vũ khí (**Kiếm**), 1 loại quái vật, 20–50 bot tải, vượt qua đủ 6 Exit Gates ở Phần 3.
2.  **Giai đoạn 1 — Playable MVP / Closed Alpha (Tháng 2–4):** Mở **3 Vũ khí** (Kiếm, Đao, Ám Khí), **5 Ngũ Hành $\times$ 1 Tâm Pháp chủ đạo**, đủ vòng kích ẩn 10 món + 1 ô Vũ khí Trung Cung, phân giải Đồ Xanh thành Tinh Phách tẩy 1 dòng, 1 Đấu trường **15v15**, 1 Boss Vùng Đỏ. *(Exit Gate: 50–100 người chơi test quay lại liên tục trên 7 ngày, 0 lỗi dupe đồ).*
3.  **Giai đoạn 2 — Economy, Auto & Guild War / Open Beta (Tháng 5–8):** Bổ sung đủ **5 Vũ khí** (+ Thương, Chưởng) và nhánh Tâm Pháp thứ 2; mở **Sàn Đấu Giá hoàn chỉnh** (Order Book + Đấu giá 12h), **Thẻ Hành Hiệp**, **2h Auto tài nguyên khóa**, Bang Hội, Biên Quan Tranh Bá **30v30**, Công Thành **3 phân khu (30v30/trụ)** và Ngoại trang (Thú cưỡi, Hào quang vũ khí, Vệt Khinh Công).