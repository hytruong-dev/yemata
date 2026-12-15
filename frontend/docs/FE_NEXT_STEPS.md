# YÊMATA — Danh Sách Việc Frontend Cần Làm Tiếp Theo (2026-12-14)

> **Cập nhật mới nhất (2026-12-15):** Xem báo cáo rà soát toàn diện luồng **OTP / Google / KYC / Hồ sơ Thần Cồn (`AUTH_ONBOARDING_AUDIT_FOR_FE.md`)** tại **[AUTH_ONBOARDING_AUDIT_FOR_FE.md](./AUTH_ONBOARDING_AUDIT_FOR_FE.md)** (đã có cập nhật BE `isProfileCompleted` / `requiresProfileSetup`, atomic `/verify-age-kyc`, Google backfill, cookie refresh fallback và danh sách bug FE cần fix).  
> **Cập nhật:** 2026-12-14 *(Sau khi Backend hoàn tất tích hợp SMS OTP thật + `X-Device-Id` CORS & kiểm thử trên Chrome DevTools MCP)*  
> **Phạm vi:** Tài liệu bàn giao cho đội **Frontend (`frontend/`)** — Backend đã giữ nguyên 100% FE code hiện tại và chuẩn bị sẵn toàn bộ API/Swagger.  
> **Swagger UI:** `http://localhost:4000/api/docs`

---

## 1. Tóm Tắt Nhanh Các Thay Đổi Backend Vừa Bổ Sung Cho FE

1. **CORS cho `X-Device-Id` (`backend/apps/api/src/main.ts`):**
   - Đã thêm `'X-Device-Id'`, `'Origin'`, `'Cache-Control'` vào `allowedHeaders` của `fastifyCors`.
   - Frontend (`src/lib/api/client.ts` dòng 70–72) không cần sửa header `X-Device-Id`, preflight `OPTIONS` từ `http://localhost:3000` chạy bình thường.
2. **Nâng cấp luồng SMS OTP thật (`POST /api/auth/otp/request`, `POST /api/auth/otp/verify`):**
   - Hỗ trợ gửi SMS qua gateway thật (`speedsms`, `esms`, `android_gateway`) hoặc `console` khi dev chưa gắn gateway.
   - **Contract mới của `POST /api/auth/otp/request` (`201`):**
     ```json
     {
       "message": "Mã OTP đã được gửi qua SMS tới số điện thoại của bạn.",
       "expiresInSeconds": 300,
       "resendAfterSeconds": 60,
       "deliveryChannel": "speedsms"
     }
     ```
     - `resendAfterSeconds`: `60` khi dùng SMS gateway thật (`0` nếu `deliveryChannel === "console"`).
     - `deliveryChannel`: `"android_gateway" | "esms" | "speedsms" | "console"`.
     - `devOtp`: **KHÔNG còn trả về** khi Backend gửi qua SMS gateway thật (chỉ xuất hiện khi `deliveryChannel === "console"` ở dev).
   - **Xử lý lỗi mới từ Backend:**
     - **`429 THROTTLE_RATE_LIMITED`**: Đang trong thời gian chờ 60s gửi lại OTP cho cùng SĐT, hoặc vượt rate limit IP (`5 req/phút` ở prod, `30 req/phút` ở dev).
     - **`503 SERVICE_UNAVAILABLE`**: Cổng SMS chưa sẵn sàng / thiếu `sender` hoặc `device`.
     - **`401 AUTH_OTP_INVALID`**: Nhập sai OTP quá **5 lần** → Backend tự hủy OTP hiện tại và yêu cầu người dùng bấm gửi lại mã mới (`"Bạn đã nhập sai OTP quá 5 lần. Vui lòng yêu cầu mã mới."`).

---

## 2. Việc Frontend Cần Làm Tiếp Theo (Theo Độ Ưu Tiên)

### [P0] 1. Tách Bộ Đếm "Gửi lại mã OTP" Khỏi Thời Hạn 5 Phút & Đồng Bộ Contract Mới
**Vấn đề đang gặp ở code FE hiện tại (quan sát trên nhánh `main`):**
- Trong `frontend/src/hooks/use-login-auth.ts` (dòng 221), `secondsLeft` được gán bằng `res.expiresInSeconds || 300` (**300 giây = 5 phút**).
- `frontend/src/components/molecules/login-otp-step.tsx` (dòng 42) dùng `canResend = secondsLeft <= 0 && !sending`, làm nút **"Gửi lại mã"** bị khóa suốt **5 phút** khi dùng SMS thật (`!res.devOtp`).
- Nghiêm trọng hơn: `frontend/src/components/organisms/login-age-gate-view.tsx` (dòng 93) truyền `canResend={auth.secondsLeft <= 0}` vào `LoginPhoneStep` (`login-phone-step.tsx` dòng 120), khiến user lỡ gõ sai 1 số và bấm **Quay lại** sửa SĐT sẽ bị khóa luôn nút **"Tiếp tục"** trong 5 phút!

**Cần sửa ở FE:**
1. **`frontend/src/lib/api/types.ts` (`OtpRequestResponse`):**
   ```ts
   export interface OtpRequestResponse {
     message: string;
     expiresInSeconds: number;
     resendAfterSeconds?: number;
     deliveryChannel?: "android_gateway" | "esms" | "speedsms" | "console";
     devOtp?: string;
   }
   ```
2. **`frontend/src/hooks/use-login-auth.ts`:**
   - Thêm state `resendSecondsLeft` riêng, khởi tạo từ `res.resendAfterSeconds ?? 0` (hoặc `res.devOtp ? 0 : 60`) và đếm ngược mỗi giây.
   - Khi `!res.devOtp` (gửi SMS thật), gọi `setOtp("")` để dọn sạch ô nhập OTP trước đó.
3. **`frontend/src/components/molecules/login-otp-step.tsx`:**
   - Dùng `resendSecondsLeft <= 0 && !sending` cho nút **"Gửi lại mã"** và hiển thị đếm ngược `Gửi lại (${resendSecondsLeft}s)` khi `resendSecondsLeft > 0`, vẫn giữ `secondsLeft` cho dòng *"Mã có hiệu lực trong MM:SS"*.
4. **`frontend/src/components/organisms/login-age-gate-view.tsx`:**
   - Truyền `canResend={!auth.sending}` cho `LoginPhoneStep` để user có thể quay lại sửa SĐT và bấm **Tiếp tục** ngay (Backend đã tự chặn gửi trùng cùng một SĐT trong 60s bằng `429`).
   - Khi `POST /api/auth/otp/verify` báo lỗi sai quá 5 lần (`401 AUTH_OTP_INVALID`), nên xóa ô `otp` (`setOtp("")`) để user nhập mã mới thuận tiện.

---

### [P1] 2. Sửa Cảnh Báo `aria-hidden` Trên Nút Đăng Nhập Google
**Bằng chứng quan sát trên Chrome DevTools (`http://localhost:3000/login`):**
```text
Blocked aria-hidden on an element because its descendant retained focus.
Element with focus: <div.absolute inset-0 z-10 ... opacity-[0.001]>
Ancestor with aria-hidden: <div.absolute inset-0 z-10 ... opacity-[0.001]>
```
**Vị trí:** `frontend/src/components/molecules/login-google-button.tsx` (dòng 65–76).  
**Cần sửa:** Khi `showOfficialGoogleButton === true`, người dùng đang tương tác thật với Google GIS iframe bên trong wrapper đó nên **không đặt `aria-hidden`** lên container chứa iframe; chỉ chặn focus/tương tác khi `!showOfficialGoogleButton` (ví dụ dùng `inert` thay cho `aria-hidden` + `tabIndex={-1}`).

---

### [P1] 3. Kiểm Tra & Rà Soát Giao Diện / Navbar / Biến Môi Trường Chạy Local
1. **Kiểm tra cấu hình `frontend/.env.local` khi chạy dev vs test Mobile:**
   - Không để URL `*.trycloudflare.com` cũ đã chết trong `NEXT_PUBLIC_API_URL` / `NEXT_PUBLIC_WS_URL` (sẽ gây `net::ERR_NAME_NOT_RESOLVED` ở toàn bộ API `/profile/me`, `/auth/otp/request`). Local dev chuẩn dùng `http://localhost:4000/api` và `http://localhost:4000/realtime`.
2. **Kiểm tra đồng bộ Navbar Desktop ↔ Mobile & UI tối giản (nếu chưa xong trên nhánh FE):**
   - Đối chiếu checklist từng màn hình và Navbar 100% tương đồng giữa Desktop Sidebar & Mobile Bottom/Drawer tại **[SCREEN_BY_SCREEN_AND_NAVBAR_SPEC.md](./SCREEN_BY_SCREEN_AND_NAVBAR_SPEC.md)**.
3. **Kiểm tra 4 hạng mục Face KYC v2 cuối (`V2-1` → `V2-4`):**
   - Đối chiếu [FE_ACTION_PLAN_AFTER_KYC_V2.md](./FE_ACTION_PLAN_AFTER_KYC_V2.md) để đảm bảo màn `/settings` (lịch sử đối chiếu 1:1), `/lenden` (check-in tối nay `KYC_FACE_MISMATCH`), `auth-provider.tsx` (`kycFaceEnrolled`), và `next.config.ts` (cache `/mediapipe/:path*`) hoạt động trơn tru trên nhánh làm việc chính của FE.

---

## 3. Lưu Ý Môi Trường Test OTP Thật Ở Thời Điểm Hiện Tại
- Backend hiện đang bật `SMS_DRIVER=speedsms` và `SMS_REQUIRE_REAL=true` với `SPEEDSMS_ACCESS_TOKEN` của tài khoản `hytruong.dev@gmail.com` (`2.000₫`), **nhưng tài khoản SpeedSMS hiện chưa kích hoạt nguồn gửi (`Chọn nguồn gửi` / `Devices` / `Verification` đều rỗng)** nên gọi `POST /api/auth/otp/request` đang trả về `503 SERVICE_UNAVAILABLE` (`SpeedSMS code=200: sender not found`).
- **Trong lúc đợi kích hoạt Device / Nguồn gửi trên SpeedSMS (hoặc gắn Android SMS Gateway):**
  - Nếu đội FE cần test UI luồng OTP nhanh ở local mà chưa có thiết bị gửi SMS thật, tạm thời đổi 2 dòng trong `backend/.env`:
    ```env
    SMS_DRIVER=console
    SMS_REQUIRE_REAL=false
    ```
    rồi restart Backend `:4000` — API sẽ tạm trả lại `devOtp` trong môi trường `development` như trước.
  - Khi đã có Device ID / Nguồn gửi thật, bật lại `SMS_DRIVER=speedsms` (hoặc `android_gateway`) và `SMS_REQUIRE_REAL=true` để nhận SMS OTP thật trên điện thoại.

