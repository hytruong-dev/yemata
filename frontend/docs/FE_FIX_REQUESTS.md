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

## 5. Yêu Cầu Bổ Sung Tính Năng Mới (P0 — Hybrid Face KYC): Quét Khuôn Mặt 1 Lần + Re-Verify Theo Rủi Ro + Check-in Tối Nay

> **Trạng thái Backend:** **ĐÃ HOÀN TẤT (2026-12-10)** — Mô hình **Hybrid Face KYC** (cho xem giao diện/hồ sơ bình thường, chỉ chặn `403 AUTH_KYC_REQUIRED` / `403 KYC_REVERIFY_REQUIRED` khi bật Lên Đèn, Quẹt, Ghép bàn, Chat; hỗ trợ thêm tùy chọn `"Chụp check-in tối nay"` gắn huy hiệu `"Vừa xác thực tối nay ✓"`).  
> **Đặc tả đầy đủ từng trường hợp quét mặt, kỹ thuật Camera Liveness & sơ đồ luồng hoạt động:** 👉 Xem tại [**FACE_KYC_FLOW_FOR_FE.md**](./FACE_KYC_FLOW_FOR_FE.md) (và API contract tại [BE_UPDATES_FOR_FE.md](./BE_UPDATES_FOR_FE.md) §6, Swagger `http://localhost:4000/api/docs`).

### Vấn đề hiện tại trên FE
1. Trên `/kyc`, Mobile hiện chỉ mở `<input type="file">` (chọn ảnh tĩnh từ thư viện), còn Desktop chỉ có QR Handoff — **chưa có giao diện mở Camera trực tiếp với khung oval quét khuôn mặt xác thực người thật**.
2. Khi API trả `403 AUTH_KYC_REQUIRED` hoặc `403 KYC_REVERIFY_REQUIRED`, FE hiện chỉ hiện toast lỗi đỏ thay vì mở modal/chuyển sang màn quét khuôn mặt.

### Yêu cầu triển khai cho đội Frontend
1. **Xử lý trạng thái Hybrid KYC ở `AuthProvider` & các màn tương tác:**
   - Đọc `requiresFaceKyc`, `kycReverifyRequired`, `kycReverifyReason` từ `GET /api/profile/me` và response Login.
   - User đã 18+ nhưng chưa KYC **vẫn vào xem giao diện/hồ sơ bình thường** (không bị redirect gắt hay spam toast lỗi đỏ).
   - Khi user bấm **Lên Đèn / Quẹt / Tạo bàn / Xin ghép bàn / Gửi tin nhắn** mà `requiresFaceKyc === true` hoặc gặp `403 AUTH_KYC_REQUIRED` / `403 KYC_REVERIFY_REQUIRED` → mở ngay modal **Quét khuôn mặt xác thực người thật** (hiển thị lý do nếu là re-verify: đổi avatar, thiết bị mới, quá 14 ngày, Trust < 80, hoặc kiểm tra an toàn).
   - *(Tùy chọn gửi header `X-Device-Id` lưu trong `localStorage` ở mọi request đăng nhập OTP/Google để nhận diện thiết bị ổn định hơn User-Agent.)*
2. **Tạo component `FaceLivenessScanner` (dùng shadcn `Dialog` / `Card` / `Progress` / `Badge` / `Button` theo `shadcn-reuse-first.md`):**
   - Hỗ trợ chạy trên **cả Desktop (Webcam) lẫn Mobile (Camera trước)** bằng `navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 960 } } })`.
   - Giao diện khung oval quét khuôn mặt (Blue Theme `#071124` + vòng scan `#38BDF8`), **KHÔNG cho chọn ảnh tĩnh từ thư viện** khi xác thực người thật.
   - Quy trình 3 bước khi user bấm **"Bắt đầu quét khuôn mặt"**:
     1. Gọi **`POST /api/auth/kyc-liveness/session`** → nhận `sessionId`, `steps` (2 bước ngẫu nhiên: chuyển động khuôn mặt + cử chỉ tay), `minFrames` (3), `minMotionScore` (0.15).
     2. Chạy vòng lặp phân tích frame từ `<video>` lên `<canvas>` ẩn (~200ms/lần) để xác nhận có khuôn mặt + `motionScore >= 0.15` → tự chụp frame JPEG sắc nét từ `<video>` → upload lên **`POST /api/media/upload?purpose=kyc`**.
     3. Gọi **`POST /api/auth/kyc-liveness/verify`** với `{ sessionId, selfieUrl, completedSteps, capturedViaCamera: true, faceDetected: true, livenessFramesCount, motionScore, kycConsent: true, gpsConsent: true }` → lưu token mới & `refreshProfile()` → hiển thị badge **`KYC Đã xác thực ✓`** và cho tiếp tục thao tác 1 chạm!
   - Nếu máy tính Desktop không có Webcam / bị từ chối quyền Camera → hiện nút chuyển sang thẻ **QR Handoff sang điện thoại** ngay trong cùng modal.
3. **Nâng cấp trang `/kyc/handoff/[token]`:**
   - Đọc `livenessSteps`, `minFrames`, `minMotionScore` từ `GET /api/auth/kyc-handoff/:token/public`, dùng chung `FaceLivenessScanner` và gửi kèm object `liveness` vào `POST /api/auth/kyc-handoff/:token/complete`.
4. **Thêm tùy chọn `"Chụp check-in tối nay (+Live Badge)"` trên màn Lên Đèn (`/lenden`) & hiển thị huy hiệu trên `/discover` + `/radar`:**
   - Trên màn **Lên Đèn**, bật đèn bình thường vẫn **1 chạm lên ngay** (không bắt chụp ảnh).
   - Thêm 1 nút phụ không bắt buộc: **"Chụp check-in tối nay (+Huy hiệu)"** → chụp nhanh 1 ảnh → upload `POST /api/media/upload?purpose=kyc` → gửi `tonightSelfieUrl` vào `POST /api/sessions/live`.
   - Trên thẻ Discovery (`/discover`) và Pin Radar (`/radar`), nếu `card.isVerifiedTonight === true`, hiển thị huy hiệu **`card.liveBadgeLabel`** (`"Vừa xác thực tối nay ✓"`) bên cạnh tích xanh `KYC ✓`.

### Checklist xác minh sau khi FE triển khai (Đã xong phần Liveness ở PR #13 + bổ sung Hybrid)
- [x] **AuthProvider Hard Gate (PR #13)** — theo dõi `requiresFaceKyc` + `requiresOnboarding`; route `/kyc` khi `AGE_VERIFICATION_REQUIRED` hoặc `AUTH_KYC_REQUIRED`.
- [x] **`FaceLivenessScanner` (PR #13)** — `getUserMedia` oval + `motionScore` + `POST /auth/kyc-liveness/session|verify` (authenticated) / handoff upload (public).
- [x] **`/kyc` (PR #13)** — khóa CTA *"Đang chờ quét khuôn mặt xác thực..."* tới khi `kycVerified`; QR Handoff fallback khi không có webcam.
- [x] **`/kyc/handoff/[token]` (PR #13)** — đọc `livenessSteps` từ public info; quét live + gửi `liveness` trong `complete`.
- [x] **Login (PR #13)** — OTP/Google truyền `requiresFaceKyc` / `requiresOnboarding` → `/kyc` khi chưa xong Hard Gate.
- [ ] **Hybrid UX**: User đã 18+ nhưng chưa KYC vào xem `/discover`, `/lenden`, `/tables` **không bị spam toast lỗi đỏ**; khi bấm bật Lên Đèn / Quẹt / Tạo bàn / Gửi chat thì mở ngay modal `FaceLivenessScanner`.
- [ ] **Lên Đèn 1 chạm**: User đã KYC & không có cờ rủi ro bật Lên Đèn bình thường chỉ **1 chạm** (không bị bắt quét lại).
- [ ] **Risk-Based Re-verify**: Khi user đổi avatar (`PATCH /profile/me`) hoặc đăng nhập thiết bị mới / quá 14 ngày / Trust `< 80`, lần bật Lên Đèn tiếp theo BE trả `403 KYC_REVERIFY_REQUIRED` và FE hiện modal quét nhanh lại kèm lý do; quét xong mở khóa ngay.
- [ ] **Check-in tối nay (+Live Badge)**: Bật Lên Đèn kèm tùy chọn `"Chụp check-in tối nay"` (`tonightSelfieUrl`) → thẻ trên `/discover` & `/radar` hiển thị huy hiệu **`Vừa xác thực tối nay ✓`**.


