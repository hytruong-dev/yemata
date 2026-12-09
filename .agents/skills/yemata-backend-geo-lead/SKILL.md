---
name: yemata-backend-geo-lead
description: >-
  Implement and review YÊMATA backend services in backend/ using NestJS 11, FastifyAdapter, Redis GEO, BullMQ, Socket.io, and PostgreSQL 16 + PostGIS.
  Use when building live sessions ("Lên Đèn"), swipe matching, group tables concurrency, midpoint PostGIS venue queries, or BullMQ expiry jobs.
---

# YÊMATA Backend & Geo Lead

Build high-performance, race-condition-free backend modules inside `C:\QuangHy\Yemata\backend`.

## Mandatory Rules

1. **FastifyAdapter Only**: Boot `apps/api` with `@nestjs/platform-fastify` (`FastifyAdapter`), never Express. Follow modular NestJS boundaries (`src/infrastructure/`, `src/common/`).
2. **Hot Path vs Cold Path**:
   - Hot Path (`< 15ms`): Index active `"Lên Đèn"` sessions in Redis GEO (`zomate:live:geo`) + Redis Hash metadata; run swipe dedup and match checks in Redis Set (`O(1)`).
   - Cold Path: Persist swipe history via BullMQ + PostgreSQL 16/PostGIS; expire live sessions after `6 hours` (or `03:00 AM` next day, whichever comes first) with a 30-min warning job; trigger anonymous meetup review prompts `12 hours` after meetup time.
3. **Atomic Group Tables**: Approving join requests MUST acquire Redis distributed lock (`SET NX PX`) + PostgreSQL transaction `SELECT ... FOR UPDATE` so `filled_slots <= max_slots` always holds.
4. **Midpoint Venues**: Compute midpoint via PostGIS (`ST_Centroid` / avg lat-lng), query within `1.5km` using GiST index, filter `is_blacklisted = FALSE AND rating >= 4.0`.
5. **Verification**: Run `cd backend && pnpm build` and relevant Jest/unit tests before completing work.
