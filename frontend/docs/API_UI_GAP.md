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

## C. UI / ý tưởng — BE hoặc hạ tầng chưa đủ

| Ý tưởng | Gap |
|---------|-----|
| `KycQrHandoffCard` desktop | Không có API handoff QR session |
| Upload selfie KYC thật | Cần Storage/S3/R2; `kycSelfieUrl` đang optional |
| Unread badge chat cố định | Không có endpoint unread count — derive tạm từ matches/WS |
| Soft KYC “100%” marketing | Gate cứng là 18+ (`verify-age-kyc`), selfie là bonus |

## D. Ngoài phạm vi lần gắn API này

- Redesign UX, PWA, native push
- Google OAuth production khi chưa có `GOOGLE_CLIENT_ID`
- Trang public share-link (mục B) — ưu tiên backlog UI mới tiếp theo
