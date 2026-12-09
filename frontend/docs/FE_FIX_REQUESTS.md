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

