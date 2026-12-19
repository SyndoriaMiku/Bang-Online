# Bang! Online — Thiết kế đã chốt

Ngày chốt: 2026-12-19

## 1. Sản phẩm

- Web desktop-only (tối thiểu 1280×720), phục vụ nhóm bạn riêng.
- UI tiếng Việt; bộ bài scan tiếng Việt.
- Hai mode dùng chung rule engine:
  - **Bang! gốc** (`bang-classic`): 4–7 người, luật official, không house rule, danh sách lá/nhân vật lấy theo bộ scan thực tế.
  - **FFA** (`ffa`): 2–7 người, **không có vai trò**; các luật sửa đổi khác sẽ được grill riêng sau.
- Thứ tự làm: khung ứng dụng → Bang! gốc → UI/animation bàn chơi → FFA.

## 2. Tài khoản & invite

- Username + mật khẩu (argon2id, tối thiểu 8 ký tự); session cookie httpOnly, SameSite=Lax, 30 ngày; không dùng email.
- Đăng ký bắt buộc invite code. Invite code: mã random, giới hạn lượt dùng (mặc định 1), hạn dùng (mặc định 7 ngày, có thể bỏ hạn), bật/tắt, ghi chú, thu hồi được.
- Admin đầu tiên khởi tạo từ biến môi trường `ADMIN_USERNAME` / `ADMIN_PASSWORD` nếu chưa có admin nào.
- Trang `/admin` (chỉ admin): tạo/sửa/thu hồi invite code, xem danh sách user.
- Lưu trữ: Neon Postgres, project mới. Bảng: `users`, `sessions`, `invite_codes`, `invite_redemptions`.

## 3. Phòng & trận

- Lobby: danh sách phòng đang mở, tạo phòng (host chọn mode), join bằng danh sách hoặc mã phòng.
- Host có thể kick người chơi trước khi bắt đầu; game bắt đầu khi đủ min/max người và tất cả ready.
- Không spectator, không turn timer.
- Rớt mạng đăng nhập lại vào đúng trận đang chơi; state trận giữ trên server (RAM).
- Kết trận: lộ vai trò + người thắng; host có "Chơi lại" hoặc "Về lobby".
- Event log giữ trong RAM để debug; không lưu lịch sử trận vào DB.

## 4. Công nghệ & kiến trúc

- TypeScript monorepo dùng pnpm:
  - `apps/web`: React + Vite + Framer Motion.
  - `apps/server`: Node + Fastify + Socket.IO + `pg`.
  - `packages/game`: rule engine thuần TypeScript, card/character data-driven, RNG có seed ở server, unit test Vitest.
- Animation: DOM + CSS 3D + Framer Motion; chỉ cho thao tác đặt bài xuống bàn (bay/lật/nâng/glow/cut-in/rung nhẹ); chưa dùng WebGL/Pixi. Tương tác click-based, không kéo-thả.
- Bố cục bàn: nhân vật + máu + trang bị + bài trên tay của mình ở dưới; đối thủ quanh bàn; deck/discard giữa bàn; log hành động bên cạnh; nền bàn vẽ bằng CSS.
- Server authoritative: client gửi intent → server validate bằng rule engine → gửi state đã lọc thông tin bí mật cho từng người + event ngữ nghĩa (`card_played`, `damage`, `draw`…). Client cập nhật state ngay; animation chạy tuần tự, không chặn logic.
- Một Render web service free phục vụ SPA build + API + Socket.IO cùng origin. Backend ngủ sau 15 phút không có HTTP/WebSocket traffic, tỉnh lại ~1 phút.

## 5. Hosting & chi phí

- Render free web service (750 giờ/tháng) + Neon free (1 GB storage/project, 100 CU-hours/tháng, 5 GB egress, tự ngủ sau ~5 phút).
- Secrets đặt trong biến môi trường trên Render, không gửi vào chat.

## 6. Asset

- Scan gồm: thẻ chơi, thẻ nhân vật, thẻ vai trò, mặt sau thẻ; ảnh chụp điện thoại.
- Một AI Agent khác sẽ crop/tách ảnh. Spec sẽ chốt sau khi xem ảnh mẫu: 1 file/lá, crop sát viền, giữ thẳng góc, tỉ lệ 63:88, WebP cạnh dài ≥ 838px, tên file theo card ID + manifest JSON, không cần xoá nền.
- Dùng placeholder trước; asset tách khỏi logic.

## 7. Mặc định đã chấp nhận

- Bản khung chưa có âm thanh/SFX, chat trong game, avatar/hồ sơ, quên/đổi mật khẩu.
- Không custom domain; dùng URL `onrender.com` (HTTPS sẵn).

## 8. Core game — luật đã chốt (2026-12-19)

- **3 mode**: `bang-classic`, `ffa`, `ffa-turbo`.
- **Bộ nhân vật**: dùng cả bộ mở rộng (chờ scan để biết chính xác expansion/thẻ); engine data-driven.
- **Draft nhân vật đồng thời**:
  - Bang! gốc: mỗi người nhận 3 lựa chọn, chọn 1; vai trò chia trước (Sheriff lật công khai).
  - FFA: mỗi người nhận 5 lựa chọn, chọn 1.
  - FFA Turbo: mỗi người nhận 5 lựa chọn, chọn 2; dùng đồng thời năng lực cả 2 nhân vật.
  - Mỗi người chỉ thấy lựa chọn riêng đến khi tất cả chốt; lá không chọn bị bỏ; không timer/auto-pick; rớt mạng giữ chỗ chờ.
  - Nếu pool không đủ `players * draftOptions` → từ chối bắt đầu (`INSUFFICIENT_CHARACTERS`).
- **Máu**:
  - Bang! gốc: theo luật official (máu nhân vật +1 nếu là Sheriff).
  - FFA (1 nhân vật): máu nhân vật +1.
  - FFA Turbo (2 nhân vật): máu của nhân vật thấp hơn +1.
- **Thứ tự chơi**: xáo lại thứ tự player khi bắt đầu; Bang! gốc Sheriff đi trước; FFA/FFA Turbo random (ghế 0 sau khi xáo) đi trước.
- **Hạ người**:
  - FFA/FFA Turbo: người gây sát thương cuối cùng hạ đối thủ được rút 3 lá cho mỗi người bị hạ; nếu ván kết thúc ngay thì dừng luôn không rút. Dynamite/tự gây damage không có người hạ → không ai rút.
  - Bang! gốc: luật official (hạ Outlaw rút 3; Sheriff hạ Deputy mất hết bài trên tay + trên bàn; hết trận khi Sheriff chết hoặc hết Outlaw + Renegade).
- **Turbo xung đột năng lực**: cả 2 năng lực active; nếu cùng một bước chỉ áp dụng được 1 hiệu ứng thay thế thì người chơi chọn 1 trong 2; năng lực không xung đột áp dụng cả hai.
- **Draft/phase**: draft trước, sau đó phát bài khởi đầu = máu hiện tại; lượt có 3 phase official (rút 2, chơi bài, bỏ bài quá giới hạn = máu hiện tại).
- **Bang! gốc**: theo official Fourth Edition rulebook (roles, reward/penalty, Beer cứu mạng chỉ khi vừa nhận damage chí mạng, Beer vô hiệu khi chỉ còn 2 người, draw! checks, character abilities).
- **Backend ưu tiên**: core engine + server gameplay/protocol trước; frontend để AI Agent khác làm, dùng shared types/protocol docs trong `packages/game`.

## 9. Mở (làm ở kế hoạch sau)

- Danh sách expansion/card/character tiếng Việt chính xác sau khi có scan.
- Spec crop asset sau khi có ảnh mẫu.
- UI bàn chơi/animation (AI Agent khác).
