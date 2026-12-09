# ZÔMATE Backend (`backend/`)

NestJS 11 + **Fastify** + **Supabase (PostgreSQL 16 + PostGIS)** + **Redis (GEO / Set / PubSub)** + **BullMQ** + **Socket.io**, triển khai chuẩn theo PRD & BA Specification v1.3.

## Cấu trúc thư mục

```text
backend/
├── docker-compose.yml             # PostgreSQL 16 + PostGIS 3.4 & Redis 7 (nếu chạy local)
├── packages/
│   └── shared/                    # @zomate/shared: Enums, Constants, Error Codes, Zod Schemas, VietQR & Moderation utils
└── apps/
    └── api/                       # @zomate/api: NestJS + Fastify REST API & WebSocket Gateway
```

## Quick Start

```bash
cd backend
cp .env.example .env   # (đã cấu hình sẵn Supabase trong .env local)
pnpm install
pnpm build
pnpm db:migrate
pnpm db:seed
pnpm dev:api
```

- **REST API Base**: `http://localhost:4000/api`
- **Swagger OpenAPI Docs**: `http://localhost:4000/api/docs`
- **Liveness / Readiness Probes**: `http://localhost:4000/health` & `http://localhost:4000/ready`
- **WebSocket Gateway**: `ws://localhost:4000/realtime`

## Cấu hình Môi trường & Production Sync

Sao chép `.env.example` sang `.env` (không commit `.env` lên Git):

| Biến môi trường | Mặc định (Dev) | Ý nghĩa & Lưu ý Production |
| :--- | :--- | :--- |
| `APP_PUBLIC_URL` | `http://localhost:3000` | Base URL của Frontend — dùng để sinh `handoffUrl` (`/kyc/handoff/:token`) và `shareUrl` (`/s/:token`). Staging/Prod đặt thành domain FE (VD: `https://app.zomate.vn`, không có dấu `/` cuối). |
| `CORS_ORIGIN` | `http://localhost:3000` | Danh sách origin FE được phép gọi API + tải ảnh `/uploads/*` (phân cách bằng dấu phẩy). Static `/uploads/*` trả sẵn header `Cross-Origin-Resource-Policy: cross-origin`. |
| `GOOGLE_CLIENT_ID` | *(trống = dev stub)* | **Phải trùng khớp `NEXT_PUBLIC_GOOGLE_CLIENT_ID` bên FE**. Backend gọi `https://oauth2.googleapis.com/tokeninfo` để xác thực chữ ký, `aud`, `email_verified`, `exp`. Trên Google Cloud Console cần khai báo đầy đủ Authorized JavaScript Origins của FE (local + staging/prod). Ở `NODE_ENV=production`, thiếu biến này sẽ trả `503`. |
| `MEDIA_STORAGE_DRIVER` | `auto` | `auto` = ghi `./uploads` ở dev/test và tự chuyển sang **Supabase Storage** khi `NODE_ENV=production` có `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`. Có thể ép cứng `local` hoặc `supabase`. |
| `SUPABASE_STORAGE_BUCKET` | `zomate-media` | Tên bucket public trên Supabase Storage (tự động tạo nếu chưa tồn tại). Có thể cấu hình thêm `S3_PUBLIC_URL` nếu dùng custom CDN domain (`https://...`). |

## Kiểm thử

```bash
cd backend
pnpm build
pnpm typecheck
pnpm test
pnpm --filter @zomate/api exec tsx test/api-e2e.ts
```

