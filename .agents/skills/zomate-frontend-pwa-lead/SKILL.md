---
name: zomate-frontend-pwa-lead
description: >-
  Build ZôMate Next.js App Router PWA screens in frontend/ using Tailwind CSS, shadcn/ui, and the 11 reference designs in design-ux-ui/.
  Use when implementing UI flows, radar map, swipe deck, group tables, real-time chat, or VietQR bill splitting.
---

# ZôMate Frontend PWA & UI Lead

Implement responsive, accessible PWA views in `C:\QuangHy\ZoMate\frontend` matching `design-ux-ui/`.

## Mandatory Rules

1. **Reuse shadcn/ui First**: Follow `.agents/rules/shadcn-reuse-first.md` and `ui-ux-pro-max`. Inspect existing components in `frontend/src/components/` before creating new primitives.
2. **Match Reference Flows (`design-ux-ui/`)**:
   - Align screens with `01-login-age-gate.png` through `11-post-meetup-review.png` (Age Gate 18+, KYC, `"Lên Đèn"` home, Swipe Deck, Geo Radar, Midpoint Venues, Group Tables, Real-time Chat, VietQR split, Safety Check-in, Post-meetup Review).
3. **VietQR Bill Split**: Render dynamic `img.vietqr.io` QR URLs with amounts rounded up to the nearest `1,000 VND`. Never process or store user funds directly.
4. **Privacy & Legal UI**: Never display exact coordinates of other users (show `0.1 km` steps or `< 0.5 km`); display `"Đã uống rượu, bia — Không lái xe"` on relevant screens.
5. **Verification**: Run `cd frontend && pnpm build` and inspect UI visually before completing.
