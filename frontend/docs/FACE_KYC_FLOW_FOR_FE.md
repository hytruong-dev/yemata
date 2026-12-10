# YÊMATA — Đặc Tả Luồng Quét Khuôn Mặt Xác Thực Người Thật (Hybrid Face KYC) Cho Frontend

> **Cập nhật:** 2026-12-10  
> **Trạng thái Backend:** Đã triển khai & kiểm thử 100% (`13/13` unit tests, `34/34` E2E tests, migration `0003_kyc_hybrid_risk_and_checkin.sql`).  
> **Swagger UI:** `http://localhost:4000/api/docs` (nhóm **`Auth & 18+ KYC`** và **`Live Session`**).

Tài liệu này mô tả chi tiết **khi nào cần quét mặt**, **cách quét mặt bằng Camera**, **toàn bộ luồng hoạt động FE ↔ BE**, và **cách xử lý mọi trạng thái/mã lỗi** để đội Frontend triển khai chính xác, không phải đoán hành vi.

---

## 1. Tổng Quan Mô Hình Hybrid Face KYC (4 Lớp)

YÊMATA áp dụng mô hình **Hybrid Face KYC** (tương tự Uber Real-Time ID Check) để cân bằng giữa **an toàn người thật 100%** và **trải nghiệm mượt 1 chạm**:

| Lớp | Hành vi trên App | Trải nghiệm người dùng |
| :--- | :--- | :--- |
| **Lớp 1 — Xem giao diện tự do** | Sau khi qua cổng **18+**, user chưa quét mặt vẫn vào xem giao diện, chỉnh hồ sơ, xem danh sách bàn/quán bình thường. | Không bị đá văng hay spam toast lỗi đỏ khi mở `/discover`, `/lenden`, `/tables`, `/profile`. |
| **Lớp 2 — Hard Gate 1 lần duy nhất** | Bắt buộc quét khuôn mặt 2 bước **1 lần** trước khi thực hiện hành động tương tác thật (**Lên Đèn, Quẹt, Ghép bàn, Chat, Chốt kèo, Chia bill**). | Quét xong nhận tích xanh **`KYC ✓`** và **`+15 Trust Score` (lên 100)**. |
| **Lớp 3 — Lên Đèn 1 chạm + Re-verify theo rủi ro** | Thường ngày user đã KYC chỉ **1 chạm là Lên Đèn ngay**. Chỉ bắt quét lại nhanh khi phát sinh **1 trong 5 dấu hiệu rủi ro**. | Không làm phiền user đang ngồi quán tối; vẫn chặn được mượn nick / đổi ảnh giả. |
| **Lớp 4 — Check-in tối nay (Tùy chọn)** | Nút phụ không bắt buộc `"Chụp check-in tối nay"` ngay trên màn Lên Đèn. | Ai chụp thêm 1 tấm nhanh sẽ hiện huy hiệu **`"Vừa xác thực tối nay ✓"`** trên Discovery & Radar (+3 điểm ưu tiên xếp hạng). |

---

## 2. Những Trường Hợp Nào Sẽ Quét Mặt? (Ma Trận Trigger Chi Tiết)

### 2.1. Đọc trạng thái KYC trực tiếp từ Backend
FE đọc 4 trường sau từ response **Login (`POST /api/auth/otp/verify`, `POST /api/auth/google`)** và **`GET /api/profile/me`**:

```ts
interface KycStatusFields {
  isKycVerified: boolean;          // Đã từng qua quét mặt lần đầu hay chưa
  kycVerifiedAt: string | null;    // Thời điểm quét mặt thành công gần nhất (ISO)
  kycReverifyRequired: boolean;    // Đang bị yêu cầu quét lại do tín hiệu rủi ro
  kycReverifyReason:
    | "avatar_changed"
    | "new_device"
    | "inactivity_14d"
    | "low_trust_score"
    | "reported_suspicious"
    | null;
  requiresFaceKyc: boolean;        // = !isKycVerified || kycReverifyRequired (cờ tổng duy nhất FE cần check)
}
```

### 2.2. Bảng 7 trường hợp cụ thể

| # | Trường hợp | Bắt buộc? | Tín hiệu nhận biết trên FE | UI cần hiển thị cho user |
| :---: | :--- | :---: | :--- | :--- |
| **1** | **User mới / User cũ chưa từng KYC** bấm vào hành động tương tác | **Bắt buộc** | `isKycVerified === false` hoặc API trả `403 AUTH_KYC_REQUIRED` | Mở modal **Quét khuôn mặt xác thực người thật** — thông điệp: *"Xác thực khuôn mặt 1 lần duy nhất để nhận tích xanh KYC ✓ (+15 uy tín) và mở khóa Lên Đèn, Quẹt, Ghép bàn, Chat."* |
| **2** | **User vừa đổi ảnh đại diện (`avatarUrl`)** qua `PATCH /api/profile/me` | **Bắt buộc** | `kycReverifyReason === "avatar_changed"` hoặc API trả `403 KYC_REVERIFY_REQUIRED` | Hiện thông báo: *"Bạn vừa đổi ảnh đại diện. Vui lòng quét khuôn mặt nhanh để xác thực trùng khớp."* → Mở scanner. |
| **3** | **Đăng nhập trên thiết bị mới** | **Bắt buộc** | `kycReverifyReason === "new_device"` hoặc `403 KYC_REVERIFY_REQUIRED` | Hiện thông báo: *"Phát hiện đăng nhập trên thiết bị mới. Quét khuôn mặt nhanh để bảo vệ tài khoản."* → Mở scanner. *(Xem mục 2.4 về header `X-Device-Id`.)* |
| **4** | **Quá 14 ngày** kể từ lần quét mặt gần nhất (`kycVerifiedAt`) | **Bắt buộc** | `kycReverifyReason === "inactivity_14d"` hoặc `403 KYC_REVERIFY_REQUIRED` | Hiện thông báo: *"Đã hơn 14 ngày từ lần xác thực trước. Quét mặt nhanh lại để tiếp tục Lên Đèn."* → Mở scanner. |
| **5** | **Điểm uy tín tụt dưới 80** (`trustScore < 80`) | **Bắt buộc** | `kycReverifyReason === "low_trust_score"` hoặc `403 KYC_REVERIFY_REQUIRED` | Hiện thông báo: *"Điểm uy tín dưới 80. Vui lòng xác thực lại khuôn mặt người thật để tiếp tục tương tác."* → Mở scanner. |
| **6** | **Bị báo cáo vi phạm nghiêm trọng** (chim mồi, quấy rối, ép uống) | **Bắt buộc** | `kycReverifyReason === "reported_suspicious"` hoặc `403 KYC_REVERIFY_REQUIRED` | Hiện thông báo: *"Vì an toàn cộng đồng, vui lòng quét khuôn mặt nhanh để xác thực lại tài khoản."* → Mở scanner. |
| **7** | **User chủ động bật `"Chụp check-in tối nay"`** khi Lên Đèn | **Tùy chọn** | User tự bấm nút *"Chụp check-in tối nay (+Live Badge)"* trên `/lenden` | Mở camera chụp nhanh 1 tấm → upload `POST /api/media/upload?purpose=kyc` → gửi `tonightSelfieUrl` trong `POST /api/sessions/live`. |

### 2.3. Phân loại API: API nào ĐƯỢC gọi trước KYC vs API nào BỊ CHẶN `403`?

| Nhóm API | Trạng thái khi `requiresFaceKyc = true` | Danh sách Endpoint |
| :--- | :--- | :--- |
| **Onboarding & Quét mặt** | **Luôn mở** (`@Public` / `@SkipAgeCheck`) | `POST /api/auth/otp/*`, `POST /api/auth/google`, `POST /api/auth/verify-age-kyc`, `POST /api/auth/kyc-liveness/session`, `POST /api/auth/kyc-liveness/verify`, `POST/GET /api/auth/kyc-handoff*`, `POST /api/media/upload`, `POST /api/media/kyc-handoff/:token/upload`, `DELETE /api/profile/me` |
| **Xem giao diện & Hồ sơ** *(sau khi qua 18+)* | **Cho phép xem tự do** (không trả `403 AUTH_KYC_REQUIRED`) | `GET /api/profile/me`, `PATCH /api/profile/me`, `GET /api/sessions/live`, `DELETE /api/sessions/live`, `GET /api/discovery/feed`, `GET /api/venues/*`, `GET /api/tables`, `GET /api/tables/:id/requests`, `GET /api/matches`, `GET /api/swipes/incoming`, `GET /api/conversations/unread-summary`, `GET /api/conversations/:id/messages`, `POST /api/conversations/:id/read`, `GET /api/safety/ride-links` |
| **Hành động tương tác thật** *(áp dụng `KycVerifiedGuard`)* | **BẮT BUỘC KYC** (`403 AUTH_KYC_REQUIRED` hoặc `403 KYC_REVERIFY_REQUIRED`) | • **Lên Đèn:** `POST /api/sessions/live`, `POST /api/sessions/live/extend`<br>• **Quẹt:** `POST /api/swipes`, `POST /api/swipes/rewind`<br>• **Ghép bàn:** `POST /api/tables`, `POST /api/tables/:id/requests`, `PATCH /api/tables/:id/requests/:reqId`<br>• **Chat & Chốt kèo & Chia bill:** `POST /api/conversations/:id/messages`, `POST /api/conversations/:id/bill-split`, `PATCH /api/matches/:id/confirm-venue` |

### 2.4. Lưu ý gửi `X-Device-Id` để nhận diện thiết bị mới ổn định
- FE nên tạo 1 UUID lưu cố định trong `localStorage` (VD: `yemata_device_id`) và đính kèm header **`X-Device-Id: <uuid>`** khi gọi `POST /api/auth/otp/verify`, `POST /api/auth/google`, `POST /api/auth/kyc-liveness/verify`, `POST /api/auth/verify-age-kyc`.
- Nếu FE chưa gửi `X-Device-Id`, Backend sẽ tự fallback dùng `User-Agent`.

---

## 3. Quét Khuôn Mặt Hoạt Động Như Thế Nào? (Kỹ Thuật Camera & Liveness)

### 3.1. Nguyên tắc bắt buộc trên UI Scanner (`FaceLivenessScanner`)
1. **Chỉ dùng Live Camera stream** qua `navigator.mediaDevices.getUserMedia`:
   ```ts
   const stream = await navigator.mediaDevices.getUserMedia({
     video: {
       facingMode: "user",
       width: { ideal: 720 },
       height: { ideal: 960 },
     },
     audio: false,
   });
   ```
   - **Tuyệt đối không hiển thị `<input type="file">`** trong modal quét mặt xác thực người thật (vì Backend yêu cầu `capturedViaCamera: true` và chặn ảnh tĩnh).
   - Luôn nhớ gọi `stream.getTracks().forEach((t) => t.stop())` khi đóng modal hoặc unmount component để tắt đèn Camera.
2. **Giao diện khung Oval chuẩn Blue Theme YÊMATA:**
   - Nền `#071124`, video camera lật gương (`scale-x-[-1]`) nằm bên trong khung oval trung tâm.
   - Vòng tiến độ SVG màu `#38BDF8` chạy quanh viền oval:
     - `0%` → Đang căn chỉnh khuôn mặt vào khung oval.
     - `0% → 50%` → Hoàn thành **Bước 1 (Chuyển động khuôn mặt)**.
     - `50% → 100%` → Hoàn thành **Bước 2 (Cử chỉ tay)**.
   - Phía trên oval hiển thị **đếm ngược TTL phiên** (5 phút) và **câu hướng dẫn tiếng Việt** lấy trực tiếp từ `steps[currentIndex].instruction`.

### 3.2. Danh sách các bước thử thách do Backend sinh ngẫu nhiên
Mỗi lần gọi `POST /api/auth/kyc-liveness/session`, Backend trả về mảng `steps` gồm **2 bước ngẫu nhiên** (TTL 5 phút, dùng 1 lần duy nhất):

| Thứ tự | Nhóm | Các giá trị `code` có thể nhận | `instruction` mẫu từ Backend |
| :---: | :--- | :--- | :--- |
| **Bước 1** | Chuyển động khuôn mặt | `turn_left_right`, `blink_twice`, `smile_natural` | *"Đưa khuôn mặt vào khung oval, quay nhẹ sang trái rồi sang phải"* / *"chớp mắt 2 lần"* / *"mỉm cười tự nhiên"* |
| **Bước 2** | Cử chỉ tay | `thumbs_up`, `hold_glass`, `peace_sign`, `wave_hand` | *"Giơ ngón cái 👍 rõ khuôn mặt trước camera"* / *"Cầm 1 chiếc ly 🍻"* / *"Giơ tay chữ V ✌️"* / *"Vẫy tay chào 👋"* |

### 3.3. Thuật toán kiểm tra Liveness ngay trên trình duyệt (Không cần thư viện nặng / không tốn phí API)
Trong lúc `<video>` đang chạy, tạo 1 `<canvas>` ẩn kích thước nhỏ (`160 × 200`) lấy mẫu mỗi **200ms**:
1. **Kiểm tra có khuôn mặt & đủ sáng (`faceDetected`):**
   - **Ưu tiên 1 (Chrome / Edge / Android WebView):** Nếu trình duyệt có `window.FaceDetector`, gọi `new FaceDetector({ fastMode: true }).detect(video)` → xác nhận có đúng 1 khuôn mặt nằm trong vùng oval trung tâm.
   - **Fallback (Safari / Firefox):** Lấy `ImageData` vùng trung tâm oval, kiểm tra độ sáng trung bình nằm trong ngưỡng hợp lệ (`35..235`, loại bỏ camera bị che tối đen hoặc cháy trắng) + có độ tương phản/cạnh khuôn mặt.
2. **Đo điểm chuyển động chống ảnh tĩnh (`motionScore` & `livenessFramesCount`):**
   - So sánh chênh lệch độ sáng pixel trung bình (`diff`) giữa frame hiện tại và frame trước đó trong vùng oval:
     - Nếu `diff` vượt ngưỡng nhiễu camera (VD: `diff > 8/255`), tăng `livenessFramesCount++` và cộng dồn vào `motionScore` (chuẩn hóa về khoảng `0.00 .. 1.00`).
     - Ảnh in trên giấy hoặc ảnh mở trên điện thoại giữ đứng yên sẽ có `motionScore < 0.08` → bị chặn ngay!
   - **Hoàn thành Bước 1 (`order: 1`):** Khi `faceDetected === true` và ghi nhận ít nhất `minFrames` (`3`) khung hình chuyển động với `motionScore >= minMotionScore` (`0.15`) trong ~1.5–2 giây → đánh dấu xong `steps[0].code`, chuyển sang Bước 2.
   - **Hoàn thành Bước 2 (`order: 2`):** Hướng dẫn user giơ cử chỉ `steps[1].instruction`, giữ trong khung 1.5–2 giây và ghi nhận thêm chuyển động thay đổi ở vùng khung → đánh dấu xong `steps[1].code`.
3. **Tự động chụp ảnh JPEG sắc nét:**
   - Vẽ frame hiện tại từ `<video>` lên `<canvas>` (`720 × 960`), gọi `canvas.toBlob(cb, "image/jpeg", 0.85)` để tạo `File("kyc-liveness.jpg")` → upload lên Backend.

### 3.4. Fallback khi Desktop không có Webcam (hoặc user từ chối quyền Camera)
- Nếu `navigator.mediaDevices?.getUserMedia` báo `NotFoundError` / `NotAllowedError` / `OverconstrainedError`:
  - **Không hiện nút chọn ảnh từ máy.**
  - Tự động chuyển sang tab **"Quét mã QR bằng điện thoại"** ngay trong modal (`KycQrHandoffCard` gọi `POST /api/auth/kyc-handoff`) để user dùng Camera điện thoại thực hiện đúng quy trình quét mặt trên.

---

## 4. Luồng Hoạt Động Chi Tiết (Sequence Diagrams)

### Luồng A: Quét mặt trực tiếp trên Mobile hoặc Desktop có Webcam (KYC lần đầu & Re-verify)

```mermaid
sequenceDiagram
    actor User
    participant FE as Frontend (App / FaceLivenessScanner)
    participant BE as Backend API (NestJS + Redis + DB)

    User->>FE: Bấm Lên Đèn / Quẹt / Tạo bàn / Chat
    alt Chưa biết trạng thái hoặc gặp 403
        FE->>BE: POST /api/sessions/live (hoặc API tương tác)
        BE-->>FE: 403 AUTH_KYC_REQUIRED hoặc KYC_REVERIFY_REQUIRED
    end
    FE->>User: Mở Modal FaceLivenessScanner (hiển thị lý do nếu là Re-verify)
    User->>FE: Bấm "Bắt đầu quét khuôn mặt" & Cấp quyền Camera
    FE->>BE: POST /api/auth/kyc-liveness/session (Bearer JWT)
    BE-->>FE: 201 { sessionId, steps: [step1, step2], minFrames: 3, minMotionScore: 0.15, expiresAt }

    loop Phân tích frame Camera mỗi 200ms
        FE->>User: Hướng dẫn Bước 1 (chuyển động mặt) -> Progress 0..50%
        FE->>User: Hướng dẫn Bước 2 (cử chỉ tay) -> Progress 50..100%
    end

    FE->>FE: Chụp frame JPEG từ live <video>
    FE->>BE: POST /api/media/upload?purpose=kyc (multipart/form-data)
    BE-->>FE: 201 { url: selfieUrl, storageProvider }

    FE->>BE: POST /api/auth/kyc-liveness/verify { sessionId, selfieUrl, completedSteps, capturedViaCamera: true, faceDetected: true, livenessFramesCount, motionScore, kycConsent: true }
    BE-->>FE: 201 { livenessPassed: true, kycVerified: true, kycReverifyRequired: false, accessToken, refreshToken, user }

    FE->>FE: Lưu accessToken/refreshToken mới + refreshProfile()
    FE->>User: Hiển thị "Xác thực thành công ✓" & tự động chạy lại hành động user vừa bấm!
```

### Luồng B: Desktop không có Webcam → Quét QR bằng Điện thoại (Không cần Mobile đăng nhập)

```mermaid
sequenceDiagram
    actor User
    participant Desk as Desktop Web
    participant Mob as Mobile Browser (/kyc/handoff/[token])
    participant BE as Backend API + Socket.IO

    Desk->>BE: POST /api/auth/kyc-handoff (Bearer JWT)
    BE-->>Desk: 201 { handoffToken, handoffUrl, livenessSteps, minFrames, minMotionScore, expiresAt }
    Desk->>User: Hiển thị QR Code (trỏ tới handoffUrl) + Poll GET /kyc-handoff/:token & nghe Socket

    User->>Mob: Quét QR mở /kyc/handoff/[token] (KHÔNG cần đăng nhập)
    Mob->>BE: GET /api/auth/kyc-handoff/:token/public (Public)
    BE-->>Mob: 200 { status: "pending", gesture, instruction, livenessSteps, minFrames, minMotionScore, expiresAt }

    User->>Mob: Mở Camera trước, hoàn tất 2 bước trong khung oval
    Mob->>BE: POST /api/media/kyc-handoff/:token/upload (Public, multipart/form-data)
    BE-->>Mob: 201 { url: kycSelfieUrl }

    Mob->>BE: POST /api/auth/kyc-handoff/:token/complete { kycSelfieUrl, kycConsent: true, gpsConsent: true, liveness: { completedSteps, capturedViaCamera: true, faceDetected: true, livenessFramesCount, motionScore } }
    BE-->>Mob: 201 { status: "completed", kycVerified: true, ... }
    BE-->>Desk: Socket event kyc:handoff_completed (và GET /kyc-handoff/:token trả status="completed" + tokens mới)

    Desk->>Desk: Lưu tokens mới + refreshProfile() + đóng modal & mở khóa tính năng!
```

### Luồng C: Bật Lên Đèn Thường Ngày (1 Chạm) vs Tùy Chọn "Chụp Check-in Tối Nay"

```mermaid
flowchart TD
    A[User vào màn /lenden bấm Bật Lên Đèn] --> B{requiresFaceKyc == true?}
    B -- Có (chưa KYC hoặc bị cờ rủi ro) --> C[Mở Modal FaceLivenessScanner]
    C --> D[Xác thực thành công -> requiresFaceKyc = false]
    D --> E[Tự động gọi POST /api/sessions/live]
    B -- Không (đã KYC & sạch rủi ro) --> F{User có bấm thêm<br/>Chụp check-in tối nay?}
    F -- Không (Mặc định 1 chạm) --> G[Gọi thẳng POST /api/sessions/live<br/>không cần tonightSelfieUrl]
    F -- Có (Tùy chọn +Live Badge) --> H[Chụp nhanh 1 tấm -> POST /api/media/upload?purpose=kyc]
    H --> I[Gọi POST /api/sessions/live kèm tonightSelfieUrl]
    I --> J[Discovery & Radar hiện huy hiệu:<br/>Vừa xác thực tối nay ✓]
    G --> K[Lên Đèn thành công trong 1 chạm!]
```

---

## 5. Ma Trận Xử Lý Lỗi Cho Frontend

| HTTP | `code` từ Backend | Ý nghĩa | Hành động UI chuẩn trên FE |
| :---: | :--- | :--- | :--- |
| `403` | `AGE_VERIFICATION_REQUIRED` | Chưa xác nhận ngày sinh 18+ | Điều hướng về `/kyc` để nhập ngày sinh 18+ và đồng ý GPS. |
| `403` | `AUTH_KYC_REQUIRED` | Đã 18+ nhưng chưa từng quét mặt KYC | **KHÔNG chỉ hiện toast đỏ** — mở ngay modal `FaceLivenessScanner` (chế độ KYC lần đầu). |
| `403` | `KYC_REVERIFY_REQUIRED` | Đã KYC nhưng có tín hiệu rủi ro (đổi avatar / thiết bị mới / >14 ngày / Trust < 80 / bị báo cáo) | Mở ngay modal `FaceLivenessScanner` (chế độ Re-verify) kèm dòng `error.message` từ Backend giải thích rõ lý do. |
| `400` | `KYC_LIVENESS_FAILED` | Không đạt kiểm tra người thật (ảnh tĩnh, thiếu bước, không thấy mặt) | Giữ modal mở, hiển thị `error.message` và nút **"Quét lại"** (tạo `sessionId` mới). |
| `400` / `404` | `KYC_LIVENESS_SESSION_EXPIRED` | Phiên quét 5 phút hết hạn hoặc đã dùng | Tự động gọi lại `POST /api/auth/kyc-liveness/session` để cấp phiên mới cho user. |
| `400` | `KYC_CONSENT_REQUIRED` | Thiếu đồng ý Nghị định 13 (`kycConsent: false`) | Yêu cầu user tick checkbox đồng ý xác thực khuôn mặt. |
| `400` / `404` | `KYC_HANDOFF_EXPIRED` | Mã QR handoff hết hạn 10 phút hoặc đã hoàn tất | Hiển thị nút **"Tạo mã QR mới"** trên Desktop / báo đóng trang trên Mobile. |

---

## 6. Gợi Ý Thành Phần UI & Checklist Cho FE

- **Tuân thủ `shadcn-reuse-first.md`:** Dùng sẵn `Dialog`, `Card`, `Button`, `Badge`, `Progress`, `Tabs` (tab *Quét bằng Camera* / tab *Quét QR bằng Điện thoại*), `Alert` trong `frontend/src/components/ui/`.
- **Các file FE cần cập nhật:**
  1. `frontend/src/lib/api/error-codes.ts`: thêm `KYC_REVERIFY_REQUIRED`, `KYC_LIVENESS_FAILED`, `KYC_LIVENESS_SESSION_EXPIRED`, `KYC_CONSENT_REQUIRED`.
  2. `frontend/src/lib/api/auth.ts` & `types.ts`: thêm `authApi.createKycLivenessSession()`, `authApi.verifyKycLiveness(payload)`, mở rộng `UserProfile` / `LiveSession` / `DiscoveryCandidate` với `kycReverifyRequired`, `kycReverifyReason`, `requiresFaceKyc`, `isVerifiedTonight`, `tonightVerifiedAt`, `liveBadgeLabel`.
  3. `frontend/src/components/molecules/face-liveness-scanner.tsx`: component modal Camera khung oval + đếm ngược + vòng tiến độ 2 bước + fallback QR Handoff.
  4. `frontend/src/components/organisms/len-den-home-view.tsx`: giữ Lên Đèn 1 chạm bình thường, thêm nút phụ tùy chọn *"Chụp check-in tối nay (+Live Badge)"*, và bắt `403 AUTH_KYC_REQUIRED` / `KYC_REVERIFY_REQUIRED` để mở `FaceLivenessScanner`.
  5. `frontend/src/components/organisms/discovery-swipe-view.tsx` & `geo-radar-panel.tsx`: hiển thị badge **`Vừa xác thực tối nay ✓`** khi `isVerifiedTonight === true`.
  6. `frontend/src/app/kyc/handoff/[token]/page.tsx`: tái sử dụng `FaceLivenessScanner` với `livenessSteps` từ `/public` và gửi kèm `liveness` vào `/complete`.

---

## 7. Nâng Cấp v2 (2026-12-10): Nhận Diện Cử Chỉ Thật (MediaPipe) + Viền Đỏ + Đối Chiếu Sinh Trắc Khuôn Mặt 1:1

> **Migration:** `0004_kyc_face_biometric_match.sql`  
> **Engine FE:** `@mediapipe/tasks-vision` (tự host tại `frontend/public/mediapipe/`)  
> **Engine BE:** `@vladmandic/face-api` + `@tensorflow/tfjs-backend-wasm` (100% self-hosted trên máy chủ YÊMATA, không gửi ảnh ra bên thứ ba)

### 7.1. Sửa triệt để lỗi "không làm theo cử chỉ vẫn pass" & thêm Viền Đỏ (`border-red-500`)
- Thay hoàn toàn thuật toán pixel-diff cũ bằng **MediaPipe `FaceLandmarker` + `GestureRecognizer`**:
  - `turn_left_right`: phải quay rõ cả 2 bên (`|yaw| >= 16°` bên trái **và** `|yaw| >= 16°` bên phải). Ngẩng/cúi hoặc đứng yên quá `2.6s` → **Viền đỏ + cảnh báo**.
  - `blink_twice`: máy trạng thái chớp mắt thật (`open → closed → open`, đủ **2 chu kỳ**).
  - `smile_natural`: `mouthSmile` blendshape `>= 0.55` giữ liên tục `750ms`.
  - Cử chỉ tay (`thumbs_up` 👍, `peace_sign` ✌️, `pointing_up` ☝️, `wave_hand` 👋): nhận diện cử chỉ thật (`score >= 0.65`, riêng `wave_hand` đòi hỏi biên độ vẫy cổ tay `>= 0.08`).
  - **Sai cử chỉ → Viền đỏ lập tức:** nếu yêu cầu 👍 mà người dùng giơ ✌️/✊/🖐️/👎, khung oval lập tức chuyển **viền đỏ (`border-red-500`)**, tụt thanh tiến độ và ghi rõ *"Sai cử chỉ! Hệ thống thấy ✌️ — yêu cầu 👍"*.
  - Không thấy mặt / nhiều hơn 1 khuôn mặt / lệch khỏi khung oval → **Viền đỏ lập tức**.
- Sau khi qua 2 bước thử thách, scanner chuyển sang bước ngắn **căn mặt nhìn thẳng** (`aligning_snapshot`) để chụp tấm ảnh rõ mặt, không bị tay che phục vụ đối chiếu 1:1.

### 7.2. Đối chiếu khuôn mặt 1:1 & Tính minh bạch giữa lần quét đầu và các lần sau
1. **Lần quét hợp lệ đầu tiên (Enrollment):**
   - Backend tự giải mã ảnh đã upload (`MediaService.readStoredImage`, chống SSRF), kiểm tra bắt buộc có **đúng 1 khuôn mặt rõ (`score >= 0.80`), đủ gần (`widthRatio >= 0.18`), nhìn thẳng (`yawRatio ∈ [0.28, 0.72]`)**.
   - Trích xuất vector sinh trắc 128 chiều (`users.kyc_face_descriptor`) và lưu `kyc_face_enrolled_at`.
   - Trả về `faceMatch: { status: "enrolled", matched: true, similarity: 100, distance: 0, threshold: 0.5, ... }`.
2. **Mọi lần quét sau (Re-verify, QR Handoff, và Chụp check-in tối nay `tonightSelfieUrl`):**
   - Backend tính khoảng cách Euclidean 128 chiều với khuôn mặt gốc đã đăng ký:
     - **Khớp (`distance <= 0.50`, độ giống `>= 50%`):** Cho qua, reset `kyc_face_mismatch_count = 0`, trả về `faceMatch: { status: "matched", similarity: 71..98, ... }` để hiển thị minh bạch cho người dùng.
     - **Khuôn mặt người khác (`distance > 0.50`):** Từ chối ngay với **`403 KYC_FACE_MISMATCH`** kèm `{ similarity, threshold, mismatchCount }`, **KHÔNG ghi đè mẫu gốc**, và tăng `kyc_face_mismatch_count`.
     - **Lệch `>= 3` lần liên tiếp:** Tự động gắn cờ `kyc_reverify_required = TRUE, kyc_reverify_reason = 'face_mismatch'` khóa các hành động tương tác cho tới khi **chính chủ tài khoản** quét khớp trở lại.
3. **Minh bạch lịch sử đối chiếu (Nghị định 13/2023/NĐ-CP):**
   - Endpoint mới **`GET /api/auth/kyc-face/status`** trả về trạng thái đã đăng ký mẫu gốc, số lần lệch, ngưỡng yêu cầu (%) và 20 lần đối chiếu gần nhất (`kyc_face_verifications`) — **tuyệt đối không bao giờ trả `kyc_face_descriptor` ra ngoài**.
   - Khi user xóa tài khoản (`DELETE /api/profile/me`), cả `kyc_face_descriptor` lẫn toàn bộ `kyc_face_verifications` tự động xóa vĩnh viễn (`ON DELETE CASCADE`).

### 7.3. Mã lỗi mới bổ sung
| HTTP | `code` | Ý nghĩa |
| :---: | :--- | :--- |
| `400` | `KYC_FACE_NOT_DETECTED` | Ảnh upload không tìm thấy khuôn mặt rõ ràng |
| `400` | `KYC_FACE_MULTIPLE` | Phát hiện > 1 khuôn mặt trong khung hình |
| `400` | `KYC_FACE_LOW_QUALITY` | Ảnh mờ, quá xa hoặc không nhìn thẳng camera |
| `403` | `KYC_FACE_MISMATCH` | Khuôn mặt không khớp chủ tài khoản (kèm `faceMatch.similarity`, `mismatchCount`) |
| `403` | `KYC_FACE_NOT_ENROLLED` | Chưa có mẫu khuôn mặt gốc (khi gửi `tonightSelfieUrl` ở Lên Đèn) |


