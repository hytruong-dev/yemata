# YÊMATA — Nhật Ký Cập Nhật Backend Cho Frontend

> **Cập nhật:** 2026-12-15 *(Đồng bộ Onboarding OTP/Google: `isProfileCompleted` + `requiresProfileSetup`, atomic `POST /api/auth/verify-age-kyc`, Google `google_id` backfill, cookie fallback cho `POST /api/auth/refresh`)*  
> **Danh sách việc FE cần làm tiếp theo:** Xem chi tiết tại **[AUTH_ONBOARDING_AUDIT_FOR_FE.md](./AUTH_ONBOARDING_AUDIT_FOR_FE.md)**, **[FE_NEXT_STEPS.md](./FE_NEXT_STEPS.md)**, **[FE_ACTION_PLAN_AFTER_KYC_V2.md](./FE_ACTION_PLAN_AFTER_KYC_V2.md)** và **[FACE_KYC_FLOW_FOR_FE.md](./FACE_KYC_FLOW_FOR_FE.md)**.  
> **Swagger UI:** `http://localhost:4000/api/docs`  
> **OpenAPI 3.0 JSON:** `http://localhost:4000/api/docs-json`  
> **Kiểm thử xác minh:** `14/14` Unit Tests + Live HTTPS E2E (enrolled / matched / mismatch `403 KYC_FACE_MISMATCH`) — **Passed 100%**.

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

## 5. Cập Nhật Backlog Section E (`BE-1` → `BE-6` — 2026-12-07)

Toàn bộ 6 hạng mục Frontend gửi trong mục **E** của [API_UI_GAP.md](./API_UI_GAP.md) đã hoàn tất trên Backend:

| Mã | Mức độ | Trạng thái | Chi tiết thay đổi trên Backend | Hành động phía FE |
| :--- | :--- | :--- | :--- | :--- |
| **BE-1** | P0 | **Done (Option b)** | Thêm 2 endpoint **Public** gắn chặt `handoffToken` trong Redis (TTL 10 phút, tự hủy sau khi `completed`):<br>1. `GET /api/auth/kyc-handoff/:token/public` — lấy `{ handoffToken, status, gesture, instruction, expiresAt }` (không lộ PII/JWT).<br>2. `POST /api/media/kyc-handoff/:token/upload` — upload `multipart/form-data` (field `file`, JPG/PNG/WebP <= 5 MB, check magic bytes) **không cần JWT** cho mobile quét QR cold-start. | Ở màn `/kyc/handoff/[token]`, đổi 1 chỗ gọi upload sang `POST /api/media/kyc-handoff/${token}/upload` (và có thể gọi `GET /api/auth/kyc-handoff/${token}/public` để hiển thị cử chỉ yêu cầu). |
| **BE-2** | P0 | **Done** | Sửa `POST /api/safety/share-link` trả `shareUrl = "${APP_PUBLIC_URL}/s/${shareToken}"` (khớp route FE `/s/[token]`, thay vì `/safety/share/...`). Trim dấu `/` dư ở `APP_PUBLIC_URL`, tài liệu hóa rõ trong `backend/.env.example` và `backend/README.md`. | Không cần sửa FE; QR `/kyc/handoff/:token` và Share Link `/s/:token` đều trỏ đúng FE host. |
| **BE-3** | P1 | **Done** | Xác thực Google OAuth thật qua `oauth2.googleapis.com/tokeninfo` khi có `GOOGLE_CLIENT_ID`; ghi rõ hướng dẫn đồng bộ `GOOGLE_CLIENT_ID` ↔ `NEXT_PUBLIC_GOOGLE_CLIENT_ID` và Authorized JS Origins trong `backend/README.md` & `.env.example`. Dev vẫn fallback khi trống. | Chỉ cần set cùng `CLIENT_ID` ở env staging/prod. |
| **BE-4** | P1 | **Done** | Bổ sung adapter **Supabase Storage** thật trong `MediaService` (`MEDIA_STORAGE_DRIVER=auto\|local\|supabase`, `SUPABASE_STORAGE_BUCKET=zomate-media`, tự tạo public bucket nếu chưa có, kèm `storageProvider: "local" \| "supabase"` trong response). Tự động dùng Supabase Storage khi `NODE_ENV=production` có credentials, giữ `./uploads/` ở local dev. | Không cần sửa FE — tiếp tục hiển thị `url` trả về. |
| **BE-5** | P1 | **Done** | Bổ sung `setHeaders` tường minh cho `@fastify/static` tại `/uploads/`: `Cross-Origin-Resource-Policy: cross-origin` & `Cache-Control: public, max-age=31536000, immutable` song song CORS `CORS_ORIGIN`. Đã thêm assertion kiểm tra header thực tế trong E2E. | Không cần proxy qua Next.js; `<img src="http://localhost:4000/uploads/...">` load trực tiếp từ `:3000`. |
| **BE-6** | P2 | **Done** | Bổ sung đầy đủ các field phẳng vào `GET /api/safety/share-link/:token` & Swagger `PublicSafetyShareResponseDto`: `companionName`, `companionAvatarUrl`, `companionKycVerified`, `companionTrustScore`, `checkedIn: boolean`, `checkInAt`, `status: "active" \| "checked_in"` (giữ nguyên toàn bộ field cũ `ownerName`, `venueName`, `venueAddress`, `scheduledTime`, `companion`, `checkedInAt`, `expiresAt`, `legalWarning`). | Trang `/s/[token]` tự hiển thị đủ tên/avatar bạn nhậu, tích xanh KYC, Trust Score và trạng thái đã check-in an toàn. |

---

## 6. Mô Hình Hybrid Face KYC — Quét Mặt 1 Lần + Quét Lại Theo Rủi Ro + Huy Hiệu Tối Nay (2026-12-10)

> **Database:** Đã thêm & migrate `0003_kyc_hybrid_risk_and_checkin.sql` (`users.kyc_verified_at`, `kyc_reverify_required`, `kyc_reverify_reason`, `last_device_hash` và `live_sessions.tonight_verified_at`, `tonight_selfie_url`).  
> **Tài liệu luồng hoạt động chi tiết & ma trận các trường hợp quét mặt cho FE:** 👉 Xem tại [**FACE_KYC_FLOW_FOR_FE.md**](./FACE_KYC_FLOW_FOR_FE.md).

### A. Smart Hard Gate (Cho xem giao diện/hồ sơ, bắt buộc KYC trước khi tương tác)
1. **Không còn spam lỗi `403` khi chỉ vào xem giao diện:**
   - User đã qua cổng 18+ có thể đọc/cập nhật `GET/PATCH /api/profile/me`, xem `GET /api/sessions/live`, `GET /api/tables`, `GET /api/matches`, `GET /api/venues/*`, `GET /api/discovery/feed` bình thường.
   - `DELETE /api/profile/me` gắn `@SkipAgeCheck()` theo Nghị định 13/2023/NĐ-CP.
2. **Bắt buộc đã quét mặt KYC (`KycVerifiedGuard`) trên toàn bộ hành động tương tác:**
   - **Bật / Gia hạn Lên Đèn:** `POST /api/sessions/live`, `POST /api/sessions/live/extend`
   - **Quẹt & Hoàn tác:** `POST /api/swipes`, `POST /api/swipes/rewind`
   - **Ghép bàn:** `POST /api/tables`, `POST /api/tables/:id/requests`, `PATCH /api/tables/:id/requests/:reqId`
   - **Chat & Chốt kèo & Chia bill:** `POST /api/conversations/:id/messages`, `POST /api/conversations/:id/bill-split`, `PATCH /api/matches/:id/confirm-venue`
   - Nếu chưa KYC lần đầu → trả **`403 AUTH_KYC_REQUIRED`**.
   - Nếu đã KYC nhưng bị gắn cờ rủi ro → trả **`403 KYC_REVERIFY_REQUIRED`** (kèm lý do tiếng Việt cụ thể).
3. **Trạng thái KYC & Rủi ro trả sẵn trong Login & `GET /api/profile/me`:**
   - `isKycVerified: boolean`, `kycVerifiedAt: string | null`
   - `kycReverifyRequired: boolean`
   - `kycReverifyReason: "avatar_changed" | "new_device" | "inactivity_14d" | "low_trust_score" | "reported_suspicious" | null`
   - `requiresFaceKyc: boolean` (`!isKycVerified || kycReverifyRequired`)

### B. 5 Tín Hiệu Rủi Ro Tự Động Kích Hoạt Re-Verify (Mô hình Uber/Grab)
- **Thường ngày:** user đã KYC bật Lên Đèn chỉ **1 chạm là lên ngay**.
- **Tự động yêu cầu quét mặt nhanh lại (`403 KYC_REVERIFY_REQUIRED`)** khi xảy ra 1 trong 5 dấu hiệu:
  1. `avatar_changed`: User vừa đổi `avatarUrl` qua `PATCH /api/profile/me`.
  2. `new_device`: Đăng nhập OTP/Google từ thiết bị mới (header `x-device-id` hoặc `user-agent` khác `last_device_hash`).
  3. `inactivity_14d`: Quá **14 ngày** kể từ `kyc_verified_at`.
  4. `low_trust_score`: `trust_score < 80`.
  5. `reported_suspicious`: Bị người dùng khác báo cáo vi phạm nghiêm trọng (`booking_bar_scam`, `harassment`, `forced_drinking`).
- Khi user quét lại thành công qua `POST /api/auth/kyc-liveness/verify` (hoặc QR Handoff), BE tự động xóa cờ `kyc_reverify_required = FALSE`, cập nhật `kyc_verified_at = NOW()` và mở khóa 1 chạm trở lại.

### C. Tùy Chọn `"Chụp check-in tối nay"` (+Live Badge trên Lên Đèn & Discovery/Radar)
- **`POST /api/sessions/live`** nhận thêm field tùy chọn:
  ```json
  { "tonightSelfieUrl": "http://localhost:4000/uploads/kyc/....jpg" }
  ```
- Response của `POST/GET /api/sessions/live`, thẻ `cards`/`candidates` và `radarPins` trong `GET /api/discovery/feed` đều trả thêm:
  - `isVerifiedTonight: boolean`
  - `tonightVerifiedAt: string | null`
  - `liveBadgeLabel: "Vừa xác thực tối nay ✓" | null`
- Người có `"Vừa xác thực tối nay ✓"` được cộng thêm `+3` điểm ưu tiên xếp hạng trên Discovery (tối đa 100).

### D. 2 Endpoint Quét Khuôn Mặt Liveness (Dùng cho cả KYC lần đầu & Re-verify)

#### 1. Khởi tạo phiên quét khuôn mặt — `POST /api/auth/kyc-liveness/session`
- **Auth:** Bearer JWT / Cookie (`@SkipAgeCheck()`, gọi được ngay trên `/kyc`).
- **Response (`201`):**
  ```json
  {
    "sessionId": "9xK2pQ7...24-bytes-base64url",
    "steps": [
      {
        "code": "turn_left_right",
        "order": 1,
        "instruction": "Đưa khuôn mặt vào khung oval, quay nhẹ sang trái rồi sang phải"
      },
      {
        "code": "thumbs_up",
        "order": 2,
        "instruction": "Giơ ngón cái 👍 rõ khuôn mặt trước camera"
      }
    ],
    "gesture": "thumbs_up",
    "instruction": "Giơ ngón cái 👍 rõ khuôn mặt trước camera",
    "minFrames": 3,
    "minMotionScore": 0.15,
    "expiresInSeconds": 300,
    "expiresAt": "2026-12-09T10:05:00.000Z",
    "trustBonus": 15
  }
  ```
- **Lưu ý bảo mật:** Mỗi `sessionId` chỉ dùng **1 lần duy nhất** (TTL 5 phút trong Redis) và gắn chặt với `userId`.

#### 2. Xác thực kết quả quét khuôn mặt — `POST /api/auth/kyc-liveness/verify`
- **Auth:** Bearer JWT / Cookie (`@SkipAgeCheck()`).
- **Body (`application/json`):**
  ```json
  {
    "sessionId": "9xK2pQ7...24-bytes-base64url",
    "selfieUrl": "http://localhost:4000/uploads/kyc/550e8400-....jpg",
    "completedSteps": ["turn_left_right", "thumbs_up"],
    "capturedViaCamera": true,
    "faceDetected": true,
    "livenessFramesCount": 12,
    "motionScore": 0.42,
    "kycConsent": true,
    "gpsConsent": true,
    "birthDate": "1997-05-15",
    "displayName": "Minh Tuấn",
    "gender": "male"
  }
  ```
  - `birthDate`, `displayName`, `gender` là **tùy chọn**: có thể gửi luôn để hoàn tất cả 18+ & Face KYC trong 1 request, hoặc chỉ quét mặt trước rồi nhập ngày sinh sau.
  - **Chống ảnh giả / ảnh thư viện:** BE từ chối (`400`) nếu `capturedViaCamera !== true`, `faceDetected !== true`, `livenessFramesCount < 3`, `motionScore < 0.15`, thiếu bất kỳ mã bước nào trong `steps`, hoặc tái sử dụng `sessionId`.
- **Response (`201`):**
  ```json
  {
    "livenessPassed": true,
    "kycVerified": true,
    "requiresAgeVerification": false,
    "requiresFaceKyc": false,
    "requiresOnboarding": false,
    "trustScoreBonusApplied": 15,
    "accessToken": "eyJhbGciOi...",
    "refreshToken": "v8xK2p...",
    "user": { "id": "...", "isKycVerified": true, "isAdultVerified": true, "trustScore": 100 }
  }
  ```

### C. Nâng Cấp QR Handoff Mobile (Hỗ Trợ Face Liveness)
- `POST /api/auth/kyc-handoff` và `GET /api/auth/kyc-handoff/:token/public` giờ trả thêm **`livenessSteps`**, **`minFrames`**, **`minMotionScore`**.
- `POST /api/auth/kyc-handoff/:token/complete` nhận thêm object tùy chọn **`liveness`** (`{ completedSteps, capturedViaCamera, faceDetected, livenessFramesCount, motionScore }`) — khi FE gửi kèm sẽ được BE kiểm tra chặt y như endpoint `kyc-liveness/verify`.
- Chi tiết hướng dẫn gắn UI Camera Oval + Liveness Detection xem tại [FE_FIX_REQUESTS.md](./FE_FIX_REQUESTS.md) Mục 5.

---

## 10. Cập Nhật Ngày 2026-12-14 — SMS OTP Thật & Bảo Vệ Chống Spam OTP

- **CORS `X-Device-Id` (`backend/apps/api/src/main.ts`):** Đã thêm `'X-Device-Id'`, `'Origin'`, `'Cache-Control'` vào `allowedHeaders` của `fastifyCors` để mọi browser request kèm `X-Device-Id` không bị chặn preflight `OPTIONS`.
- **Gửi OTP qua cổng SMS thật (`SmsOtpService`):**
  - Hỗ trợ `SMS_DRIVER=auto | android_gateway | esms | speedsms | console` (`SMS_REQUIRE_REAL=true` fail-closed `503` nếu thiếu gateway).
  - `POST /api/auth/otp/request` trả thêm `resendAfterSeconds` (`60` với SMS thật, `0` với `console`) và `deliveryChannel` (`"android_gateway" | "esms" | "speedsms" | "console"`). Khi dùng gateway thật, Backend **không** trả về `devOtp`.
  - Chặn spam: cooldown **60 giây/SĐT** (`429 THROTTLE_RATE_LIMITED`), IP rate limit (`5/phút` prod, `30/phút` dev), và hủy OTP nếu nhập sai quá **5 lần** tại `POST /api/auth/otp/verify` (`401 AUTH_OTP_INVALID`).
- **Đầu việc FE cần cập nhật tiếp:** Đã tổng hợp chi tiết từng file và độ ưu tiên tại **[FE_NEXT_STEPS.md](./FE_NEXT_STEPS.md)**.



