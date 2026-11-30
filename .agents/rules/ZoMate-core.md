# ZÔMATE — Core Engineering & Domain Rules

These rules are mandatory for every agent and developer working on the **ZÔMATE** codebase (derived from PRD & BA Specification v1.3).

## 1. Backend Architecture (NestJS + Fastify High-Performance Stack)
- **FastifyAdapter Mandatory**: `apps/api` MUST boot with `@nestjs/platform-fastify` (`FastifyAdapter`), never Express.
- **Hot Path / Cold Path Split**:
  - **Hot Path (RAM — `< 15ms`)**: Active `"Lên Đèn"` sessions MUST be indexed in **Redis GEO** (`zomate:live:geo`) + Redis Hash metadata; swipe dedup and cross-match checks run in **Redis Set** (`O(1)`).
  - **Cold Path (Async — BullMQ + PostgreSQL 16 + PostGIS)**: Persist swipe history asynchronously via **BullMQ**, auto-expire live sessions after **6 hours** (or 03:00 AM next day, whichever comes first) with a 30-min pre-expiry notification job, and schedule anonymous review prompts **12 hours** after confirmed meetup time.
- **Atomic Concurrency Control**: Approving a `group_tables` join request MUST use a Redis distributed lock (`SET NX PX`) + PostgreSQL transaction with `SELECT ... FOR UPDATE` so `filled_slots` can NEVER exceed `max_slots`.
- **No Circular Dependencies**: Follow NestJS modular boundaries (as prescribed by `nest-skills`). Shared infrastructure lives in `src/infrastructure/` and `src/common/`.

## 2. Privacy, Geo-Security & Anti-Stalking (NON-NEGOTIABLE)
- **Location Fuzzing (200m–400m)**: Public discovery, radar, and group-table APIs MUST NEVER return `exact_location` (`exact_lat`, `exact_lng`) of another user. Always generate a deterministic session-scoped fuzzed coordinate offset by **200m–400m** (`fuzzed_location`) and round distance to `0.1 km` (displaying `< 0.5 km` when closer than 500m).
- **Explicit 18+ Gate (Vietnam Law 44/2019/QH14)**: Reject any registration or protected API call if user age `< 18`. Never promote binge drinking or forced drinking.
- **Decree 13/2023/ND-CP Compliance**: Require explicit consent for GPS & KYC Selfie, support permanent account & data deletion (`DELETE /api/profile/me`), and auto-purge detailed GPS coordinates 24 hours after live session expiry.

## 3. Trust, Safety & Content Hygiene
- **Content Filter**: Reject `status_quote` (max 140 chars) or notes containing phone numbers, external URLs, or banned solicitation/booking-bar keywords.
- **Midpoint Venues**: Always compute midpoint via PostGIS (`ST_Centroid` / average lat-lng), query within `1.5km` using GiST index, filter `is_blacklisted = FALSE` and `rating >= 4.0`.
- **Trust Score Engine**: Initial score `85/100` (`+15` on KYC → `100`). Good review `+2`, confirmed No-Show `-15`. Score `< 50` → `shadowbanned` for 7 days. `>= 2` independent severe reports (`booking_bar_scam`, `harassment`, `forced_drinking`) → permanent `banned`.
- **VietQR Bill Split**: Generate dynamic `img.vietqr.io` URLs rounded up to nearest 1,000 VND; ZÔMATE never holds user funds.

## 4. DevSecOps & Security Hygiene
- NEVER hardcode API keys, JWT secrets, or DB passwords in source files.
- Validate all incoming payloads with Zod / `class-validator` and parameterize all SQL queries (zero string interpolation in SQL).
- Apply rate limiting per IP & User ID (e.g., max 50 swipes/hour for Free users).

