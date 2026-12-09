# Gap inventory: UI ↔ API (ZÔMATE)

Cập nhật sau backlog FE wire (2026-12-04 BE → FE gắn đủ client/route). Mục tiêu: backlog rõ ràng, không redesign trong PR gắn API.

## A. Đã gắn (UI có + API có)

| Màn / flow | API / WS |
|------------|----------|
| `/login` OTP | `POST /auth/otp/request`, `POST /auth/otp/verify`, refresh/logout |
| `/login` Google | GIS khi có `NEXT_PUBLIC_GOOGLE_CLIENT_ID`; stub `idToken` khi trống (khớp BE fallback) |
| `/kyc` | `GET /auth/kyc-challenge`, `POST /media/upload?purpose=kyc`, `POST /auth/verify-age-kyc`, `PATCH /profile/me` |
| KYC QR handoff | `POST/GET /auth/kyc-handoff`, `POST .../complete`, route `/kyc/handoff/[token]`, socket `kyc:handoff_completed` |
| `/lenden` + shell toggle | `GET/POST/DELETE /sessions/live`, `POST /sessions/live/extend`, `GET /swipes/incoming` |
| `/discover` + rewind | `GET /discovery/feed`, `POST /swipes`, `POST /swipes/rewind` (disable khi pending / chưa pass) |
| `/radar` filters | cùng feed + query `radius` / vibe / timeSlot / gender |
| `/match` | venues từ swipe + fallback `GET /venues/nearby` + `PATCH /matches/:id/confirm-venue` |
| `/chat` | `GET /matches` (`unreadCount`/`lastMessage`), mark-read, unread-summary badge shell, messages REST + Socket, bill-split |
| `/tables` | list/create/join + host requests desktop + mobile `Sheet`; gợi ý venue nearby khi tạo bàn |
| `/safety` | share-link, ride-links, match review, reports (details + block checkbox) |
| `/s/[token]` | `GET /safety/share-link/:token` (public, không AppShell) |
| `/settings` | `DELETE /profile/me` + confirm dialog |
| Shell logout | `POST /auth/logout` |

## B. API có — UI còn thiếu / mỏng (sau wire)

| API / hạ tầng | Gap còn lại | Task BE |
|---------------|-------------|---------|
| Google OAuth production | BE đã xong & ghi doc; cần điền cùng Client ID vào env staging/prod khi deploy | [BE-3](#be-3--google-oauth-production-sync-p1) *(Done)* |
| Media storage production | BE đã có Supabase Storage adapter (`MEDIA_STORAGE_DRIVER=auto\|supabase`); tự bật ở prod | [BE-4](#be-4--media-storage-production-s3r2-p1) *(Done)* |
| KYC handoff mobile cold-start | BE đã mở `POST /api/media/kyc-handoff/:token/upload` + `GET /api/auth/kyc-handoff/:token/public` (Public, gắn token pending). FE chỉ cần đổi 1 call upload ở `/kyc/handoff/[token]` | [BE-1](#be-1--kyc-handoff--media-upload-auth-p0) *(Done — Option b)* |
| PWA / native push | Ngoài phạm vi sprint FE này | — |

## C. Đã gắn từ backlog BE 2026-12-04

| Ý tưởng | Trạng thái FE |
|---------|---------------|
| `KycQrHandoffCard` + `/kyc/handoff/[token]` | **Đã gắn** |
| Upload selfie KYC | **Đã gắn** qua `mediaApi.upload` |
| Unread badge + mark read | **Đã gắn** AppShell + chat open |
| Lời mời đang chờ (`/lenden`) | **Đã gắn** `swipesApi.incoming()` |
| Public share `/s/[token]` | **Đã gắn** |
| Settings xóa tài khoản | **Đã gắn** |
| Soft KYC “100%” marketing | **Đúng thiết kế BE** — không đổi |

## D. Ngoài phạm vi (FE)

- Redesign UX, PWA, native push
- Sửa Nest/static CORS/S3 từ phía FE (nhờ BE nếu ảnh bị chặn CORP — xem [BE-5](#be-5--cors--corp-static-ảnh-uploads-p1))
- Đổi gate 18+ / soft KYC marketing

---

## E. Task gửi Backend

> FE **không** sửa code BE trong PR wire. Copy mục này cho đội BE. Chi tiết contract hiện tại: [BE_UPDATES_FOR_FE.md](./BE_UPDATES_FOR_FE.md), Swagger `http://localhost:4000/api/docs`.

**Ưu tiên sprint:** BE-1 + BE-2 → BE-5 → BE-3 + BE-4 → BE-6.

### BE-1 — KYC handoff + media upload auth *(P0)*

**Vấn đề:** `POST /auth/kyc-handoff/:token/complete` là Public; `POST /media/upload` vẫn cần JWT → điện thoại quét QR chưa login không upload selfie được.

**FE tạm:** giả định mobile đã login cùng tài khoản trước khi mở `/kyc/handoff/[token]`.

**Cần BE chọn 1 hướng**

| Option | Mô tả |
|--------|--------|
| **(a)** | Giữ như hiện tại — document “mobile phải login cùng user”; FE giữ flow hiện tại. |
| **(b)** *(ưu tiên UX)* | Upload gắn `handoffToken` (public/scoped), **hoặc** nhận `multipart` selfie trực tiếp trên `POST .../complete`. |

**Acceptance**

- [x] Product/BE chọn **(b)** và ghi Swagger/docs (`POST /api/media/kyc-handoff/:token/upload` & `GET /api/auth/kyc-handoff/:token/public`).
- [x] FE có contract mới để đổi client 1 chỗ trên `/kyc/handoff/[token]`, không đụng auth gate khác.

### BE-2 — `handoffUrl` / `shareUrl` base URL *(P0)*

**Vấn đề:** QR/link phải mở đúng FE (`/kyc/handoff/...`, `/s/...`), không trỏ nhầm API host.

**Cần BE:** confirm `APP_PUBLIC_URL` (local `http://localhost:3000` / prod domain FE); `handoffUrl` / `shareUrl` build từ base này; ghi env vào BE README / `.env.example`.

**Acceptance**

- [x] Quét QR (`/kyc/handoff/:token`) / mở link Incognito (`/s/:token`) vào đúng route FE (đã sửa `/safety/share/` → `/s/` trong `safety.service.ts`).
- [x] Document env var `APP_PUBLIC_URL` rõ trong `backend/.env.example` & `backend/README.md`.

### BE-3 — Google OAuth production sync *(P1)*

**Vấn đề:** FE bật GIS khi có `NEXT_PUBLIC_GOOGLE_CLIENT_ID`; BE verify audience qua `GOOGLE_CLIENT_ID`.

**Cần BE:** set `GOOGLE_CLIENT_ID` trùng audience với Client ID FE; confirm OAuth Web client đúng origin FE trên staging/prod.

**Acceptance**

- [x] Login Google thật qua `tokeninfo` khi có `GOOGLE_CLIENT_ID` + doc hướng dẫn đồng bộ Client ID & Authorized JS Origins trong `backend/README.md`.
- [x] Dev vẫn fallback khi Client ID trống.

### BE-4 — Media storage production (S3/R2) *(P1)*

**Vấn đề:** Dev `/uploads/*` ổn; prod cần URL bền sau redeploy.

**Cần BE:** cấu hình `S3_*` / `S3_PUBLIC_URL` (hoặc R2); `POST /media/upload` trả `url` public ổn định.

**Acceptance**

- [x] Adapter Supabase Storage (`MEDIA_STORAGE_DRIVER=auto|supabase`, `SUPABASE_STORAGE_BUCKET`) tự lưu ảnh bền vững khi chạy production.
- [x] FE không cần đổi — chỉ lưu/hiển thị `url` trả về.

### BE-5 — CORS / CORP static ảnh `/uploads` *(P1)*

**Vấn đề:** FE `:3000` load `API:4000/uploads/...` có thể bị chặn header static.

**Cần BE:** confirm static cho phép FE origin (CORS/CORP phù hợp). Nếu ảnh vỡ: chỉnh Nest static — không nhờ FE proxy.

**Acceptance**

- [x] `<img src="http://localhost:4000/uploads/...">` hiện được từ `http://localhost:3000` (tường minh `Cross-Origin-Resource-Policy: cross-origin` + `CORS_ORIGIN`, đã có E2E assert).
- [x] Prod tương tự với domain FE/API.

### BE-6 — Public share payload completeness *(P2)*

**Vấn đề:** FE bind `/s/[token]` theo Swagger `GET /safety/share-link/:token`; thiếu field thì FE không invent.

**Cần BE audit:** venue name/address; companion/partner (fuzzed nếu cần); check-in status/time; `expiresAt`; message 404/expired tiếng Việt; cập nhật Swagger nếu bổ sung.

**Acceptance**

- [x] Schema đủ field UI đang hiển thị (`companionName`, `companionAvatarUrl`, `companionKycVerified`, `companionTrustScore`, `checkedIn`, `checkInAt`, `status` + Swagger `PublicSafetyShareResponseDto`).
- [x] 404 / expired message tiếng Việt ổn định (`SAFETY_SHARE_LINK_EXPIRED`).
