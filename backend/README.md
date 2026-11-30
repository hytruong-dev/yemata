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

## Kiểm thử

```bash
cd backend
pnpm build
pnpm typecheck
pnpm test
pnpm --filter @zomate/api exec tsx test/api-e2e.ts
```

