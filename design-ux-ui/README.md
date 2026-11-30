# ZÔMATE — UI/UX Design Specification (Blue Theme • Single-Screen Handoff)

Thư mục này chứa **11 màn hình UI/UX riêng biệt** (1 màn hình / 1 ảnh độ phân giải cao) cho ứng dụng **ZÔMATE**, sử dụng **tông màu Xanh Dương (Electric Blue & Deep Midnight Navy)** đồng nhất, được thiết kế chi tiết từng thành phần để Frontend Developer triển khai chính xác mà không phải đoán UI.

---

## 🎨 Design System Tokens (Blue Theme)

| Token | Value | Mục đích sử dụng |
| --- | --- | --- |
| **Background Primary** | `#071124` | Nền chính Deep Midnight Navy |
| **Surface / Glass Card** | `#0F1D36` | Card, modal, bottom sheet |
| **Border Subtle** | `#1E3A5F` (`1px solid`) | Viền card, input, chip chưa chọn |
| **Primary Accent** | `#2563EB → #3B82F6` | Gradient nút CTA chính, trạng thái active |
| **Highlight / Info** | `#38BDF8` | Sky Cyan cho icon active, focus ring, badge `KYC ✓` |
| **Text Primary / Muted** | `#F8FAFC` / `#94A3B8` | Tiêu đề, nội dung / nhãn phụ |
| **Typography & Grid** | `Inter` / `Plus Jakarta Sans` • `8px` grid | Bo góc card `16px–24px`, nút `12px–14px` |

---

## 📱 Chi tiết 11 Màn Hình & Ánh Xạ Backend API

| # | File Mockup | Màn hình & Thành phần UI chi tiết | Backend API / WebSocket |
| --- | --- | --- | --- |
| 01 | [01-login-age-gate.png](./01-login-age-gate.png) | **Login & 18+ Age Gate**: Logo ZÔMATE, card xác nhận 18+, banner *"Đã uống rượu, bia — Không lái xe"*, input SĐT `+84` + `Gửi OTP`, 6 ô OTP focus ring `#38BDF8`, timer `45s`, CTA `Xác nhận & Đăng nhập`, nút Google. | `POST /v1/auth/otp/request`, `POST /v1/auth/otp/verify`, `POST /v1/auth/google`, `POST /v1/auth/refresh` |
| 02 | [02-kyc-drinker-profile.png](./02-kyc-drinker-profile.png) | **KYC & Hồ sơ Thần Cồn**: Progress bar `66%`, khung tròn selfie KYC + badge `KYC Đã xác thực ✓`, multi-select chips đồ uống (`Craft Beer`, `Cocktail`, `Whisky`, `Soju`), segmented control tửu lượng (`1-2 ly`, `3-5 ly`, `6+ ly`), vibe chips, slider ngân sách `200k - 500k VNĐ`. | `POST /v1/kyc/submit`, `GET /v1/kyc/status`, `PATCH /v1/users/me/drinker-profile` |
| 03 | [03-lenden-home-status.png](./03-lenden-home-status.png) | **Lên Đèn Live Mode (6h TTL)**: Header avatar + `Trust 4.9★`, Hero card `Trạng thái Lên Đèn` với switch + đếm ngược `LIVE • Còn 05:42:18`, 3 card mục tiêu (`Tìm bạn nhậu`, `Ghép bàn`, `Chill nhẹ`), toggle `Bảo vệ vị trí ±300m`, preview lời mời đang chờ, 5-tab bottom bar. | `POST /v1/status/len-den`, `DELETE /v1/status/len-den`, `GET /v1/status/len-den` |
| 04 | [04-discovery-swipe-deck.png](./04-discovery-swipe-deck.png) | **Discovery Swipe Deck**: Filter khu vực `Quận 1 • 3km`, thẻ swipe có 3 thanh story, badge `KYC ✓` & `92% Hợp Gu`, tags `Trust 4.9★`, `Craft Beer`, `Đô: 3-5 ly`, 4 nút tròn (`Rewind`, `Pass`, `Super Star`, `Like`). | `GET /v1/discovery/deck`, `POST /v1/discovery/swipe`, `POST /v1/discovery/rewind` |
| 05 | [05-geo-radar-map.png](./05-geo-radar-map.png) | **Live Geo-Radar Map**: Filter chips (`Tất cả`, `Lên Đèn`, `Ghép bàn`, `Quán đối tác`), bản đồ đêm Quận 1 với vòng radar đồng tâm, vùng làm mờ vị trí `300m`, pin cá nhân & pin `Bàn 3/6`, bottom sheet preview `Tuấn Anh • KYC ✓` + nút `Gửi lời mời`. | `GET /v1/geo/nearby`, `GET /v1/geo/heatmap` |
| 06 | [06-match-midpoint-venues.png](./06-match-midpoint-venues.png) | **Match & Top 3 Quán Trung Tâm**: Header `Kèo Khớp Rồi! 🍻`, 2 avatar đối xứng, danh sách 3 quán midpoint (`BiaCraft Artisan Ales • 420m`, `The Gin House • 650m`, `Pasteur Street Brewing • 780m`), CTA `Nhắn tin & Chốt kèo ngay`. | `GET /v1/venues/midpoint`, `GET /v1/matches` |
| 07 | [07-group-tables-list.png](./07-group-tables-list.png) | **Ghép Bàn (Group Tables)**: Nút `+ Tạo bàn`, filter chips, danh sách card bàn (`BiaCraft Thảo Điền • Còn 3/6 chỗ`, `The Gin House Q1 • Còn 1/4 chỗ`), host `KYC ✓`, avatar thành viên, nút `Xin nhập bàn` / `Chờ duyệt`. | `GET /v1/tables`, `POST /v1/tables`, `POST /v1/tables/:id/join`, `PATCH /v1/tables/:id/members/:userId` |
| 08 | [08-realtime-chat-chot-keo.png](./08-realtime-chat-chot-keo.png) | **Realtime Chat & Chốt Kèo**: Header `Minh Anh KYC ✓ • Đang Lên Đèn • Trực tuyến`, bong bóng chat 2 chiều, thẻ tương tác `Chốt Kèo 🍻` (`2/2 người đã xác nhận • Đã Chốt Kèo ✓`), quick replies (`Tới liền!`, `Đang kẹt xe`, `Gọi món trước đi`). | `GET/POST /v1/conversations/:id/messages`, `POST /v1/conversations/:id/chot-keo`, `WS /realtime` |
| 09 | [09-campuchia-bill-vietqr.png](./09-campuchia-bill-vietqr.png) | **Chia tiền Campuchia & VietQR**: Tổng bill `1.600.000 VNĐ`, mỗi người `400.000 VNĐ`, mã QR VietQR (`MB Bank • 0901234567 • ND: ZOMATE KEO84`), nút `Lưu mã QR`, danh sách trạng thái 4 thành viên (`Chủ bàn`, `Đã chuyển ✓`, `Tôi đã chuyển`, `Chờ chuyển`). | `POST /v1/bills`, `GET /v1/bills/:id`, `PATCH /v1/bills/:id/items/:userId/paid` |
| 10 | [10-safety-checkin-share-trip.png](./10-safety-checkin-share-trip.png) | **An Toàn Về Nhà & Share Trip 12h**: Banner *"Đã uống rượu, bia — Không lái xe"*, 3 nút gọi xe (`Grab`, `Xanh SM`, `Be`), toggle `Đang chia sẻ trực tiếp`, mini map lộ trình, copy link `zomate.vn/trip/9a8b`, CTA `Đã về nhà an toàn ✓ (+2 Trust)` & `Gửi tín hiệu SOS`. | `POST /v1/safety/checkin`, `POST /v1/safety/share-trip`, `GET /v1/safety/share-trip/:token`, `POST /v1/safety/sos` |
| 11 | [11-post-meetup-review.png](./11-post-meetup-review.png) | **Đánh Giá Ẩn Danh 2 Chiều**: Card người gặp `Minh Anh • KYC ✓`, 5 sao đánh giá, chips nhận xét (`Đúng giờ`, `Vui vẻ`, `Sòng phẳng`, `Lịch sự`, `Không ép uống`), textarea ghi chú, pill `Đánh giá ẩn danh 2 chiều`, nút `Gửi đánh giá` & `Báo cáo vi phạm`. | `POST /v1/reviews`, `GET /v1/reviews/me`, `POST /v1/reports` |

---

## 💻 Chi tiết 6 Màn Hình Desktop Web App (`desktop/`) & Luồng KYC QR Handoff

| # | File Mockup | Màn hình & Bố cục Desktop chi tiết | Backend API / Realtime Sync |
| --- | --- | --- | --- |
| D1 | [01-desktop-login-age-gate.png](./desktop/01-desktop-login-age-gate.png) | **Desktop Login & 18+ Age Gate**: Split-screen 2 cột: Trái là hero ZÔMATE + pills (`KYC 100%`, `Ẩn vị trí 300m`, `VietQR Campuchia`) + banner 18+; Phải là form SĐT `+84`, 6 ô OTP, Google Login. | `POST /v1/auth/otp/request`, `POST /v1/auth/otp/verify`, `POST /v1/auth/google` |
| D2 | [02-desktop-kyc-qr-handoff.png](./desktop/02-desktop-kyc-qr-handoff.png) | **Web-to-Mobile KYC QR Handoff**: Card 2 cột: Trái là 3 bước hướng dẫn (`Mở Camera ĐT` → `Quét QR` → `Tự động đồng bộ về Web`), trạng thái `● Đang chờ quét từ điện thoại...`, nút `Sao chép link KYC`; Phải là mã QR `zomate.vn/kyc/8f92a` + timer `04:52`. | `POST /v1/kyc/submit` (từ Mobile link), `GET /v1/kyc/status` / `WS /realtime` |
| D3 | [03-desktop-discovery-radar.png](./desktop/03-desktop-discovery-radar.png) | **Desktop Discovery & Live Geo-Radar**: Left sidebar 5 mục + widget `Đang Lên Đèn • 05:42:18`; giữa là Swipe Card `Minh Anh, 24 • 450m`; phải là Geo-Radar Map Quận 1 + strip `Top 3 Quán Trung Tâm`. | `GET /v1/discovery/deck`, `GET /v1/geo/nearby`, `GET /v1/venues/midpoint` |
| D4 | [04-desktop-group-tables.png](./desktop/04-desktop-group-tables.png) | **Desktop Ghép Bàn (Group Tables)**: Left sidebar, filter bar + nút `+ Tạo bàn mới`, cột giữa danh sách bàn (`BiaCraft Thảo Điền 3/6`, `The Gin House Q1 1/4`), cột phải panel chi tiết thành viên & duyệt yêu cầu. | `GET /v1/tables`, `POST /v1/tables`, `POST /v1/tables/:id/join`, `PATCH /v1/tables/:id/members/:userId` |
| D5 | [05-desktop-chat-vietqr.png](./desktop/05-desktop-chat-vietqr.png) | **Desktop 3-Column Chat & VietQR**: Cột 1 danh sách hội thoại; Cột 2 khung chat + thẻ `Chốt Kèo 🍻 • 21:30 • 4/4 xác nhận ✓` + quick replies; Cột 3 Panel `Chia tiền Campuchia` + mã QR `MB Bank • ZOMATE KEO84`. | `GET/POST /v1/conversations/:id/messages`, `POST /chot-keo`, `POST /v1/bills`, `WS /realtime` |
| D6 | [06-desktop-safety-review.png](./desktop/06-desktop-safety-review.png) | **Desktop An Toàn Về Nhà & Đánh Giá**: Sidebar + banner *"Đã uống rượu, bia — Không lái xe"*; Cột trái bản đồ Share Trip 12h + copy link `zomate.vn/trip/9a8b` + Grab/Xanh SM/Be + CTA `+2 Trust`; Cột phải card `Đánh giá sau kèo` ẩn danh 2 chiều. | `POST /v1/safety/checkin`, `POST /v1/safety/share-trip`, `POST /v1/reviews`, `POST /v1/reports` |

