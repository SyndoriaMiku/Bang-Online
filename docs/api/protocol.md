# Bang! Online — Backend / Game Protocol (for Frontend Agent)

Backend + core rule engine đã hoàn thành cho bộ Bang! cơ bản (16 nhân vật, 80 lá) với 3 mode: `bang-classic`, `ffa`, `ffa-turbo`. Tất cả type dùng chung nằm trong package `@bang/game`:

```ts
import {
  MODE_CONFIGS,
  CARD_DEFINITIONS,
  BASE_CHARACTERS,
  createBaseDeck,
  type ModeId, ModeConfig,
  type CardInstance, type CharacterDefinition,
  type GameView, type GameAction, type GameUpdatePayload,
  type GameEvent, type PendingState,
  type RoomView, type RoomSummaryView,
} from '@bang/game';
```

Frontend hiện tại (`apps/web`) mới là scaffold; agent làm frontend nên đọc file này và dùng trực tiếp các type trên. Không cần tự parse luật bài — server là authoritative, client chỉ gửi `GameAction` và render `GameView` + chạy animation từ `events`.

## 1. Shared data & rules modes

- `MODE_CONFIGS`:
  - `bang-classic`: label `Bang! gốc`, 4–7 người, `hasRoles: true`, draft 3 chọn 1, HP = HP nhân vật +1 nếu Sheriff.
  - `ffa`: label `FFA`, 2–7 người, `hasRoles: false`, draft 5 chọn 1, HP = HP nhân vật +1.
  - `ffa-turbo`: label `FFA Turbo`, 2–7 người, `hasRoles: false`, draft 5 chọn 2, HP = HP thấp hơn của 2 nhân vật +1, cả 2 năng lực active; xung đột bước rút bài sẽ hỏi `draw_modifier_choice`.
- `CardInstance`: `{ id, key, suit, rank }` (`suit`: `spades|hearts|diamonds|clubs`; `rank`: `2..10|J|Q|K|A`). Tên/màu/weapon range tra trong `CARD_DEFINITIONS[card.key]` (`name`, `color`, `equippable`, `weaponRange`).
- `CharacterDefinition`: `{ id, name, hp }`; danh sách bộ gốc trong `BASE_CHARACTERS` (16 nhân vật).
- **Giới hạn hiện tại**: chưa có dữ liệu expansion (chờ scan). Vì draft cần `players * draftOptions` nhân vật, bộ gốc 16 nhân vật hiện cho phép: `bang-classic` 4–5 người, `ffa`/`ffa-turbo` 2–3 người. Start phòng lớn hơn sẽ trả `INSUFFICIENT_CHARACTERS` cho tới khi bổ sung expansion vào engine. Card/suit data có thể chỉnh trong `createBaseDeck` khi có scan.

## 2. REST API

Session dùng cookie `sid` (httpOnly, SameSite=Lax, Secure ở production, 30 ngày). Mọi request JSON; lỗi trả `{ "error": "CODE" }`.

### Auth

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/api/auth/register` | `{ username, password, inviteCode }` | `201 { user: AuthUser }` + Set-Cookie; lỗi: `INVALID_INPUT`, `INVITE_INVALID`, `INVITE_EXHAUSTED`, `INVITE_EXPIRED` (400), `USERNAME_TAKEN` (409) |
| POST | `/api/auth/login` | `{ username, password }` | `200 { user }` + cookie; `INVALID_CREDENTIALS` (401), `INVALID_INPUT` (400) |
| POST | `/api/auth/logout` | — | `204` |
| GET | `/api/auth/me` | — | `200 { user }` hoặc `401 UNAUTHORIZED` |

`AuthUser = { id, username, role: 'admin' | 'player' }`. Username: 3–24 ký tự `[a-zA-Z0-9_]`; password ≥ 8 ký tự.

### Admin (cần role `admin`; thiếu session → `401 UNAUTHORIZED`, không phải admin → `403 FORBIDDEN`)

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/admin/invites` | — | `{ invites: InviteCode[] }` |
| POST | `/api/admin/invites` | `{ maxUses?: 1..100, expiresInDays?: number|null, note?: string }` (default maxUses 1, expires 7 ngày; `null` = không hết hạn) | `201 { invite }` |
| PATCH | `/api/admin/invites/:id` | `{ maxUses?, expiresAt? (ISO|null), disabled?, note? }` | `{ invite }`; `404 NOT_FOUND`, `400 INVALID_INPUT` |
| GET | `/api/admin/users` | — | `{ users: AuthUser[] }` |

`InviteCode = { id, code, maxUses, usedCount, expiresAt: string|null, disabled, note, createdBy, createdAt }`.

## 3. Socket.IO

Connect same-origin với cookie `sid` (httpOnly nên `io({ withCredentials: true })` + cùng origin/proxy). Thiếu/hết session → `connect_error` message `UNAUTHORIZED`.

Mọi event client→server đều dùng callback ack dạng `Ack<T> = ({ ok: true } & T) | { ok: false; error: string }`. Tất cả event server→client:

- `lobby:update` `{ rooms: RoomSummaryView[] }` — broadcast mọi socket khi lobby thay đổi.
- `room:update` `{ room: RoomView | null }` — gửi cho các thành viên bị ảnh hưởng khi phòng đổi trạng thái; người bị kick/rời phòng nhận `{ room: null }`. Khi reconnect, server luôn gửi `room:update` (kể cả `{ room: null }`).
- `game:update` `{ view: GameView, events: GameEvent[] }` — gửi riêng cho từng người chơi (đã lọc bí mật). `events` là các event phát sinh từ hành động vừa xong (hoặc `[]` khi sync lúc connect/rematch).

### Room events (client → server)

| Event | Payload | Ack | Ghi chú |
|---|---|---|---|
| `room:create` | `{ mode: ModeId }` | `Ack<{ room: RoomView }>` | Tạo phòng, người tạo là host, auto ready |
| `room:join` | `{ code: string }` | `Ack<{ room: RoomView }>` | Join phòng waiting |
| `room:leave` | `{}` | `Ack<{}>` | Rời phòng waiting; hoặc rời sau khi trận kết thúc (room reset về waiting cho người còn lại). Đang chơi giữa trận → `ROOM_PLAYING` |
| `room:ready` | `{ ready: boolean }` | `Ack<{ room: RoomView }>` | Chỉ khi waiting |
| `room:kick` | `{ userId: string }` | `Ack<{ room: RoomView }>` | Host kick người khác khi waiting |
| `room:start` | `{}` | `Ack<{ room: RoomView }>` | Host bắt đầu; cần tất cả ready + đủ người; game vào phase `draft`, server gửi `game:update` cho từng người |
| `room:rematch` | `{}` | `Ack<{ room: RoomView }>` | Host, chỉ khi game `phase === 'finished'`; tạo game mới cùng danh sách người trong phòng, gửi `game:update` draft mới |

Lỗi room: `ALREADY_IN_ROOM`, `ROOM_NOT_FOUND`, `ROOM_FULL`, `ROOM_STARTED`, `ROOM_PLAYING`, `NOT_HOST`, `NOT_READY`, `INVALID_PLAYER_COUNT`, `PLAYER_NOT_FOUND`, `CANNOT_KICK_SELF`, `INVALID_MODE`, `GAME_NOT_ACTIVE`, `ROOM_NOT_FINISHED`.

### Game event (client → server)

`game:action` payload là một `GameAction`; ack `Ack<{}>`. Server validate bằng rule engine; nếu hợp lệ sẽ cập nhật state và gửi `game:update` cho từng người chơi trong phòng (kèm events đã lọc theo visibility), nếu không ack `{ ok: false, error: 'GAME_ERROR_CODE' }`.

`GameAction`:

```ts
// Draft (khi view.phase === 'draft' và view.you.draftChosen === null)
{ type: 'draft_choose', characterIds: string[] } // length = MODE_CONFIGS[mode].draftPick (1 hoặc 2), phải nằm trong view.you.draftOptions

// Lượt chơi (khi view.pending === null && view.turnStep === 'play' && player là người đang đi)
{ type: 'play_card', cardId: string, targetId?: string, targetCardId?: string, targetMode?: 'hand' | 'inPlay' }
{ type: 'end_turn' }
{ type: 'sid_heal', cardIds: [string, string] } // chỉ khi có nhân vật sid-ketchum, hp < maxHp

// Khi view.pending.kind tương ứng (xem bảng dưới)
```

`play_card` theo loại bài:
- Blue equip (Barrel, Scope, Mustang, Dynamite, weapons): không cần target (Dynamite luôn self); weapon mới thay weapon cũ.
- Jail: cần `targetId` (không được là Sheriff ở classic; không duplicate Jail trên cùng target).
- Bang! / Calamity dùng Missed làm Bang: cần `targetId` (trong tầm vũ khí; giới hạn 1 Bang!/lượt trừ Volcanic/Willy/Calamity+Volcanic).
- Beer/Saloon/Stagecoach/Wells Fargo/General Store/Gatling/Indians!: không target.
- Duel: `targetId`.
- Panic!: `targetId`, `targetMode: 'hand' | 'inPlay'`; nếu `'inPlay'` cần `targetCardId`. Tầm = 1 (tính Mustang/Scope, không tính weapon).
- Cat Balou: `targetId`, `targetMode: 'hand' | 'inPlay'`; `'inPlay'` cần `targetCardId` (có thể target chính mình).

### Pending → action cần gửi

`view.pending` chỉ hiện đầy đủ chi tiết cho đúng người cần phản hồi; người khác chỉ thấy `{ kind, playerId }` (redacted). Khi `pending` thuộc về mình, chỉ người đó được gửi action (khác → `NOT_YOUR_PENDING`).

| `pending.kind` | Action gửi lên |
|---|---|
| `bang_respond` | Nếu có field `lucky` (`{ cards, outcomes }`): gửi `{ type: 'lucky_duke_choice', cardId }`. Ngược lại: `{ type: 'bang_respond', choice: 'play_missed' | 'use_barrel' | 'pass', cardId? }`. `use_barrel` cần `cardId` nếu nhiều Barrel khả dụng: `'innate'` (Jourdonnais) hoặc id lá Barrel inPlay; có thể gọi nhiều lần đến khi đủ Missed hoặc chọn `pass` để trúng đạn. |
| `duel` | `{ type: 'duel_choice', choice: 'discard_bang' | 'take_damage', cardId? }` |
| `indians_response` | `{ type: 'indians_choice', choice: 'discard_bang' | 'take_damage', cardId? }` |
| `lethal_save` | `{ type: 'lethal_respond', choice: 'play_beer' | 'sid_heal' | 'pass', cardId?: string, cardIds?: [string, string] }` (Beer cứu được nhiều lần nếu HP vẫn ≤ 0) |
| `discard_excess` | `{ type: 'discard_cards', cardIds: string[] }` đúng `pending.count` lá trên tay |
| `draw_modifier_choice` | `{ type: 'choose_draw_modifier', modifier: 'black-jack' | 'jesse-jones' | 'kit-carlson' | 'pedro-ramirez' }` |
| `kit_choose` | `{ type: 'kit_choose', cardIds: string[] }` đúng `pending.chooseCount` lá trong `pending.cards` |
| `jesse_source` | `{ type: 'jesse_source', source: 'deck' | <playerId> }` (playerId phải trong `pending.targets`) |
| `pedro_source` | `{ type: 'pedro_source', source: 'deck' | 'discard' }` |
| `general_store_pick` | `{ type: 'general_store_pick', cardId: string }` trong `pending.cards` |
| `draw_check_choice` | `{ type: 'lucky_duke_choice', cardId: string }` trong `pending.cards` (chọn 1 trong 2 lá draw! của Lucky Duke) |

Lỗi game: `INVALID_ACTION`, `NOT_YOUR_TURN`, `NOT_YOUR_PENDING`, `INVALID_TARGET`, `OUT_OF_RANGE`, `CARD_NOT_IN_HAND`, `INVALID_DRAFT_PICK`, `DRAFT_ALREADY_CHOSEN`, `GAME_NOT_IN_DRAFT`, `INSUFFICIENT_CHARACTERS`, `INVALID_MODE`, `INVALID_PLAYER_COUNT`, `DUPLICATE_CARD_IN_PLAY`, `BANG_LIMIT`, `CARD_UNPLAYABLE`, `GAME_OVER`, `INVALID_CARD_ID`, `NO_BARREL`, `ALREADY_USED_BARREL`, `CANNOT_SID_HEAL`, `INVALID_CARDS`.

## 4. `GameView` / types

```ts
interface GameView {
  mode: ModeId;
  phase: 'draft' | 'playing' | 'finished';
  version: number;
  you: SelfPlayerView;        // có hand, draftOptions, draftChosen, role thật của mình
  players: PublicPlayerView[]; // seat, username, alive, hp, maxHp, characterIds, role (chỉ Sheriff khi classic; công bố hết khi finished), handCount, inPlay, bangUsedThisTurn, hasDrafted
  deckCount: number;
  discard: CardInstance[];
  currentSeat: number;
  turnStep: 'start' | 'draw' | 'play' | 'discard' | 'finished';
  pending: PendingView | null;
  winner: { winnerUserIds: string[]; winningSide: 'sheriff' | 'outlaws' | 'renegade' | 'ffa' | null } | null;
}
```

- Draft: mỗi người chỉ thấy `you.draftOptions` của mình; người khác chỉ thấy `hasDrafted`; khi tất cả chọn xong server chuyển `phase='playing'`, công bố `characterIds`, chia bài khởi đầu = HP hiện tại, rồi tự chạy bước bắt đầu lượt (Dynamite/Jail/draw phase). Draft đồng thời, không timer, rớt mạng giữ nguyên.
- Trong trận: hand/deck order/Kit Carlson top cards bị ẩn khỏi view người khác; pending của người khác bị redact.
- Kết thúc: `phase='finished'`, `winner` có dữ liệu, toàn bộ role được công bố trong `players`; host có thể gửi `room:rematch`, người chơi có thể `room:leave` (room trở lại waiting cho người ở lại).
- Reconnect: server gửi lại `room:update` + `game:update` với `events: []` và view hiện tại (kể cả pending đang chờ).
- `GameEvent` server đã lọc visibility theo từng người (`visibility: 'public' | { to: userId }`; client nhận event đã lọc). Các loại chính: `draft_chosen`, `characters_chosen`, `sheriff_revealed`, `turn_started`, `card_played`, `card_discarded`, `card_drawn` (private), `cards_drawn`, `card_revealed`, `card_stolen`, `card_gained`, `cards_revealed`, `card_taken_from_discard`, `damage`, `heal`, `draw_check`, `card_taken_from_discard`, `barrel_used`, `barrel_used_chosen`, `bang_canceled`, `dynamite_exploded`, `dynamite_passed`, `jail_escape`, `jail_skip`, `draw_check`, `player_eliminated`, `role_revealed`, `vulture_sam`, `lucky_duke_choice`, `deck_reshuffled`, `game_finished`.
- **Animation**: state trong `GameView` là chuẩn cuối cùng; `events` dùng để phát animation theo thứ tự (đặt bài, lật draw!, damage, heal, hiệu ứng nhân vật...). Có thể dùng `card_played`, `damage`, `player_eliminated`, `game_finished` làm trigger chính.
- **Draft flow ngắn**: `room:start` → nhận `game:update` phase draft → `game:action draft_choose` → khi tất cả chọn xong nhận `game:update` phase playing kèm `turn_started`/`cards_drawn`/có thể `pending` ngay (ví dụ draw modifier của Black Jack/Kit/Jesse/Pedro hoặc chọn modifier Turbo).
- **Err handling**: ack `{ ok: false, error }`; hiển thị thông báo tiếng Việt tương ứng; không tự sửa state local khi ack lỗi.
