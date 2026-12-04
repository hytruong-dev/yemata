# ZÔMATE — Nhật Ký Cập Nhật Backend Cho Frontend

> **Cập nhật:** 2026-12-04  
> **Swagger UI:** `http://localhost:4000/api/docs`  
> **OpenAPI 3.0 JSON:** `http://localhost:4000/api/docs-json` (**36 paths**, **70 schemas**)  
> **Kiểm thử xác minh:** `11/11` Unit Tests & `33/33` E2E Test Cases (`backend/apps/api/test/api-e2e.ts`) — **Passed 100%**.

Tài liệu này tổng hợp toàn bộ các điểm **đồng bộ Contract FE ↔ BE** và **API mới bổ sung** theo backlog trong [API_UI_GAP.md](./API_UI_GAP.md) để đội Frontend sử dụng trực tiếp (không cần work-around ở client).

---

## 1. Swagger & Hạ tầng CORS / Cookie

- **Swagger OpenAPI đầy đủ**: Toàn bộ **36 endpoints** đã có `@ApiBody`, `@ApiQuery`, `@ApiParam`, `@ApiOkResponse`/`@ApiCreatedResponse` và chuẩn lỗi `ApiErrorResponseDto` (kèm `persistAuthorization: true`, `tryItOutEnabled: true`).
- **CORS (`PATCH` / `DELETE` / Preflight)**: `fastifyCors` đã bật đủ methods `GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS` với `credentials: true` và `Cross-Origin-Resource-Policy: cross-origin` (sửa lỗi `Failed to fetch` khi gọi `PATCH /api/profile/me`, `PATCH /api/matches/:id/confirm-venue`, `DELETE /api/sessions/live`).
- **Logout Cookie**: `POST /api/auth/logout` tự fallback đọc `req.cookies.refresh_token` nếu body không truyền `refreshToken`, và xóa cookie đúng `path: '/api/auth'`.

---

## 2. Đồng Bộ Dữ Liệu Trả Về (Contract Alignment — Backwards-Compatible)

| API | Thay đổi trên Backend | Lưu ý cho Frontend |
| :--- | :--- | :--- |
| **`GET /api/profile/me`**, **`PATCH /api/profile/me`** | Đã trả trực tiếp **`isAdultVerified: boolean`** và **`birthDate: string \| null`** (`null` nếu user chưa qua Age Gate). | Có thể bỏ fallback suy đoán `isAdultVerified` trong [auth-provider.tsx](../src/providers/auth-provider.tsx) hoặc giữ song song đều hoạt động bình thường. |
| **`GET /api/discovery/feed`** | Bổ sung đầy đủ các field FE đang đọc: `myRadarCenter`, `totalCandidates`, **`candidates`** (song song `cards`), **`nearbyGroupTables`** (song song `radarPins`). Mỗi candidate có thêm **`radarLocation: { lat, lng }`**, **`distanceMeters`** (làm tròn bội số `0.1 km`), `isSuperInvite`, `sentSuperInvite`. | `/discover` và `/radar` nhận trực tiếp `candidates` & `nearbyGroupTables` mà không cần sửa type. Vẫn đảm bảo chống stalk (200–400m fuzzed). |
| **`POST /api/conversations/:id/bill-split`** | Trả các field `totalAmountVnd`, `participantCount`, `perPersonVnd`, `vietQrUrl`, `bankId`, `accountNumber`, `accountName`, `description`, `customShares` ở **cấp root** (song song giữ nguyên `billSplit` và `message`). | `chat-vietqr-view.tsx` đọc `result.vietQrUrl`, `result.totalAmountVnd`, `result.perPersonVnd` chạy bình thường, hết lỗi `undefined`. |
| **`GET /api/tables`**, **`POST /api/tables`** | Bổ sung **`lat`**, **`lng`** (tọa độ đã làm mờ `fuzzed_location`) và **`distanceMeters`** ở cấp item. | Lưu ý khi gọi `POST /api/tables`, gửi field địa chỉ quán là `venueAddress` (đã cập nhật sẵn trong [tables.ts](../src/lib/api/tables.ts)). |
| **`GET /api/tables/:id/requests`** | Bổ sung `tableId` và object lồng **`requester: { id, displayName, avatarUrl, trustScore, isKycVerified }`** (song song giữ các field phẳng). | `req.requester.displayName` trên desktop detail panel chạy an toàn không crash. *(Lưu ý: endpoint này chỉ dành cho **Chủ bàn**, user thường gọi sẽ nhận `403 TABLE_HOST_ONLY`.)* |
| **`GET /api/venues/nearby`**, **`GET /api/venues/midpoint`**, **`POST /api/swipes`** | Mỗi venue trả thêm **`distanceMeters`** (song song `distanceFromMidpointMeters`). | `GET /api/venues/nearby` trả mảng `VenueRecommendation[]` trực tiếp (đã chuẩn hóa wrapper trong [venues.ts](../src/lib/api/venues.ts)). |
| **`GET /api/safety/ride-links`**, **`POST /api/safety/share-link`** | Bổ sung key **`xanhsm`** (chữ thường) song song `xanhSm`, và **`legalWarning`** song song `warningMessage`. | Nút đặt xe **Xanh SM** trong `RideHomeCard` nhận đúng deep-link `xanhsm://booking...`. |
| **`POST /api/matches/:id/review`** | `CreateReviewSchema` tự chuẩn hóa nhãn tiếng Việt từ FE (`"Đúng giờ"` → `punctual`, `"Vui vẻ"` → `fun_vibe`, `"Sòng phẳng"` → `fair_split`, `"Không ép uống"` / `"Lịch sự"` → `no_pressure`), loại trùng và lấy tối đa 2 badge. Với `negativeFlag`, hỗ trợ alias tiếng Việt (`"Bom kèo"`, `"Ép uống"`, `"Chim mồi"`, `"Quấy rối"`) và bỏ qua text `"Trải nghiệm kém"` thay vì báo lỗi `400`. | Hết lỗi `400 VALIDATION_FAILED` khi bấm gửi đánh giá từ `SafetyReviewView`. |

---

## 3. API Mới Đã Bổ Sung Theo Backlog `API_UI_GAP.md`

### A. Upload Ảnh Selfie KYC / Avatar / Ảnh Chat
- **Endpoint**: `POST /api/media/upload?purpose=kyc|avatars|chat`
- **Auth**: Bearer JWT / Cookie (`@SkipAgeCheck()`, gọi được ngay trên màn `/kyc`).
- **Body**: `multipart/form-data`, trường `file` (`image/jpeg`, `image/png`, `image/webp`, tối đa **5 MB**; kiểm tra cả MIME và magic bytes).
- **Response (`201`)**:
  ```json
  {
    "url": "http://localhost:4000/uploads/kyc/550e8400-e29b-41d4-a716-446655440000.jpg",
    "path": "/uploads/kyc/550e8400-e29b-41d4-a716-446655440000.jpg",
    "purpose": "kyc",
    "mimeType": "image/jpeg",
    "sizeBytes": 245120
  }
  ```
- **Gợi ý gắn FE**: Sau khi user chụp/chọn ảnh trên `/kyc`, upload lên đây để lấy `url` truyền vào `kycSelfieUrl` của `POST /api/auth/verify-age-kyc` → User sẽ nhận **Tích xanh KYC (`isKycVerified: true`)** và **100 điểm Trust Score**.

---

### B. Desktop → Mobile QR Handoff cho Selfie KYC (`KycQrHandoffCard`)
1. **`POST /api/auth/kyc-handoff`** *(Auth required, `@SkipAgeCheck()`)* — Desktop gọi để tạo mã QR (TTL 10 phút):
   ```json
   {
     "handoffToken": "7xP3aB9...",
     "handoffUrl": "http://localhost:3000/kyc/handoff/7xP3aB9...",
     "gesture": "thumbs_up",
     "instruction": "Giơ ngón cái 👍 rõ khuôn mặt trước camera",
     "expiresInSeconds": 600,
     "expiresAt": "2026-12-04T10:25:00.000Z"
   }
   ```
2. **`POST /api/auth/kyc-handoff/:token/complete`** *(Public — dùng `handoffToken` bảo mật trên Mobile)*:
   - Body:
     ```json
     {
       "birthDate": "1998-05-15",
       "gpsConsent": true,
       "kycConsent": true,
       "kycSelfieUrl": "http://localhost:4000/uploads/kyc/....jpg"
     }
     ```
     *(Field `birthDate` là tùy chọn nếu tài khoản đã qua bước xác nhận 18+ trước đó.)*
   - Khi thành công, server tự phát sự kiện Socket.IO **`kyc:handoff_completed`** về `user:${userId}`.
3. **`GET /api/auth/kyc-handoff/:token`** *(Auth required, `@SkipAgeCheck()`, chỉ đúng chủ phiên mới đọc được)*:
   - Desktop polling fallback mỗi 2–3 giây để kiểm tra `status: "pending" | "completed"`. Khi `status === "completed"`, response kèm theo `accessToken`, `refreshToken`, `user`, `kycVerified: true`, `trustScoreBonusApplied`.

---

### C. Chat Unread Count & Last Message (cho Unread Badge)
> **Database**: Đã bổ sung & migrate bảng `conversation_reads` (`0002_conversation_reads.sql`).

1. **`GET /api/conversations/unread-summary`** *(Auth required)*:
   ```json
   {
     "totalUnread": 3,
     "rooms": [
       {
         "roomId": "uuid-match-hoac-table",
         "roomType": "match",
         "unreadCount": 3,
         "lastMessageAt": "2026-12-04T10:10:00.000Z",
         "lastMessagePreview": "Tầm 19h30 mình tới nhé!"
       }
     ]
   }
   ```
2. **`POST /api/conversations/:id/read?roomType=match|table`** *(Auth required)*:
   - Đánh dấu đã đọc hết tin nhắn trong phòng cho user hiện tại.
   - Ngoài ra, gọi `GET /api/conversations/:id/messages` cũng tự động cập nhật mốc đã đọc.
3. **`GET /api/matches`**:
   - Mỗi phần tử match nay có thêm **`unreadCount: number`** và **`lastMessage: { id, msgType, content, senderId, createdAt } | null`**, sắp xếp theo tin nhắn mới nhất.

---

### D. Lời Mời Đang Chờ (`GET /api/swipes/incoming`)
- **Endpoint**: `GET /api/swipes/incoming` *(Auth required)*
- Thay thế dữ liệu mẫu `"Lời mời đang chờ (2)"` trong `LenDenHomeView`.
- Trả về danh sách các lượt **`super_invite`** (ưu tiên lên đầu) và **`like`** gửi tới bạn trong 24h qua (đã loại những người bạn đã quẹt lại, đã match hoặc đã block; tọa độ `radarLat`/`radarLng` được làm mờ 200–400m):
  ```json
  {
    "totalCount": 1,
    "invites": [
      {
        "swipeId": "uuid",
        "userId": "uuid",
        "displayName": "Minh Anh",
        "age": 25,
        "avatarUrl": "https://...",
        "isKycVerified": true,
        "trustScore": 100,
        "drinkingCapacity": "moderate",
        "action": "super_invite",
        "inviteNote": "Qua Pasteur làm 2 ly Craft Beer nha!",
        "vibeCategory": "craft_beer",
        "districtName": "Quận 1",
        "radarLat": 10.7795,
        "radarLng": 106.7012,
        "distanceKm": 0.6,
        "distanceMeters": 600,
        "distanceLabel": "Cách ~0.6 km",
        "createdAt": "2026-12-04T10:05:00.000Z"
      }
    ]
  }
  ```

---

### E. Google OAuth Verification (Production-Ready)
- `POST /api/auth/google`:
  - Khi biến môi trường `GOOGLE_CLIENT_ID` được cấu hình trong `backend/.env`, BE gọi `https://oauth2.googleapis.com/tokeninfo` để xác thực chữ ký token, `aud`, `email_verified`, `exp`.
  - Ở môi trường `development` khi `GOOGLE_CLIENT_ID` đang để trống, BE giữ cơ chế dev fallback để test cục bộ bình thường; ở `production` sẽ từ chối (`503 SERVICE_UNAVAILABLE`) nếu chưa cấu hình `GOOGLE_CLIENT_ID`.

---

## 4. Việc Frontend Có Thể Triển Khai Tiếp (Optional UI Polish)
1. Tắt/dọn phần fallback tạm ở FE cho `discovery`, `bill-split`, `tables/requests`, `ride-links`, `profile/me` (giữ hoặc đơn giản hóa code đều được vì BE đã hỗ trợ cả 2).
2. Gắn **`POST /api/media/upload?purpose=kyc`** vào nút chụp/tải Selfie trên `/kyc` và truyền `kycSelfieUrl` vào `verifyAgeKyc` để user nhận tích xanh KYC thật.
3. Gắn **`POST /api/auth/kyc-handoff`** + **`GET /api/auth/kyc-handoff/:token`** + route `/kyc/handoff/[token]` vào `KycQrHandoffCard` trên Desktop.
4. Gắn **`GET /api/conversations/unread-summary`** + **`POST /api/conversations/:id/read`** vào badge Chat trên `AppShell`.
5. Gắn **`GET /api/swipes/incoming`** vào mục **"Lời mời đang chờ"** trên `/lenden`.
6. Gắn trang public `/s/[token]` (hoặc `/safety/share/[token]`) gọi **`GET /api/safety/share-link/:token`** cho người thân.

