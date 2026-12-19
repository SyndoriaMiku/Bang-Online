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

## 8. Mở (làm ở kế hoạch sau)

- Luật sửa đổi cụ thể của mode FFA.
- Spec crop asset sau khi có ảnh mẫu.
- Rule engine Bang! gốc đầy đủ + UI bàn chơi/animation + FFA.
