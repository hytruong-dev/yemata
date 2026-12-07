# Gap inventory: UI ↔ API (ZÔMATE)

Cập nhật sau khi gắn REST + WebSocket vào frontend prototype. Mục tiêu: backlog rõ ràng, không redesign trong PR gắn API.

## A. Đã gắn (UI có + API có)

| Màn / flow | API / WS |
|------------|----------|
| `/login` OTP | `POST /auth/otp/request`, `POST /auth/otp/verify`, refresh/logout |
| `/kyc` | `GET /auth/kyc-challenge`, `POST /auth/verify-age-kyc`, `PATCH /profile/me` |
| `/lenden` + shell toggle | `GET/POST/DELETE /sessions/live`, `POST /sessions/live/extend` |
| `/discover` + rewind control | `GET /discovery/feed`, `POST /swipes`, `POST /swipes/rewind` |
| `/radar` filters | cùng feed + query `radius` / vibe / timeSlot / gender |
| `/match` | venues từ swipe + `PATCH /matches/:id/confirm-venue` |
| `/chat` | `GET /matches`, messages REST, Socket `room:join` / `chat:send` / `chat:message`, `POST .../bill-split` |
| `/tables` | list/create/join + host `GET/PATCH .../requests` |
| `/safety` | share-link, ride-links, match review, reports form tối thiểu |
| Shell logout | `POST /auth/logout` |

## B. API có — UI còn thiếu / mỏng (backlog)

| API | Gap UI |
|-----|--------|
| `GET /safety/share-link/:token` (Public) | Chưa có trang public `/s/[token]` (hoặc `/safety/share/[token]`) cho người thân |
| `POST /auth/google` | Có nút Google; chưa GIS / idToken production flow |
| `GET/PATCH /tables/:id/requests` | Host duyệt đã có trong panel desktop tables; mobile host inbox vẫn mỏng |
| `POST /swipes/rewind` | Đã thêm control tối thiểu trên discover; UX rewind có thể polish |
| `DELETE /profile/me` | Chưa có Settings / xóa tài khoản |
| `GET /venues/nearby` | Match nghiêng midpoint; chưa browse nearby riêng |
| `POST /safety/reports` | Form tối thiểu trong Safety; chưa màn tố cáo đầy đủ |

## C. UI / ý tưởng — BE hoặc hạ tầng đã bổ sung & còn lại

> **Cập nhật 2026-12-04:** Backend đã triển khai đầy đủ các API còn thiếu dưới đây (chi tiết request/response xem tại [BE_UPDATES_FOR_FE.md](./BE_UPDATES_FOR_FE.md) và Swagger `http://localhost:4000/api/docs`).

| Ý tưởng | Trạng thái BE | Chi tiết |
|---------|---------------|----------|
| `KycQrHandoffCard` desktop | **Đã có API trên BE** | `POST /api/auth/kyc-handoff`, `GET /api/auth/kyc-handoff/:token`, `POST /api/auth/kyc-handoff/:token/complete` + Socket event `kyc:handoff_completed` — chờ FE nối UI/route `/kyc/handoff/[token]`. |
| Upload selfie KYC thật | **Đã có API trên BE** | `POST /api/media/upload?purpose=kyc\|avatars\|chat` (multipart <= 5MB, JPG/PNG/WebP) + static `/uploads/*` (sẵn sàng chuyển sang S3/R2 qua `S3_PUBLIC_URL`). Chờ FE gửi file từ `/kyc`. |
| Unread badge chat cố định | **Đã có API trên BE** | `GET /api/conversations/unread-summary`, `POST /api/conversations/:id/read`, `unreadCount` + `lastMessage` trong `GET /api/matches`. Chờ FE gắn vào `AppShell`. |
| Lời mời đang chờ (`/lenden`) | **Đã có API trên BE** | `GET /api/swipes/incoming` trả về `like` / `super_invite` thực trong 24h (fuzzed location). Chờ FE gắn thay mock `"Minh Anh (2)"`. |
| Google OAuth production | **Đã verify trên BE** | BE đã xác thực token thật qua Google `tokeninfo` khi set `GOOGLE_CLIENT_ID` (dev fallback khi trống). Còn thiếu cấu hình GIS Client ID phía FE & `GOOGLE_CLIENT_ID` môi trường prod. |
| Soft KYC “100%” marketing | **Đúng thiết kế** | Gate cứng là 18+ (`verify-age-kyc`), selfie là bonus (`+15` Trust Score & tích xanh). |

## D. Ngoài phạm vi lần gắn API này

- Redesign UX, PWA, native push
- Google OAuth production khi chưa có `GOOGLE_CLIENT_ID`
- Trang public share-link (mục B) — ưu tiên backlog UI mới tiếp theo
