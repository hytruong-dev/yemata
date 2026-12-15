# YÊMATA — Báo Cáo Kiểm Tra Toàn Diện Luồng Auth & Onboarding (OTP / Google / KYC / Profile)

> **Ngày cập nhật:** 2026-12-15  
> **Phạm vi:** Rà soát end-to-end luồng **Đăng ký / Đăng nhập (OTP & Google)** → **Xác nhận 18+ & Hồ sơ Thần Cồn (`/kyc`)** → **Face KYC Liveness** → **Refresh Token** giữa **Backend (`backend/`)** và **Frontend (`frontend/src/`)**.  
> **Quy tắc bàn giao:** Toàn bộ lỗi/thiếu sót ở **Backend** đã được **fix trực tiếp trong code BE**. Toàn bộ lỗi/thiếu sót ở **Frontend** được **liệt kê chi tiết bên dưới để đội FE xử lý** (Backend không sửa trực tiếp file trong `frontend/src/`).  
> **Swagger UI:** `http://localhost:4000/api/docs`

---

## 1. Tóm Tắt Các Điểm Backend Đã Bổ Sung & Fix Trực Tiếp

Các thay đổi bên dưới giữ **100% tương thích ngược (backwards-compatible)** với toàn bộ contract cũ và E2E tests:

| Hạng mục Backend | Chi tiết thay đổi | File liên quan |
| :--- | :--- | :--- |
| **1. Đồng bộ trạng thái hoàn thiện Hồ sơ Thần Cồn (`isProfileCompleted`, `requiresProfileSetup`)** | Bổ sung hàm `hasCompletedOnboardingProfile()` và trả thêm 2 field **`isProfileCompleted: boolean`** & **`requiresProfileSetup: boolean`** trên:<br>- `POST /api/auth/otp/verify`<br>- `POST /api/auth/google`<br>- `POST /api/auth/verify-age-kyc`<br>- `POST /api/auth/kyc-liveness/verify`<br>- `GET /api/auth/kyc-handoff/:token/status` & `complete`<br>- `POST /api/auth/refresh` (trong `user`)<br>- `GET /api/profile/me` & `PATCH /api/profile/me`<br>- `sanitizeUser()` & toàn bộ Swagger DTOs (`AuthUserSummaryDto`, `AuthTokensResponseDto`, `VerifyAgeKycResponseDto`, `KycLivenessVerifyResponseDto`, `UserProfileResponseDto`). | [kyc-risk.util.ts](../../backend/apps/api/src/common/utils/kyc-risk.util.ts), [auth.service.ts](../../backend/apps/api/src/modules/auth/auth.service.ts), [profile.service.ts](../../backend/apps/api/src/modules/profile/profile.service.ts), [auth-swagger.dto.ts](../../backend/apps/api/src/common/swagger/auth-swagger.dto.ts), [common-swagger.dto.ts](../../backend/apps/api/src/common/swagger/common-swagger.dto.ts), [core-swagger.dto.ts](../../backend/apps/api/src/common/swagger/core-swagger.dto.ts) |
| **2. Cho phép lưu Hồ sơ Thần Cồn atomic trong `POST /api/auth/verify-age-kyc`** | `VerifyAgeKycSchema` nhận thêm optional **`drinkingCapacity`**, **`favDrinks`**, **`favFoods`**, **`styleTags`** (giữ nguyên toàn bộ rule validate giống `UpdateProfileSchema`). FE có thể gửi 1 request duy nhất vừa xác nhận 18+ vừa lưu Hồ sơ Thần Cồn (hoặc vẫn gọi tách `PATCH /api/profile/me` như cũ). | [schemas.ts](../../backend/packages/shared/src/schemas.ts), [auth.service.ts](../../backend/apps/api/src/modules/auth/auth.service.ts) |
| **3. Backfill `google_id` khi trùng email** | Trong `loginWithGoogle()`, nếu tìm thấy user cũ qua `email` mà cột `google_id` đang `NULL`, BE tự động cập nhật `google_id = COALESCE(google_id, $2)`. | [auth.service.ts](../../backend/apps/api/src/modules/auth/auth.service.ts) |
| **4. Cookie Fallback cho `POST /api/auth/refresh`** | Giống `POST /api/auth/logout`, endpoint `POST /api/auth/refresh` giờ cho phép body `{}` (hoặc thiếu `refreshToken`) và tự fallback đọc từ **HttpOnly Cookie `refresh_token`** (`OptionalRefreshTokenSchema`). Nếu thiếu cả 2 hoặc `< 20` ký tự → `401 AUTH_REFRESH_TOKEN_INVALID`. | [schemas.ts](../../backend/packages/shared/src/schemas.ts), [auth.controller.ts](../../backend/apps/api/src/modules/auth/auth.controller.ts) |
| **5. Sửa mô tả Swagger sai ở `/api/auth/verify-age-kyc`** | Bỏ câu mô tả cũ sai lệch về `kycSelfieUrl` cấp tích xanh trên `/verify-age-kyc`; ghi rõ Face KYC bắt buộc qua `/api/auth/kyc-liveness/verify` hoặc `/api/auth/kyc-handoff/:token/complete`, đồng thời bổ sung enum `'face_mismatch'`, `'face_enrollment_required'` vào `kycReverifyReason` trên `AuthUserSummaryDto` & `UserProfileResponseDto`. | [auth.controller.ts](../../backend/apps/api/src/modules/auth/auth.controller.ts), [common-swagger.dto.ts](../../backend/apps/api/src/common/swagger/common-swagger.dto.ts), [core-swagger.dto.ts](../../backend/apps/api/src/common/swagger/core-swagger.dto.ts) |

> **Quy ước `isProfileCompleted` từ Backend:**  
> `isProfileCompleted = true` khi thỏa cả 4 điều kiện:
> 1. `displayName` không rỗng (`>= 2` ký tự) và **không phải tên placeholder OTP `Yemata_XXXX`** (`/^Yemata_\d{4}$/i`).
> 2. `birthDate` đã xác thực 18+ (không phải placeholder `2099-01-01`).
> 3. `favDrinks.length >= 1`.
> 4. `styleTags.length >= 1`.

---

## 2. Toàn Bộ Lỗi & Case Bị Miss Ở Frontend Cần Sửa

### [P0 — Nghiêm trọng] 1. Luồng điều hướng sau OTP / Google bỏ qua Onboarding & Face KYC khi `requiresAgeVerification === false`

- **Hiện trạng ở FE:**
  1. Trong [login-age-gate-view.tsx](../src/components/organisms/login-age-gate-view.tsx#L29-L31):
     ```ts
     onSuccess: ({ requiresAgeVerification }) => {
       router.push(requiresAgeVerification ? "/kyc" : "/discover");
     }
     ```
     Callback `onSuccess` **chỉ kiểm tra `requiresAgeVerification`**, bỏ qua hoàn toàn **`requiresOnboarding`**, **`requiresFaceKyc`**, **`requiresProfileSetup`** và **`isProfileCompleted`**!
  2. Trong [auth-provider.tsx](../src/providers/auth-provider.tsx#L270-L303):
     - Dòng `296–302`:
       ```ts
       if (status === "authenticated" && !requiresAgeVerification && pathname === "/login") {
         router.replace("/discover");
         return;
       }
       ```
     - Đây là **race condition**: ngay cả khi `onSuccess` sửa sang `router.push("/kyc")`, nếu user đã qua bước 18+ (`requiresAgeVerification === false`) nhưng vẫn thiếu Face KYC (`requiresFaceKyc === true`) hoặc chưa hoàn thiện Hồ sơ Thần Cồn (`requiresProfileSetup === true`), `useEffect` ở `AuthProvider` sẽ ép `router.replace("/discover")` đè mất `/kyc`!
- **Các case thực tế bị lỗi từ 2 chỗ trên:**
  - **Case A (OTP / Google user thoát ngang giữa onboarding):** User mới tạo nick OTP (`birth_date = 2099-01-01`, `display_name = Yemata_8740`) → vừa qua Face KYC hoặc vừa nhập DOB `18+` xong nhưng chưa hoàn tất Hồ sơ Thần Cồn / hoặc chưa quét mặt (`requiresFaceKyc === true`), sau đó reload hoặc đăng nhập lại → `requiresAgeVerification = false` → FE đẩy thẳng vào `/discover` bỏ qua màn onboarding!
  - **Case B (Tài khoản cần Re-verify khuôn mặt theo rủi ro):** User cũ đã `18+` nhưng đổi thiết bị (`new_device`), đổi avatar (`avatar_changed`), >14 ngày không hoạt động (`inactivity_14d`), Trust Score `< 80`, hoặc chưa từng enroll biometric (`face_enrollment_required`) → BE trả `requiresAgeVerification: false`, `requiresFaceKyc: true`, `kycReverifyRequired: true` → FE vẫn đẩy vào `/discover` thay vì `/kyc` (nơi hiện lỗi toast đỏ hàng loạt như ảnh chụp màn hình trước đây).
  - **Case C (OTP vs Google bị lệch tên & hồ sơ mặc định):**
    - Google login gán sẵn `display_name` từ Google (`"Quang Hy"`), còn OTP signup tạo tên tạm `"Yemata_8740"`.
    - Cả hai đều chưa có `favDrinks` & `styleTags` → BE giờ đã trả **`requiresProfileSetup: true`** (`isProfileCompleted: false`) thống nhất cho cả OTP lẫn Google.
- **Cách sửa chuẩn cho FE:**
  1. Cập nhật type `AuthUser`, `AuthTokensResponse`, `UserProfile` trong [types.ts](../src/lib/api/types.ts) và `authUserFromAccessToken` / `refreshProfile` trong [auth-provider.tsx](../src/providers/auth-provider.tsx) để lưu `isProfileCompleted` & `requiresProfileSetup`.
  2. Chuẩn hóa điều kiện cần onboarding tại 1 helper chung (ví dụ `needsOnboarding(user)`):
     ```ts
     const needsOnboarding =
       requiresAgeVerification || requiresFaceKyc || requiresProfileSetup;
     ```
  3. Trong [login-age-gate-view.tsx](../src/components/organisms/login-age-gate-view.tsx#L29-L31):
     ```ts
     onSuccess: ({ requiresAgeVerification, requiresFaceKyc, requiresProfileSetup, requiresOnboarding }) => {
       const goKyc =
         requiresOnboarding ||
         requiresAgeVerification ||
         requiresFaceKyc ||
         requiresProfileSetup;
       router.push(goKyc ? "/kyc" : "/discover");
     }
     ```
  4. Trong [auth-provider.tsx](../src/providers/auth-provider.tsx#L270-L303): chỉ `router.replace("/discover")` khi `!requiresAgeVerification && !requiresFaceKyc && !requiresProfileSetup` (và khi đang ở `/discover`, `/radar`, `/tables`, `/chat`, nếu `!isOnboardingDone` thì điều hướng về `/kyc` kèm lý do `kycReverifyReason` nếu có).

---

### [P0 — Nghiêm trọng] 2. Màn `/kyc` (`KycProfileView`) không Pre-fill dữ liệu cũ, mất tên/ngày sinh & tự Logout không hỏi trước

- **Hiện trạng ở FE (`frontend/src/components/organisms/kyc-profile-view.tsx` & `drinker-profile-card.tsx`):**
  1. **Không truyền props pre-fill vào `<DrinkerProfileCard />` ([kyc-profile-view.tsx#L309](../src/components/organisms/kyc-profile-view.tsx#L309)):**
     - Component `DrinkerProfileCard` đã có `initialDisplayName`, `initialBirthDate`, nhưng `KycProfileView` **không truyền gì cả**, khiến mọi field (`Tên hiển thị`, `Ngày sinh`, `Đồ uống`, `Độ chịu cồn`, `Tâm trạng`) luôn trắng tinh kể cả khi user đã login Google (đã có `displayName`) hoặc quay lại `/kyc` để làm Face Re-verify!
     - Lưu ý với user đăng ký OTP mới: BE tạo `display_name = "Yemata_XXXX"`. Nếu `displayName` khớp `/^Yemata_\d{4}$/i`, FE **nên để trống ô nhập tên (hoặc dùng làm placeholder)** để nhắc user đặt tên thật thay vì giữ nguyên `"Yemata_8740"`.
  2. **Bấm nút Back ở góc trên `/kyc` tự ý `logout()` không cảnh báo ([kyc-profile-view.tsx#L64-L75](../src/components/organisms/kyc-profile-view.tsx#L64-L75)):**
     - Nếu `requiresAgeVerification === true`, bấm Back gọi thẳng `await logout()` làm mất phiên đăng nhập mà không có dialog xác nhận `"Bạn muốn thoát và quay lại màn đăng nhập?"`.
  3. **Gọi 2 API tuần tự & hardcode điều hướng sang `/lenden` ([kyc-profile-view.tsx#L107-L164](../src/components/organisms/kyc-profile-view.tsx#L107-L164)):**
     - `handleSave()` đang gọi `verifyAgeKyc` rồi mới gọi `profileApi.update`. Hiện tại BE đã cho phép gửi luôn `drinkingCapacity`, `favDrinks`, `favFoods`, `styleTags` vào `POST /api/auth/verify-age-kyc` trong 1 request atomic (tránh trường hợp call 1 thành công mà call 2 rớt mạng làm user bị kẹt nửa vời).
     - Sau khi lưu xong luôn đẩy sang `/lenden` dù user có thể chưa quét xong Face KYC hoặc chỉ đang re-verify từ trang khác. FE nên kiểm tra nếu vẫn `requiresFaceKyc` thì giữ ở bước Face KYC / cuộn tới card Face KYC trên `/kyc`.

---

### [P0 — Nghiêm trọng] 3. Bộ đếm OTP 5 phút đang khóa nút "Gửi lại mã" VÀ nút "Tiếp tục" (khi quay lại sửa SĐT)

- **Hiện trạng ở FE:**
  - [use-login-auth.ts#L221](../src/hooks/use-login-auth.ts#L221): gán `secondsLeft = res.expiresInSeconds || 300` (**300 giây = 5 phút**).
  - [login-otp-step.tsx#L42](../src/components/molecules/login-otp-step.tsx#L42): `canResend = secondsLeft <= 0 && !sending` → khóa nút **"Gửi lại mã"** suốt 5 phút dù BE cho phép gửi lại sau **60 giây** (`res.resendAfterSeconds`).
  - [login-age-gate-view.tsx#L93](../src/components/organisms/login-age-gate-view.tsx#L93): truyền `canResend={auth.secondsLeft <= 0}` xuống `LoginPhoneStep`, khiến nếu user gõ nhầm SĐT rồi bấm **Quay lại**, nút **"Tiếp tục"** bị khóa 5 phút luôn!
  - Ngoài ra khi gửi SMS thật (`!res.devOtp`), FE chưa gọi `setOtp("")` nên dễ dính mã OTP cũ nếu gửi lại.
- **Cách sửa cho FE:**
  1. Tách `resendSecondsLeft` (khởi tạo từ `res.resendAfterSeconds ?? 0`) riêng khỏi `secondsLeft` (`res.expiresInSeconds`, chỉ dùng hiển thị *"Mã hết hạn sau MM:SS"*).
  2. Trên `LoginPhoneStep`, truyền `canResend={!auth.sending}` (BE tự kiểm soát cooldown 60s theo SĐT bằng HTTP `429`).
  3. Hiển thị thông báo thân thiện cho các mã lỗi mới từ BE:
     - `429 THROTTLE_RATE_LIMITED`: *"Vui lòng chờ trước khi yêu cầu gửi lại mã mới."*
     - `401 AUTH_OTP_INVALID`: Nếu nhập sai 5 lần BE hủy OTP và yêu cầu bấm **"Gửi lại mã"**.
     - `503 SERVICE_UNAVAILABLE`: Cổng gửi SMS tạm bận.

*(Chi tiết contract OTP xem thêm tại [FE_NEXT_STEPS.md](./FE_NEXT_STEPS.md).)*

---

### [P1 — UX & Edge Case] 4. Nút "Đã có tài khoản? Đăng nhập" trên màn Welcome vẫn chặn nếu chưa tick Checkbox 18+

- **Hiện trạng ở FE (`frontend/src/components/molecules/login-welcome-step.tsx#L211-L221`, `login-age-gate-view.tsx#L34-L37`):**
  - Dù user bấm **"Đã có tài khoản? Đăng nhập"**, handler `onGoToLogin` vẫn trỏ tới `goToPhoneIfAdult` — hàm kiểm tra checkbox `"Tôi xác nhận đã đủ 18 tuổi..."` của luồng đăng ký mới và bật toast lỗi nếu chưa tick.
- **Đề xuất sửa cho FE:**
  - Phân biệt rõ trạng thái `authMode: "register" | "login"`, hoặc khi bấm **"Đăng nhập"** thì cho phép đi tới bước nhập SĐT / Google (tài khoản chưa đủ 18+ hay chưa onboarding vẫn bị BE chặn ở `verify-age-kyc` / `Adult18Guard`), hoặc hiển thị nhãn & focus thẳng tới checkbox xác nhận điều khoản 18+ một cách rõ ràng.

---

### [P2 — Accessibility / Console] 5. Cảnh báo `aria-hidden` trên nút Google GIS

- **Hiện trạng ở FE (`frontend/src/components/molecules/login-google-button.tsx#L65-L76`):**
  - Container bọc `<iframe>` của Google Identity Services đang đặt `aria-hidden="true"` và `tabIndex={-1}`, gây cảnh báo Chrome Console: *"Blocked aria-hidden on an element because its descendant retained focus"*.
- **Cách sửa cho FE:**
  - Bỏ `aria-hidden` khỏi thẻ bọc `<iframe>` của Google (nếu cần ẩn visually hãy đảm bảo không chứa focusable descendant đang `aria-hidden`, hoặc dùng `inert` khi đang disabled/hidden).

---

### [P2 — Kiến trúc Token / Cookie] 6. Refresh Token Cookie Fallback & Payload Sync

- `POST /api/auth/refresh` phía Backend hiện đã hỗ trợ đọc từ HttpOnly cookie `refresh_token` nếu body không truyền `refreshToken`.
- Trên [frontend/src/lib/api/client.ts](../src/lib/api/client.ts), FE vẫn có thể tiếp tục gửi `{ refreshToken }` trong body từ `localStorage` như hiện tại, đồng thời nếu chạy trên môi trường web chỉ dùng cookie thì gọi `{}` với `credentials: "include"` vẫn hoạt động bình thường.
- Lưu ý đồng bộ `authUserFromAccessToken` trong [access-token.ts](../src/lib/api/access-token.ts): JWT claim hiện chưa chứa `isProfileCompleted`, nên **nguồn chuẩn nhất để quyết định onboarding profile sau khi boot là `GET /api/profile/me`** (được gọi trong `AuthProvider.refreshProfile()` ngay sau bootstrap và sau khi lưu `/kyc`).

---

## 3. Checklist Nhanh Cho Đội Frontend

- [ ] Sửa `onSuccess` ở `login-age-gate-view.tsx` dùng `requiresOnboarding || requiresAgeVerification || requiresFaceKyc || requiresProfileSetup`.
- [ ] Gỡ race condition `router.replace("/discover")` ở `auth-provider.tsx` khi `requiresFaceKyc` hoặc `requiresProfileSetup` vẫn còn `true`.
- [ ] Truyền `initialDisplayName` (bỏ qua placeholder `Yemata_XXXX`), `initialBirthDate`, `favDrinks`, `drinkingCapacity`, `styleTags` vào `DrinkerProfileCard` trong `kyc-profile-view.tsx`.
- [ ] Thêm hộp thoại xác nhận trước khi `logout()` ở nút Back trên `/kyc`; kiểm tra trạng thái Face KYC trước khi chuyển hướng `/lenden`.
- [ ] Tận dụng payload atomic của `POST /api/auth/verify-age-kyc` (hoặc giữ 2 bước và cập nhật `refreshProfile()` xong mới chuyển trang).
- [ ] Tách `resendSecondsLeft` (60s) khỏi `secondsLeft` (300s) trong `use-login-auth.ts`, sửa `canResend` trên `LoginPhoneStep`, clear OTP cũ khi `!res.devOtp`.
- [ ] Cải thiện UX nút `"Đã có tài khoản? Đăng nhập"` trên `LoginWelcomeStep` và gỡ cảnh báo `aria-hidden` trên `LoginGoogleButton`.

