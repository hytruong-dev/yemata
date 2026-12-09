# YÊMATA — Real-time Location-based Social Drinking & Group Table Platform

Dự án được tổ chức tách biệt thành 2 thư mục độc lập:

```text
Yemata/
├── .agents/                  # Agent Skills & Rules dùng chung toàn dự án
├── backend/                  # NestJS 11 + Fastify + Supabase (PostgreSQL 16 + PostGIS) + Redis + BullMQ + Socket.io
└── frontend/                 # (Sắp triển khai) Next.js App Router + Tailwind + shadcn/ui + PWA
```

> ⚠️ **Tuân thủ Luật Phòng, chống tác hại của rượu, bia (Số 44/2019/QH14):**
> - Người dưới 18 tuổi không được uống rượu, bia.
> - Đã uống rượu, bia — Không lái xe.

## Chạy Backend (`backend/`)

```bash
cd backend
pnpm install
pnpm build
pnpm dev:api
```

Xem chi tiết tại [backend/README.md](backend/README.md).
