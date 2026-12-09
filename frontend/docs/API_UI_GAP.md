# Gap inventory: UI ↔ API (YÊMATA)

Cập nhật sau backlog FE wire theo BE 2026-12-07 (Section E Done). Mục tiêu: backlog rõ ràng, không redesign trong PR gắn API.

## A. Đã gắn (UI có + API có)

| Màn / flow | API / WS |
|------------|----------|
| `/login` OTP | `POST /auth/otp/request`, `POST /auth/otp/verify`, refresh/logout |
| `/login` Google | GIS khi có `NEXT_PUBLIC_GOOGLE_CLIENT_ID`; stub `idToken` khi trống (khớp BE fallback) |
| `/kyc` | `GET /auth/kyc-challenge`, `POST /media/upload?purpose=kyc`, `POST /auth/verify-age-kyc`, `PATCH /profile/me` |
| KYC QR handoff | Desktop: `POST/GET /auth/kyc-handoff` + socket `kyc:handoff_completed`. Mobile `/kyc/handoff/[token]`: **public** `GET .../public` + `POST /media/kyc-handoff/:token/upload` + `POST .../complete` (không cần JWT) |
| `/lenden` + shell toggle | `GET/POST/DELETE /sessions/live`, `POST /sessions/live/extend`, `GET /swipes/incoming` |
| `/discover` + rewind | `GET /discovery/feed`, `POST /swipes`, `POST /swipes/rewind` (disable khi pending / chưa pass) |
| `/radar` filters | cùng feed + query `radius` / vibe / timeSlot / gender |
| `/match` | venues từ swipe + fallback `GET /venues/nearby` + `PATCH /matches/:id/confirm-venue` |
| `/chat` | `GET /matches` (`unreadCount`/`lastMessage`), mark-read, unread-summary badge shell, messages REST + Socket, bill-split |
| `/tables` | list/create/join + host requests desktop + mobile `Sheet`; gợi ý venue nearby khi tạo bàn |
| `/safety` | share-link, ride-links, match review, reports (details + block checkbox) |
| `/s/[token]` | `GET /safety/share-link/:token` — hiển thị `ownerName`, companion (+ KYC/Trust), venue, check-in/`checkInAt`, `status`, `expiresAt`, `legalWarning` |
| `/settings` | `DELETE /profile/me` + confirm dialog |
| Shell logout | `POST /auth/logout` |

## B. API có — UI còn thiếu / mỏng (sau wire 07/12)

| API / hạ tầng | Gap còn lại |
|---------------|-------------|
| Google OAuth production | BE & local `.env.local` đã đồng bộ Client ID, **nhưng FE đang có bug đọc `process.env[name]` động trong `src/lib/env.ts` + dùng `prompt()` One Tap** → xem chi tiết yêu cầu fix tại [FE_FIX_REQUESTS.md](./FE_FIX_REQUESTS.md) |
| Media storage production | BE đã adapter Supabase; FE chỉ hiển thị `url` (+ optional `storageProvider`) |
| PWA / native push | Ngoài phạm vi sprint FE này |

## C. Đã gắn từ backlog BE (04/12 → 07/12)

| Ý tưởng | Trạng thái FE |
|---------|---------------|
| `KycQrHandoffCard` + `/kyc/handoff/[token]` | **Đã gắn** — cold-start mobile dùng public upload/public info (BE-1 Option b) |
| Upload selfie KYC (JWT) | **Đã gắn** trên `/kyc` qua `mediaApi.upload` |
| Unread badge + mark read | **Đã gắn** AppShell + chat open |
| Lời mời đang chờ (`/lenden`) | **Đã gắn** `swipesApi.incoming()` |
| Public share `/s/[token]` | **Đã gắn** đủ field BE-6 |
| Settings xóa tài khoản | **Đã gắn** |
| Soft KYC “100%” marketing | **Đúng thiết kế BE** — không đổi |

## D. Ngoài phạm vi (FE)

- Redesign UX, PWA, native push
- Proxy ảnh qua Next.js (BE-5 đã CORP `cross-origin` — load trực tiếp `:4000/uploads`)
- Đổi gate 18+ / soft KYC marketing

---

## E. Task Backend (2026-12-07 — **Done**)

> BE đã hoàn thành BE-1 → BE-6. Chi tiết: [BE_UPDATES_FOR_FE.md](./BE_UPDATES_FOR_FE.md) §5, Swagger `http://localhost:4000/api/docs` (**38 paths**).

| Mã | Trạng thái BE | Hành động FE |
|----|---------------|--------------|
| **BE-1** | Done (Option b) — `GET /auth/kyc-handoff/:token/public`, `POST /media/kyc-handoff/:token/upload` | **Đã gắn** trên `/kyc/handoff/[token]` |
| **BE-2** | Done — `shareUrl` = `${APP_PUBLIC_URL}/s/...` | Không cần đổi FE |
| **BE-3** | Done — Google `tokeninfo` + doc sync Client ID | Chỉ set env staging/prod |
| **BE-4** | Done — Supabase Storage adapter | Không cần đổi FE (`url`) |
| **BE-5** | Done — CORP/CORS static `/uploads` | Không cần proxy |
| **BE-6** | Done — `PublicSafetyShareResponseDto` đủ companion/check-in | **Đã gắn** trên `/s/[token]` |
