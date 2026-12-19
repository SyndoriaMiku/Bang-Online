# Bang! Online

Board game Bang! chơi online cho nhóm bạn, desktop web, UI tiếng Việt. Thiết kế đã chốt: [`docs/design/bang-online-design.md`](docs/design/bang-online-design.md).

## Cấu trúc

- `apps/web` — React + Vite + Framer Motion (scaffold UI; frontend do AI Agent khác phụ trách)
- `apps/server` — Node + Fastify + Socket.IO + Neon Postgres (auth, admin, phòng, realtime gameplay)
- `packages/game` — core rule engine Bang! (classic, FFA, FFA Turbo) + shared types/protocol

Tài liệu protocol backend/game cho frontend: [`docs/api/protocol.md`](docs/api/protocol.md).

## Chạy local

Yêu cầu Node >= 22 (có corepack).

```powershell
corepack pnpm install
Copy-Item .env.example .env
# Sửa .env: điền DATABASE_URL (Neon), ADMIN_USERNAME, ADMIN_PASSWORD (mật khẩu >= 8 ký tự)
corepack pnpm dev
```

- Web dev: http://localhost:5173 (proxy `/api` + `/socket.io` sang server)
- Server: http://localhost:3000
- Server tự chạy migration khi khởi động và tự tạo admin đầu tiên từ `ADMIN_USERNAME`/`ADMIN_PASSWORD` nếu chưa có admin.

## Kiểm tra

```powershell
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
```

Test server dùng `MemoryStore`, không cần kết nối Neon.

## Deploy (Render + Neon, free)

1. **Neon**: tạo project mới, tạo database, copy connection string (`?sslmode=require`).
2. **Render**: New → Web Service → kết nối repo GitHub này.
   - Build command: `corepack enable && pnpm install --frozen-lockfile && pnpm build`
   - Start command: `node apps/server/dist/index.js`
   - Health check path: `/api/health`
   - Environment variables:
     - `DATABASE_URL`: connection string Neon
     - `ADMIN_USERNAME`: tên admin đầu tiên
     - `ADMIN_PASSWORD`: mật khẩu admin (>= 8 ký tự)
     - `NODE_ENV`: `production`
3. Deploy xong, mở URL `onrender.com` (HTTPS sẵn), đăng nhập admin, vào `/admin` tạo mã mời cho bạn bè.

Lưu ý gói free Render: service ngủ sau 15 phút không có HTTP/WebSocket traffic, tỉnh lại mất ~1 phút; đang chơi thì WebSocket giữ service thức.
