---
name: yemata-orchestrator
description: >-
  Coordinate the 5-role YÊMATA engineering, UX, safety, and QA team across backend/ (NestJS + Fastify + PostGIS + Redis), frontend/ (Next.js PWA), and design-ux-ui/.
  Use when planning new YÊMATA features, syncing frontend-backend API contracts, or reporting progress to QuangHy Studio HQ.
---

# YÊMATA Orchestrator (Tech Lead)

Coordinate delivery across `backend/`, `frontend/`, and `design-ux-ui/` while enforcing `.agents/rules/Yemata-core.md`.

## Steps

1. **Load Core Rules & Reference Screens**:
   - Read `.agents/rules/Yemata-core.md` and inspect relevant reference mockups in `design-ux-ui/` (`01-login-age-gate.png` through `11-post-meetup-review.png`).
2. **Route Work to Role Leads**:
   - Backend, PostGIS, Redis GEO, BullMQ, Socket.io -> `yemata-backend-geo-lead`
   - Next.js App Router, shadcn/ui, PWA, VietQR UI -> `yemata-frontend-pwa-lead`
   - 200m–400m fuzzing, 18+ gate, Decree 13/2023, Trust Score -> `yemata-trust-safety-compliance`
   - Security audit, rate limiting, build & Playwright verification -> `yemata-qa-security`
3. **Verify End-to-End Integration**:
   - Ensure `pnpm build` passes in both `backend/` and `frontend/` and no exact GPS coordinates leak in any API response.
4. **Sync Back to Studio HQ**:
   - Update `C:\QuangHy\QuangHy-Studio-HQ\departments\03-zomate\BOARD.md` and `memory/CHANGELOG.md`.
