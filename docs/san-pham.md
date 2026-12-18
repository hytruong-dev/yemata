# Từ đăng nhập đến đánh giá sau cuộc hẹn

[Trang chủ](../README.md) · [API](api.md) · [Kiến trúc](kien-truc.md)

YÊMATA có hai cách gặp nhau. Hai cá nhân thích nhau tạo một **match**. Một **bàn nhóm** do chủ bàn mở và duyệt từng yêu cầu. Cả hai dùng chung giao diện chat và chia tiền. Xác nhận quán hai chiều và đánh giá theo match dùng ID match riêng. Không lấy ID bàn thay cho ID match.

> Dành cho người từ 18 tuổi. Tôn trọng lựa chọn của từng người, không ép uống. Đã uống rượu, bia — Không lái xe.

## Bản đồ màn hình

Đối chiếu [11 mockup mobile và 6 desktop](../design-ux-ui/README.md) với [App Router](../frontend/src/app/) và [các view](../frontend/src/components/organisms/). Cột cuối chỉ ra API liên quan để tra cứu khi sửa tính năng.

| Màn hình | Đường dẫn và component | Nghiệp vụ |
| --- | --- | --- |
| 01 | `/login` · LoginAgeGateView | OTP hoặc Google, xác định bước xác nhận tuổi |
| 02 | `/kyc` · KycProfileView, `/kyc/handoff/[token]` | Hồ sơ, camera, xác minh trên điện thoại |
| 03 | `/lenden` · LenDenHomeView | Tạo, xem, gia hạn hoặc tắt `sessions/live` |
| 04 | `/` và `/discover` · DiscoverySwipeView | `discovery/feed`, vuốt, hoàn tác và lời mời đến |
| 05 | `/radar` · GeoRadarPanel | Đọc `candidates` và `nearbyGroupTables` từ cùng feed, giới hạn 30 |
| 06 | `/match` · MatchMidpointView | Danh sách match, gợi ý quán và xác nhận địa điểm |
| 07 | `/tables` · GroupTablesView | Tìm bàn, mở bàn, xin vào và duyệt yêu cầu |
| 08–09 | `/chat` · ChatVietQrView | Lịch sử, realtime, chốt kèo, tin chia tiền VietQR |
| 10–11 | `/safety` · SafetyReviewView | Tạo link, gọi xe, đánh giá và báo cáo |
| Công khai | `/s/[token]` | Xem thông tin được chia sẻ trong thời hạn link |
| Tài khoản | `/settings` · SettingsView | Quản lý hồ sơ và phiên tài khoản |

## Ba trạng thái cần phân biệt

- **Đã đăng nhập** nghĩa là có phiên xác thực. Người chưa xác nhận đủ tuổi vẫn cần truy cập các bước onboarding. `/profile/me` khi đọc yêu cầu 18+.
- **Đã xác nhận 18+** cho phép dùng các tuyến thông thường. Một số thao tác vẫn cần xác minh khuôn mặt. Ví dụ xem danh sách bàn và gửi đơn vào bàn có yêu cầu khác nhau.
- **KYC hợp lệ** được kiểm tra lại khi tương tác. Tài khoản đã xác minh có thể cần quét lại. Kiểm tra cờ yêu cầu xác minh lại và lý do từ backend trước khi hiển thị hướng dẫn. Xem [guard KYC](../backend/apps/api/src/common/guards/kyc-verified.guard.ts).

### Quét trực tiếp và chuyển sang điện thoại

1. Giải thích mục đích GPS, selfie và xin đồng ý riêng. Nếu từ chối camera, hướng dẫn cấp quyền hoặc chuyển thiết bị. Không tự đánh dấu xác minh xong.
2. Với luồng trực tiếp, tạo phiên `kyc-liveness/session`. [MediaPipe](../frontend/src/lib/liveness/mediapipe-liveness.ts) theo dõi cử động và cử chỉ. Gửi ảnh qua media và kết quả từng bước cùng `sessionId` đến `kyc-liveness/verify`. Phiên có hạn 300 giây theo cấu hình chung.
3. [Backend sinh trắc](../backend/apps/api/src/modules/face-biometrics/face-biometrics.service.ts) kiểm tra số khuôn mặt và chất lượng ảnh. Mẫu đặc trưng có 128 chiều. Đối chiếu 1:1 dùng khoảng cách Euclid, ngưỡng khớp 0,5. Phân biệt đăng ký mẫu lần đầu với đối chiếu mẫu cũ. Check-in tối nay là tùy chọn và không tự tạo mẫu mới.
4. Với desktop, tạo `kyc-handoff`. Điện thoại đọc trạng thái công khai, tải ảnh theo token và gọi `complete`. Desktop kiểm tra trạng thái theo token, sau đó tải lại thông tin xác thực. Kiểm tra tuổi riêng kể cả khi đã hoàn tất selfie. Link chứa quyền tạm thời, tránh đưa vào ảnh chụp hỗ trợ.

## Tìm mã cần sửa

[AppProviders](../frontend/src/providers/app-providers.tsx) bọc React Query, AuthProvider và FaceKycGateProvider. Query mặc định giữ dữ liệu mới trong 15 giây, thử lại một lần và tắt refetch khi focus. Mỗi màn hình có thể ghi đè các giá trị này. Khi một thao tác đổi dữ liệu ở nhiều màn hình, kiểm tra các query key liên quan, nhất là feed, radar và số tin chưa đọc.

Đi từ `app/<route>/page.tsx` đến view, rồi [API client theo miền](../frontend/src/lib/api/) và [controller](../backend/apps/api/src/modules/). Khi thêm trường, cập nhật schema, DTO Swagger, kiểu phía web, xử lý lỗi và test cùng lúc. Kiểm tra [UI có sẵn](../frontend/src/components/ui/) trước khi thêm component.

## Ranh giới tính năng

- **Chia tiền** tạo tin nhắn và QR. Với 100.000 đồng chia 3, mỗi phần được làm tròn lên 34.000 đồng. Tổng ba phần là 102.000 đồng, cần thống nhất cách xử lý chênh lệch. YÊMATA không giữ tiền. Không suy ra đã thanh toán từ việc tạo QR.
- **An toàn** lưu thông tin cuộc hẹn và người đi cùng tại thời điểm tạo link. API hiện có link 12 giờ và liên kết gọi xe. Chưa thấy tuyến riêng để phát hành trình GPS liên tục hoặc gửi SOS trong controller.
- **Đánh giá** dùng `didMeet`, huy hiệu và cờ tiêu cực. Không gửi số sao theo mockup vào schema này. [Ghi chú tích hợp cũ](../frontend/docs/) hữu ích để hiểu các thay đổi trước đây.
