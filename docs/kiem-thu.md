# Kiểm thử và những điểm cần xác minh

[Trang chủ](../README.md) · [Môi trường local](van-hanh.md) · [Kiến trúc](kien-truc.md) · [API](api.md)

## Kiểm thử tự động

Từ `backend/` sau khi cài dependency và build shared, chạy các lệnh sau.

```powershell
pnpm typecheck
pnpm --filter @yemata/api test
```

[Vitest](../backend/apps/api/vitest.config.ts) tìm `*.spec.ts`. Tại lần đối chiếu `8fb3724`, 24/24 unit test đạt trong 5 file gồm auth-domain (8), sms-otp (8), geo-fuzzing (4), discovery (2) và live-session (2). Kết quả này chưa kiểm chứng nhà cung cấp SMS thật, hiệu năng, camera hay luồng tích hợp.

Từ `frontend/` chạy `pnpm typecheck` và `pnpm build`. Kiểm thử giao diện với hai phiên trình duyệt độc lập, thêm thiết bị có camera nếu kiểm tra QR.

**E2E có thay đổi dữ liệu.** [Script E2E](../backend/apps/api/test/api-e2e.ts) gọi API ở `127.0.0.1:4000` và truy cập trực tiếp DB, Redis, có xóa tài khoản thử. Chỉ chạy khi API và script cùng trỏ đến hạ tầng thử nghiệm tách biệt, OTP cấu hình thử nghiệm và không có dữ liệu người dùng. Từ `backend/`, khi API đã sẵn sàng, chạy `pnpm --filter @yemata/api exec tsx test/api-e2e.ts`. Vitest không tự chạy script này.

## Kịch bản nghiệm thu

Chuẩn bị A, B và C là tài khoản thử đủ tuổi, ở gần nhau bằng vị trí mô phỏng và có quyền sử dụng dữ liệu thử. Dùng phiên riêng cho từng người. Chỉ ghi lại mã lỗi, trạng thái và thời điểm đã loại thông tin nhận dạng.

| Ca | Thao tác | Điều kiện đạt |
| --- | --- | --- |
| 01. Tuổi và KYC | Đăng nhập khi chưa xác nhận tuổi, thử đọc hồ sơ. Sau đó thử tài khoản đủ tuổi chưa KYC xem và tạo bàn. | Chặn hồ sơ trước xác nhận tuổi. Sau xác nhận, xem được danh sách nhưng tạo bàn yêu cầu KYC. |
| 02. Handoff | A tạo link trên máy tính, hoàn tất trên điện thoại. Thử dùng lại link đã hoàn tất hoặc hết hạn. | Desktop nhận trạng thái mới, token cũ không được ghi ảnh lần nữa. Kiểm tra riêng trạng thái tuổi. |
| 03. Geo | A và B bật phiên. So sánh feed, radar, lời mời đến và bàn với dữ liệu giả lập nội bộ. | Cùng phiên cho điểm ổn định, lệch 200–400 m. Không lộ điểm thật. Kiểm tra hai phía mốc 500 m. |
| 04. Ghép đôi | A like B, B like A. Đọc danh sách và lịch sử sau khi job ghi xong. | Hai phía thấy cùng ID match. Kiểm riêng trường hợp cả hai vuốt đồng thời để phát hiện match trùng. |
| 05. Chốt kèo | A đề xuất, B thay quán, A xác nhận lại. Lặp lại với cùng quán khác giờ. | Đổi quán cần xác nhận lại. Ghi nhận hành vi khi chỉ đổi giờ và đối chiếu kỳ vọng sản phẩm. |
| 06. Chỗ cuối | A mở bàn còn một chỗ. B và C cùng xin vào, A duyệt hai đơn đồng thời. | Chỉ một đơn được duyệt, số chỗ không vượt trần. Người còn lại không vào được phòng qua cả HTTP và socket. |
| 07. Chat | Gửi tin, ngắt kết nối, gửi tin từ phía kia rồi kết nối lại và mở lịch sử. | Tin xuất hiện đúng một lần sau đồng bộ. Mốc đã đọc cập nhật, số chưa đọc giảm. |
| 08. QR | Chia 100.000 đồng cho 3 người với dữ liệu ngân hàng giả lập. | Mỗi phần 34.000 đồng. Kiểm tra nội dung tin và QR. Không thực hiện giao dịch. |
| 09. An toàn | Tạo link từ match đã chốt với `checkInNow=true`. Mở ẩn danh trước và sau hết hạn. | Chuyển sang `checked_in`, link không còn cung cấp dữ liệu sau hạn. |
| 10. Đánh giá | A đánh giá tốt B rồi gửi lặp. Đọc lại điểm B. | Một đánh giá được lưu, lần hai bị từ chối, điểm chỉ tăng một lần và không vượt 100. |
| 11. Hết phiên | Kiểm tra phiên tự hết, tắt sớm, thay phiên và gia hạn. Quan sát job và DB sau mốc dọn. | Không còn hiển thị phiên cũ, phiên mới vẫn hoạt động, tọa độ thật của phiên hết hạn được dọn đúng hạn. |
| 12. Xóa | Dùng tài khoản thử riêng, gọi `DELETE /api/profile/me` và kiểm tra lại token, DB, Redis, storage. | Token cũ mất quyền. Ghi nhận mọi dữ liệu còn lại, gồm cả ảnh và snapshot. |

## Kiểm tra chỉ đọc trên DB thử

Hai truy vấn dưới trả về số lượng, không đưa vị trí hoặc thông tin cá nhân ra ngoài. Kỳ vọng cả hai bằng 0 sau khi các job đến hạn đã xử lý xong. Truy vấn thứ hai dùng `expires_at`, cần kiểm tra thêm mốc tắt thực tế nếu phiên dừng sớm.

```sql
SELECT COUNT(*) AS overbooked
FROM group_tables
WHERE filled_slots > max_slots;

SELECT COUNT(*) AS overdue_gps
FROM live_sessions
WHERE expires_at < NOW() - INTERVAL '24 hours'
  AND exact_location IS NOT NULL;
```

## Ưu tiên rà soát trước phát hành

Đây là các quan sát từ mã nguồn và đề xuất kiểm tra. Chưa thực hiện audit đầy đủ hoặc đo tải.

| Ưu tiên | Quan sát | Việc cần xác minh |
| --- | --- | --- |
| Cao | [SwipeService](../backend/apps/api/src/modules/swipe/swipe.service.ts) trả `midpoint` khi ghép đôi, trong khi điểm giữa được tính từ vị trí thật. | Đánh giá khả năng suy ra vị trí người kia. Cân nhắc chỉ trả danh sách quán. |
| Cao | [Schema](../backend/packages/shared/src/schemas.ts) có các trường `gpsConsent` và `kycConsent` mặc định true. | Thử thiếu trường, gửi false và từ chối trên UI. Phải có bằng chứng đồng ý chủ động trước khi xử lý dữ liệu. |
| Cao | [Bootstrap](../backend/apps/api/src/main.ts) phục vụ `/uploads/` với cache công khai dài hạn. [Auth storage](../frontend/src/lib/api/auth-storage.ts) lưu cả hai token trong localStorage. | Kiểm tra quyền đọc và thu hồi ảnh KYC, vòng đời bản cache, tác động nếu script trong trang đọc được token. |
| Cao | [Gateway](../backend/apps/api/src/modules/chat/chat.gateway.ts) kiểm JWT và tuổi khi kết nối. HTTP gửi tin có thêm guard KYC. | So sánh quyền hai kênh sau khi tài khoản bị yêu cầu xác minh lại, bị khóa hoặc mất quyền vào phòng. |
| Cao | [SafetyService](../backend/apps/api/src/modules/safety/safety.service.ts) kiểm người tham gia ở nhánh match. Nhánh bàn đọc theo ID bàn. | Kiểm tra người ngoài bàn không tạo được link tiết lộ thông tin giới hạn cho thành viên. |
| Cao | [LiveSessionService](../backend/apps/api/src/modules/live-session/live-session.service.ts) lên lịch dọn GPS bằng ID job theo phiên. Khi tắt sớm có thể đã có job cùng ID. | Đo thời điểm purge thực khi tắt sớm hoặc thay phiên. Kiểm tra cả Redis và DB sau khi worker khởi động lại. |
| Nghiệp vụ | Gia hạn có thể vượt 03:00. Xác nhận quán hiện chỉ so ID quán để giữ xác nhận cũ. | Chốt quy tắc với sản phẩm và bổ sung test biên thời gian. |
| Vận hành | Mục tiêu đường xử lý nhanh dưới 15 ms trong [quy định](../.agents/rules/Yemata-core.md). Feed vẫn đọc DB và Redis. | Đo riêng Redis, SQL, thời gian toàn request và độ trễ queue. Ghi tải, số phiên, p50, p95, p99 và tỷ lệ lỗi trước khi kết luận. |

Khi thay đổi API, cập nhật [bảng quyền](api.md), schema và ví dụ JSON. Khi đổi migration, job hoặc TTL, cập nhật [vòng đời dữ liệu](kien-truc.md) và ca nghiệm thu liên quan.
