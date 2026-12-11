# YÊMATA — Yêu Cầu Cập Nhật Phía Frontend Sau Nâng Cấp Face KYC v2 (Đã Đồng Bộ Với PR #15)

> **Cập nhật:** 2026-12-10 *(Đã rebase lên `main` sau PR #15 `ee4bfab` của FE)*  
> **Đối tượng:** Đội Frontend (`frontend/`)  
> **Tài liệu liên quan:**
> - Đặc tả luồng & kỹ thuật chi tiết: [FACE_KYC_FLOW_FOR_FE.md](./FACE_KYC_FLOW_FOR_FE.md)
> - Nhật ký thay đổi BE: [BE_UPDATES_FOR_FE.md](./BE_UPDATES_FOR_FE.md)
> - Swagger OpenAPI trực tiếp: `http://localhost:4000/api/docs`

---

## 1. Đối Soát Nhanh: Việc Đã Xong (PR #15 + Rebase KYC v2) vs Việc Còn Lại

### Đã hoàn tất 100% sau khi gộp PR #15 (`Bullsss_Dev`) + KYC v2 (`fix/QuangHy`)
- ✅ **Hybrid Face KYC v1 (từ PR #15):** `X-Device-Id` (`device-id.ts` + `client.ts`), `FaceKycGateProvider` (Modal toàn cục bắt `AUTH_KYC_REQUIRED` / `KYC_REVERIFY_REQUIRED`), `AuthProvider` soft-gate, nút *"Chụp check-in tối nay"* trên `/lenden`, huy hiệu **`Vừa xác thực tối nay ✓`** trên `/discover` & `/radar`, và tự tạo phiên mới khi `KYC_LIVENESS_SESSION_EXPIRED`.
- ✅ **Face Liveness v2 + 1:1 Face Biometrics (từ nhánh này):**
  - MediaPipe `FaceLandmarker` + `GestureRecognizer` tự host tại `frontend/public/mediapipe/` + `src/lib/liveness/mediapipe-liveness.ts`.
  - `face-liveness-scanner.tsx`: viền đỏ (`border-red-500`) ngay khi sai cử chỉ/vị trí/nhiều mặt, bước căn thẳng mặt cuối, hiển thị độ khớp `faceMatch` và thẻ lỗi đỏ `KYC_FACE_MISMATCH`.
  - `error-codes.ts`, `types.ts`, `kyc-messages.ts`, `auth.ts`: đã bổ sung sẵn toàn bộ mã lỗi `KYC_FACE_*`, lý do `face_mismatch` / `face_enrollment_required`, `FaceMatchResult`, `KycFaceStatusResponse`, và `authApi.getKycFaceStatus()`.
  - `kyc-profile-view.tsx` & `app/kyc/handoff/[token]/page.tsx`: đã hỗ trợ `faceMatch`, nút *"Quét đối chiếu lại"*, và reset ảnh để quét lại nếu sai người.

### Chỉ còn 4 hạng mục nhỏ phía FE cần làm nốt cho KYC v2

| ID | Mức độ | File FE cần sửa | Tóm tắt việc cần làm |
| :--- | :---: | :--- | :--- |
| **V2-1** | **P1** | `src/components/organisms/settings-view.tsx` | Gọi `authApi.getKycFaceStatus()` hiển thị thẻ **Minh bạch sinh trắc khuôn mặt 1:1** (ngày đăng ký mẫu gốc, ngưỡng `%`, số lần lệch, lịch sử 20 lần đối chiếu gần nhất). |
| **V2-2** | **P1** | `src/components/organisms/len-den-home-view.tsx`, `src/lib/capture-tonight-selfie.ts` | Khi *"Chụp check-in tối nay"* trả `403 KYC_FACE_MISMATCH` hoặc `400 KYC_FACE_LOW_QUALITY`, hiển thị cảnh báo đỏ rõ `similarity%` & `mismatchCount/3`; nếu trả `403 KYC_FACE_NOT_ENROLLED` thì gọi `ensureFaceKyc()`. Nên thêm preview ngắn giúp user nhìn thẳng khi chụp check-in. |
| **V2-3** | **P2** | `src/providers/auth-provider.tsx`, `src/components/organisms/kyc-profile-view.tsx` | Truyền thêm `kycFaceEnrolled` & `kycFaceEnrolledAt` vào `setUser` trong `auth-provider.tsx`, và bỏ truyền `kycSelfieUrl` thừa vào `authApi.verifyAgeKyc()` trong `kyc-profile-view.tsx` (BE v2 đã khóa bypass). |
| **V2-4** | **P2** | `next.config.ts`, `src/providers/face-kyc-gate-provider.tsx` | Bật header `Cache-Control: public, max-age=31536000, immutable` cho `/mediapipe/:path*` để mobile chỉ tải 2 model AI 1 lần duy nhất; tùy chọn hiện thêm lý do từ `kyc-messages.ts` và cập nhật state ngay nếu user đổi `avatarUrl`. |

---

## 2. Chi Tiết 4 Hạng Mục Còn Lại

### V2-1 (P1): Thẻ Minh Bạch Sinh Trắc & Lịch Sử Đối Chiếu 1:1 trong Cài Đặt

- **File:** `frontend/src/components/organisms/settings-view.tsx`
- **API đã có sẵn:** `authApi.getKycFaceStatus()` → `GET /api/auth/kyc-face/status` (kiểu `KycFaceStatusResponse` trong `src/lib/api/types.ts`).
- **Yêu cầu UI (dùng `Card`, `Badge`, `Button` từ `@/components/ui/`):**
  - Hiển thị trạng thái: `faceEnrolled ? "Đã đăng ký khuôn mặt gốc" : "Chưa đăng ký"` kèm `faceEnrolledAt`.
  - Hiển thị ngưỡng khớp 1:1: **`≥ {matchThresholdPercent}%`** (`distance ≤ {matchThresholdDistance}`) và số lần lệch gần đây **`{mismatchCount}/{maxMismatchesBeforeLock}`**.
  - Nếu `kycReverifyRequired === true`: hiện cảnh báo kèm nút **"Quét khuôn mặt xác thực lại"** gọi `openKycModal` / `ensureFaceKyc()`.
  - Hiển thị danh sách `recentVerifications` (tối đa 20 lần gần nhất):
    - `purpose`: `kyc_liveness` (*Quét KYC*), `kyc_handoff` (*QR Điện thoại*), `tonight_checkin` (*Check-in tối nay*).
    - `outcome`: `enrolled` (*Đăng ký gốc — 100%*), `matched` (*Khớp — XX%* — xanh lá), `mismatch` (*Không khớp — XX%* — đỏ), `rejected` (*Ảnh chưa đạt* — vàng).
    - `createdAt` định dạng `vi-VN`.
  - Chú thích NĐ 13/2023/NĐ-CP: *"Vector sinh trắc chỉ lưu nội bộ trên máy chủ YÊMATA, không chia sẻ bên thứ ba và tự xóa vĩnh viễn khi xóa tài khoản."*

---

### V2-2 (P1): Xử Lý Kết Quả Đối Chiếu 1:1 Cho Nút `"Chụp check-in tối nay"`

- **File:** `frontend/src/components/organisms/len-den-home-view.tsx` (dòng 64–89) & `frontend/src/lib/capture-tonight-selfie.ts`
- **Bối cảnh BE v2:** `POST /api/sessions/live` khi có `tonightSelfieUrl` sẽ tự động đối chiếu 1:1 khuôn mặt trong ảnh check-in với khuôn mặt gốc đã đăng ký:
  - Nếu **chính chủ** → trả `201` kèm `isVerifiedTonight: true`, `liveBadgeLabel: "Vừa xác thực tối nay ✓"`, `faceMatch: { status: "matched", similarity: ... }`.
  - Nếu **người khác chụp hộ** → trả **`403 KYC_FACE_MISMATCH`** kèm `body.faceMatch` (`similarity`, `threshold`, `mismatchCount`).
  - Nếu **ảnh mờ / quay nghiêng / nhiều mặt** → trả **`400 KYC_FACE_NOT_DETECTED` | `KYC_FACE_MULTIPLE` | `KYC_FACE_LOW_QUALITY`**.
  - Nếu **chưa có mẫu gốc** → trả **`403 KYC_FACE_NOT_ENROLLED`**.
- **Yêu cầu cập nhật trong `handleTonightCheckIn()`:**
  1. Nếu lỗi là `API_ERROR_CODES.KYC_FACE_NOT_ENROLLED` hoặc `isFaceKycGateError(error)` → gọi `await ensureFaceKyc()`.
  2. Nếu lỗi là `API_ERROR_CODES.KYC_FACE_MISMATCH` → hiển thị thông báo đỏ nổi bật (kèm `faceMatch.similarity%` và số lần thử còn lại), **và gọi `refreshProfile()`** phòng trường hợp lệch đủ 3 lần bị khóa `face_mismatch`.
  3. Trong `capture-tonight-selfie.ts`: hiện tại chụp ngầm không có khung preview dễ làm ảnh tối/quay nghiêng bị BE báo `KYC_FACE_LOW_QUALITY` — khuyến nghị mở 1 dialog preview camera nhỏ (1–2 giây) có nút **"Chụp ngay"** để user căn thẳng mặt trước khi bấm chụp.

---

### V2-3 (P2): Đồng Bộ `kycFaceEnrolled` & Dọn Payload `/verify-age-kyc`

1. **`frontend/src/providers/auth-provider.tsx` (dòng 94–108):**
   - Bổ sung 2 field vào `setUser({...})` trong `refreshProfile()`:
     ```ts
     kycFaceEnrolled: me.kycFaceEnrolled,
     kycFaceEnrolledAt: me.kycFaceEnrolledAt ?? null,
     ```
2. **`frontend/src/components/organisms/kyc-profile-view.tsx` (dòng 120–128):**
   - Bỏ dòng `kycSelfieUrl: selfieUrl || undefined` trong `authApi.verifyAgeKyc(...)` vì BE v2 đã đóng lỗ hổng cấp KYC từ `/verify-age-kyc` (chỉ còn giữ chức năng xác nhận ngày sinh 18+ & đồng ý GPS).

---

### V2-4 (P2): Cache Bất Biến Cho Model AI MediaPipe Trên Mobile

- **File:** `frontend/next.config.ts`
- **Lý do:** Thư mục `frontend/public/mediapipe/` chứa 2 file model AI (`face_landmarker.task` ~3.8 MB, `gesture_recognizer.task` ~8.4 MB) + WASM. Thêm header cache bất biến để trình duyệt điện thoại chỉ tải **1 lần duy nhất**:

```ts
{
  source: "/mediapipe/:path*",
  headers: [
    {
      key: "Cache-Control",
      value: "public, max-age=31536000, immutable",
    },
  ],
}
```

---

## 3. Checklist Nghiệm Thu Cuối (4 Hạng Mục V2)

- [x] Màn `/settings` gọi `GET /api/auth/kyc-face/status` hiển thị trạng thái mẫu gốc, ngưỡng `%`, số lần lệch và lịch sử đối chiếu 1:1.
- [x] Nút *"Chụp check-in tối nay"* trên `/lenden` báo rõ khi lệch khuôn mặt (`KYC_FACE_MISMATCH`), tự mở quét KYC khi `KYC_FACE_NOT_ENROLLED`, và có preview giúp user nhìn thẳng.
- [x] `auth-provider.tsx` giữ đủ `kycFaceEnrolled` / `kycFaceEnrolledAt`; `kyc-profile-view.tsx` không gửi `kycSelfieUrl` vào `/verify-age-kyc`.
- [x] `next.config.ts` có `Cache-Control: immutable` cho `/mediapipe/:path*`.
- [x] `pnpm --dir frontend exec tsc --noEmit` đạt 0 lỗi (build nên chạy lại khi nghiệm thu).

