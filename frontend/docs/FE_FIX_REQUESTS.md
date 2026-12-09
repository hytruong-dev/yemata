# YÊMATA — Báo Cáo Lỗi & Yêu Cầu Fix Phía Frontend

> **Ngày kiểm tra:** 2026-12-09  
> **Màn hình:** `http://localhost:3000/login` — Luồng **Đăng nhập bằng Google**  
> **Kết luận phân loại:** **100% lỗi phía Frontend** (Backend `POST /api/auth/google` hoạt động đúng chuẩn bảo mật).

---

## 1. Bằng chứng lỗi thu được từ Console & Network (`http://localhost:3000/login`)

- **UI Toast:** `Google ID Token không hợp lệ hoặc đã hết hạn.`
- **Nút hiển thị sai ở UI:** Mặc dù `frontend/.env.local` đã cấu hình `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, nút vẫn hiển thị `Đăng nhập Google (dev)` và trình duyệt **không hề tải** script `https://accounts.google.com/gsi/client`.
- **Console Error:**
  ```text
  Failed to load resource: the server responded with a status of 401 (Unauthorized) @ http://localhost:4000/api/auth/google
  ```
- **Network Request (`POST http://localhost:4000/api/auth/google`):**
  ```json
  { "idToken": "dev-google-1796806481808" }
  ```
- **Network Response (`401 Unauthorized`):**
  ```json
  {
    "statusCode": 401,
    "code": "AUTH_GOOGLE_INVALID",
    "error": "UNAUTHORIZED",
    "message": "Google ID Token không hợp lệ hoặc đã hết hạn.",
    "detail": "Google tokeninfo returned HTTP 400.",
    "path": "/api/auth/google"
  }
  ```

---

## 2. Lỗi #1 (P0 — Nguyên nhân trực tiếp): Đọc `process.env[name]` động làm toàn bộ biến `NEXT_PUBLIC_*` luôn `undefined` trên Client

### Vị trí lỗi
- `frontend/src/lib/env.ts` (dòng 1–16)

```ts
// CODE HIỆN TẠI (BỊ LỖI TRONG NEXT.JS CLIENT BUNDLE)
function required(name: string, fallback: string): string {
  const value = process.env[name]?.trim();
  return value && value.length > 0 ? value : fallback;
}

function optional(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value && value.length > 0 ? value : undefined;
}

export const env = {
  apiUrl: required("NEXT_PUBLIC_API_URL", "http://localhost:4000/api"),
  wsUrl: required("NEXT_PUBLIC_WS_URL", "http://localhost:4000/realtime"),
  appUrl: required("NEXT_PUBLIC_APP_URL", "http://localhost:3000"),
  googleClientId: optional("NEXT_PUBLIC_GOOGLE_CLIENT_ID"),
} as const;
```

### Nguyên nhân
- Next.js (Turbopack / Webpack) chỉ thực hiện static replacement cho biến `NEXT_PUBLIC_*` trên client bundle khi truy cập **tên thuộc tính tĩnh trực tiếp** (`process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID`).
- Truy cập động qua `process.env[name]` luôn trả về `undefined` trên trình duyệt.
- Hệ quả:
  1. `env.googleClientId` luôn là `undefined` → `PhoneOtpForm` bỏ qua Google Identity Services và gửi token giả `dev-google-<timestamp>`.
  2. Backend đã cấu hình `GOOGLE_CLIENT_ID` thật nên gọi `https://oauth2.googleapis.com/tokeninfo` và từ chối token giả với `401 AUTH_GOOGLE_INVALID`.
  3. **Ảnh hưởng lan tỏa khi deploy staging/prod:** `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WS_URL`, `NEXT_PUBLIC_APP_URL` cũng bị lỗi y hệt (luôn rơi về fallback `http://localhost:4000` / `http://localhost:3000`).

### Yêu cầu FE sửa
Đổi `frontend/src/lib/env.ts` sang truy cập tĩnh từng biến `process.env.NEXT_PUBLIC_*`:

```ts
function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

export const env = {
  apiUrl: clean(process.env.NEXT_PUBLIC_API_URL) ?? "http://localhost:4000/api",
  wsUrl: clean(process.env.NEXT_PUBLIC_WS_URL) ?? "http://localhost:4000/realtime",
  appUrl: clean(process.env.NEXT_PUBLIC_APP_URL) ?? "http://localhost:3000",
  googleClientId: clean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID),
} as const;
```

---

## 3. Lỗi #2 (P1 — Lỗi UX ngay sau khi sửa Lỗi #1): Dùng `google.accounts.id.prompt()` (One Tap) thay cho `renderButton()`

### Vị trí lỗi
- `frontend/src/components/molecules/phone-otp-form.tsx` (dòng 169–178)

```tsx
if (googleClientId && gisReady && window.google?.accounts?.id) {
  window.google.accounts.id.initialize({
    client_id: googleClientId,
    callback: (response) => {
      void completeGoogleLogin(response.credential);
    },
  });
  window.google.accounts.id.prompt();
  return;
}
```

### Nguyên nhân
1. `google.accounts.id.prompt()` là **Google One Tap**, không phải nút mở popup đăng nhập tin cậy theo click:
   - Nếu user tắt hộp thoại One Tap 1 lần, Google tự áp dụng **exponential cooldown** (2 giờ → 1 ngày → 1 tuần → 2 tuần) khiến các lần bấm nút sau **không hiện gì cả**.
   - Khi trình duyệt chặn third-party cookies / FedCM bị tắt, `prompt()` âm thầm skip (`isNotDisplayed()` / `isSkippedMoment()`) mà hiện không có callback báo lỗi cho user.
2. `initialize()` đang bị gọi lặp lại mỗi lần bấm nút thay vì gọi 1 lần trong `useEffect` khi `gisReady`.

### Yêu cầu FE sửa
- **Khuyến nghị (chuẩn Google Identity Services):**
  1. Gọi `window.google.accounts.id.initialize({ client_id: googleClientId, callback: ... })` **1 lần** trong `useEffect` khi `gisReady` và `googleClientId` sẵn sàng.
  2. Dùng **`window.google.accounts.id.renderButton(containerRef.current, { theme: "outline", size: "large", shape: "pill", width: ... })`** để hiển thị nút Google Sign-In chính thức (hoặc overlay nút GIS lên nút thiết kế sẵn khi `adultConfirmed === true`), vì `renderButton()` luôn mở popup chọn tài khoản Google và trả về `response.credential` (ID Token chuẩn cho `POST /api/auth/google`), không bị One Tap cooldown.
  3. Nếu vẫn giữ fallback gọi `prompt()`, cần truyền callback `(notification) => { if (notification.isNotDisplayed() || notification.isSkippedMoment()) toast.error(...) }` để không bị im lặng khi bị chặn.
- **Lưu ý header khi deploy:** Nếu FE cấu hình `Cross-Origin-Opener-Policy` trong `next.config.ts`, cần dùng `same-origin-allow-popups` để popup Google Sign-In có thể `postMessage` credential về lại tab chính.

---

## 4. Checklist xác minh sau khi FE sửa
- [x] **Đã fix P0** — `frontend/src/lib/env.ts` đọc tĩnh `process.env.NEXT_PUBLIC_*` (không còn `process.env[name]`).
- [x] **Đã fix P1** — `PhoneOtpForm` `initialize()` 1 lần + `renderButton()` (bỏ `prompt()` One Tap); fallback `(dev)` chỉ khi thiếu client ID.
- [x] **COOP** — `next.config.ts` set `Cross-Origin-Opener-Policy: same-origin-allow-popups` cho popup Google.
- [ ] Mở `http://localhost:3000/login`: Network tải thành công `https://accounts.google.com/gsi/client` (`200 OK`), nút hiển thị `Đăng nhập bằng Google` (không còn chữ `(dev)`).
- [ ] Bật cam kết 18+ → bấm đăng nhập Google → popup chọn tài khoản Google hiện lên → chọn tài khoản test (`hytruong.work@gmail.com`) → `POST /api/auth/google` nhận JWT ID Token thật (dạng `eyJ...`) và trả `201 Created`.
- [ ] Kiểm tra `env.apiUrl` / `env.wsUrl` / `env.appUrl` nhận đúng giá trị từ `.env.local` (không chỉ rơi về fallback `localhost`).

> **Lưu ý:** Restart `pnpm dev` sau khi sửa `env.ts` / `next.config.ts` để Turbopack nạp lại `NEXT_PUBLIC_*` và headers.

---

## 5. Yêu Cầu Bổ Sung Tính Năng Mới (P0 — Hard Gate): Bước Quét Khuôn Mặt Xác Thực Người Thật (`/kyc` & `/kyc/handoff/[token]`)

> **Trạng thái Backend:** **ĐÃ HOÀN TẤT** (`POST /api/auth/kyc-liveness/session`, `POST /api/auth/kyc-liveness/verify`, Hard Gate `403 AUTH_KYC_REQUIRED`, nâng cấp QR Handoff kèm `livenessSteps`). Xem chi tiết API contract tại [BE_UPDATES_FOR_FE.md](./BE_UPDATES_FOR_FE.md) §6 và Swagger `http://localhost:4000/api/docs`.

### Vấn đề hiện tại trên FE
1. Trên `/kyc`, Mobile hiện chỉ mở `<input type="file">` (cho phép chọn ảnh tĩnh có sẵn trong thư viện), còn Desktop chỉ có QR Handoff — **chưa có giao diện mở Camera trực tiếp với khung oval quét khuôn mặt xác thực người thật**.
2. Nút *"Xác nhận 18+ & Tiếp tục"* hiện cho phép bỏ qua bước quét mặt, nhưng Backend nay đã bật **Hard Gate**: mọi API bên trong app sẽ trả `403 AUTH_KYC_REQUIRED` nếu `user.isKycVerified === false`.

### Yêu cầu triển khai cho đội Frontend
1. **Cập nhật `AuthProvider` (`frontend/src/providers/auth-provider.tsx`):**
   - Bổ sung theo dõi `requiresFaceKyc = !user?.isKycVerified` (song song `requiresAgeVerification`).
   - Nếu `error.code === API_ERROR_CODES.AUTH_KYC_REQUIRED` hoặc `requiresAgeVerification || requiresFaceKyc`, điều hướng bắt buộc về `/kyc` cho tới khi hoàn tất cả 18+ lẫn quét khuôn mặt.
2. **Tạo component `FaceLivenessScanner` (dùng shadcn `Dialog` / `Card` / `Progress` / `Badge` / `Button` theo đúng `shadcn-reuse-first.md`):**
   - Hỗ trợ chạy trên **cả Desktop (Webcam) lẫn Mobile (Camera trước)** bằng `navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 960 } } })`.
   - Giao diện khung oval quét khuôn mặt (Blue Theme `#071124` + vòng scan `#38BDF8`), **KHÔNG cho chọn ảnh tĩnh từ thư viện** khi xác thực người thật.
   - Quy trình 3 bước khi user bấm **"Bắt đầu quét khuôn mặt"**:
     1. Gọi **`POST /api/auth/kyc-liveness/session`** → nhận `sessionId`, `steps` (2 bước ngẫu nhiên: Bước 1 chuyển động khuôn mặt `turn_left_right` / `blink_twice` / `smile_natural`, Bước 2 cử chỉ tay `thumbs_up` / `hold_glass` / `peace_sign` / `wave_hand`), `minFrames` (3), `minMotionScore` (0.15).
     2. Chạy vòng lặp phân tích frame từ `<video>` lên `<canvas>` ẩn (mỗi ~200ms):
        - Kiểm tra khuôn mặt nằm trong vùng oval (dùng `window.FaceDetector` nếu trình duyệt hỗ trợ, hoặc fallback kiểm tra độ sáng + mật độ vùng mặt trung tâm).
        - Tính `motionScore` (`0..1`) bằng sai khác pixel giữa các khung hình liên tiếp trong vùng oval (đảm bảo là người thật đang cử động, không phải ảnh in đứng yên).
        - Hướng dẫn user hoàn tất lần lượt **Bước 1 → Bước 2** (chạy progress `0% → 50% → 100%`), sau đó tự chụp 1 frame JPEG sắc nét từ `<video>` → upload lên **`POST /api/media/upload?purpose=kyc`** để lấy `selfieUrl`.
     3. Gọi **`POST /api/auth/kyc-liveness/verify`** với `{ sessionId, selfieUrl, completedSteps, capturedViaCamera: true, faceDetected: true, livenessFramesCount, motionScore, kycConsent: true, gpsConsent: true }` → lưu `accessToken`/`refreshToken` mới từ response → hiển thị badge **`KYC Đã xác thực ✓ (+15 Trust)`**.
   - Nếu máy tính Desktop không có Webcam / user từ chối quyền Camera → tự động gợi ý chuyển sang thẻ **QR Handoff sang điện thoại** ngay bên cạnh.
3. **Nâng cấp trang `/kyc/handoff/[token]`:**
   - Đọc `livenessSteps`, `minFrames`, `minMotionScore` từ `GET /api/auth/kyc-handoff/:token/public`.
   - Dùng chung `FaceLivenessScanner`: chụp ảnh live từ Camera Mobile → upload qua `POST /api/media/kyc-handoff/:token/upload` → gửi kèm object `liveness` vào `POST /api/auth/kyc-handoff/:token/complete`.
4. **Khóa nút vào app trên `/kyc` (Hard Gate UX — khớp `design-ux-ui/desktop/02-desktop-kyc-qr-handoff.png`):**
   - Disable nút CTA cuối trang và hiển thị trạng thái **`"Đang chờ quét khuôn mặt xác thực..."`** khi `!kycVerified`.
   - Sau khi `kycVerified === true` và đã điền đủ ngày sinh 18+ + Hồ sơ Thần Cồn → mở khóa nút **`"Lưu hồ sơ & Tiếp tục"`** gọi `POST /api/auth/verify-age-kyc` + `PATCH /api/profile/me` → vào `/lenden`.

### Checklist xác minh sau khi FE gắn UI quét mặt
- [x] **AuthProvider Hard Gate** — theo dõi `requiresFaceKyc` + `requiresOnboarding`; route `/kyc` khi `AGE_VERIFICATION_REQUIRED` hoặc `AUTH_KYC_REQUIRED`.
- [x] **`FaceLivenessScanner`** — `getUserMedia` oval + motionScore + `POST /auth/kyc-liveness/session|verify` (authenticated) / handoff upload (public).
- [x] **`/kyc`** — khóa CTA *"Đang chờ quét khuôn mặt xác thực..."* tới khi `kycVerified`; QR Handoff fallback khi không có webcam.
- [x] **`/kyc/handoff/[token]`** — đọc `livenessSteps` từ public info; quét live + gửi `liveness` trong `complete`.
- [x] **Login** — OTP/Google truyền `requiresFaceKyc` / `requiresOnboarding` → `/kyc` khi chưa xong Hard Gate.
- [ ] User mới đăng nhập OTP/Google bị giữ ở `/kyc`, không thể bấm vào `/lenden` hoặc `/discover` khi chưa quét mặt.
- [ ] Mở Camera trên Desktop/Mobile hiện khung oval + hướng dẫn 2 bước từ server; quét xong tự upload + gọi `POST /api/auth/kyc-liveness/verify` thành công (`201`), hiển thị `KYC Đã xác thực ✓`.
- [ ] Trường hợp không có webcam trên Desktop: quét QR bằng điện thoại → quét mặt trực tiếp trên `/kyc/handoff/[token]` → Desktop tự động cập nhật trạng thái đã xác thực.
- [ ] Sau khi quét mặt + điền ngày sinh 18+ + Hồ sơ Thần Cồn → vào `/lenden` và sử dụng đầy đủ mọi tính năng mà không bị `403 AUTH_KYC_REQUIRED`.


