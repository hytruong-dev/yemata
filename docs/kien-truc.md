# Kiến trúc và vòng đời dữ liệu

[Trang chủ](../README.md) · [API](api.md) · [Vận hành](van-hanh.md) · [Kiểm thử](kiem-thu.md)

## Một request đi qua đâu?

```mermaid
flowchart LR
  Web[Next.js và React Query] -->|HTTP /api| API[NestJS và Fastify]
  Web <-->|Socket.IO /realtime| G[ChatGateway]
  API --> S[Service nghiệp vụ]
  G --> S
  S --> P[(PostgreSQL và PostGIS)]
  S --> R[(Redis GEO, Hash, Set)]
  S --> Q[BullMQ trên Redis]
  Q --> W[Processor trong API]
  W --> P
  W --> R
  S --> N[NotificationService]
  W --> N
  N -->|Redis Pub/Sub| G
  S --> M[Uploads local hoặc Supabase Storage]
```

[Bootstrap](../backend/apps/api/src/main.ts) khởi tạo Fastify, cookie, CORS, multipart, phục vụ tệp, Swagger và adapter Socket.IO qua Redis. [AppModule](../backend/apps/api/src/app.module.ts) đăng ký lần lượt JWT, tuổi, throttling và filter lỗi. Cấu hình throttler chung là 120 lần trong 60 giây, từng route có thể có cấu hình riêng. Các processor được nạp cùng module Nest. Repo hiện không yêu cầu lệnh khởi động worker riêng.

| Nơi lưu | Câu hỏi cần trả lời | Đặc điểm vận hành |
| --- | --- | --- |
| PostgreSQL + PostGIS | Ai sở hữu bản ghi? Bàn còn chỗ không? Người nào nằm trong bán kính? | Lưu trạng thái nghiệp vụ, khóa hàng khi duyệt, lọc không gian bằng `ST_DWithin` |
| Redis | Ai đang ở gần? Đã vuốt ai? Đang có khóa hay OTP nào? | Chứa cả tọa độ chính xác trong GEO, metadata phiên, bộ đếm, khóa và dữ liệu hàng đợi. Không xóa toàn Redis để xử lý lỗi cache. |
| BullMQ | Việc gì cần chạy sau phản hồi hoặc đến hạn? | Có thể trễ khi worker dừng. Kiểm tra trạng thái DB cùng job. |
| Pub/Sub và Socket.IO | Client đang kết nối nào cần cập nhật? | Sự kiện giúp cập nhật nhanh. Khôi phục trạng thái từ HTTP sau mất kết nối. |
| Media | Ảnh đại diện, chat và selfie nằm ở đâu? | [MediaService](../backend/apps/api/src/modules/media/media.service.ts) xử lý mục đích upload và storage. Giới hạn Fastify là một tệp 5 MiB mỗi lần. |

## Lên Đèn và khám phá

[LiveSessionService](../backend/apps/api/src/modules/live-session/live-session.service.ts) kiểm duyệt nội dung, tạo ID và [làm mờ tọa độ](../backend/apps/api/src/common/utils/geo-fuzzing.util.ts) theo phiên. Cùng đầu vào và ID cho cùng điểm hiển thị, lệch 200–400 m. Nếu có selfie tối nay, service đối chiếu với mẫu trước khi thay phiên.

1. Đánh dấu phiên cũ không hoạt động, ghi phiên mới với `exact_location` và `fuzzed_location`. PostGIS dùng thứ tự kinh độ rồi vĩ độ khi tạo điểm.
2. Ghi vị trí thật vào `zomate:live:geo` theo user ID và metadata vào `zomate:live:meta:<userId>`. Hash có TTL. Xóa thành viên GEO là thao tác riêng. Không đưa Redis hoặc bản sao lưu vào vùng truy cập công khai.
3. Phiên mới hết hạn ở mốc sớm hơn giữa sau 6 giờ và 03:00 kế tiếp theo UTC+7. Ví dụ bật lúc 18:00 thì hết lúc 00:00, bật lúc 23:30 thì hết lúc 03:00. Gia hạn cộng 2 giờ vào hạn hiện tại và đặt lại job, có thể vượt 03:00.
4. [DiscoveryService](../backend/apps/api/src/modules/discovery/discovery.service.ts) cần phiên đang hoạt động. `GEOSEARCH` thu hẹp tập ứng viên. Service lấy thêm danh sách đã vuốt và lời mời ưu tiên từ Redis, sau đó truy vấn PostGIS để lọc và lấy thông tin hồ sơ. Lỗi GEO có nhánh dự phòng, nhưng các lệnh Redis khác vẫn có thể lỗi.
5. SQL loại bản thân, người đã vuốt, tài khoản không active, phiên hết hạn, người bị chặn theo cả hai chiều và cặp đã match trong 24 giờ. Áp dụng bán kính, gu, giờ, giới tính, KYC. Truy vấn lấy tối đa 60 ứng viên trước khi xếp hạng. Bàn gần đó được truy vấn riêng.
6. Radar lấy tọa độ đã làm mờ. Khoảng cách công khai làm tròn 0,1 km, dưới 500 m dùng nhãn `< 500m` và giá trị 0,5 km. Khi thêm trường trả về, kiểm cả tọa độ lồng nhau, khoảng cách và dữ liệu suy ra.

**Cách tính điểm** — khoảng cách chiếm 35%, gu 30%, thời gian 20%, uy tín 15%. Khoảng cách giảm tuyến tính từ 100 về 0 tại rìa bán kính. Cùng gu được 100, khác gu 30. Cùng khung giờ được 100, khác giờ 50. KYC cộng 10 vào thành phần uy tín, tối đa 100. Check-in tối nay cộng thêm 3 vào tổng, tối đa 100.

Ví dụ cách 1,5 km trong bán kính 3 km, cùng gu, khác giờ, Trust 85 và đã KYC, chưa check-in tối nay. Điểm bằng `0,35 × 50 + 0,30 × 100 + 0,20 × 50 + 0,15 × 95 = 71,75`. Super Invite lên trước, sau đó mới sắp theo điểm. Đây là điểm xếp hạng trong tập được lấy, không phải xác suất hai người sẽ gặp nhau.

## Vuốt, ghép đôi và xác nhận

```mermaid
sequenceDiagram
  participant A as Người vuốt
  participant S as SwipeService
  participant R as Redis
  participant Q as BullMQ
  participant D as PostgreSQL
  A->>S: POST /api/swipes
  S->>R: Kiểm hạn mức và cập nhật tập đã xem
  S->>Q: persist-swipe
  Q-->>D: Processor ghi lịch sử bất đồng bộ
  alt pass
    S-->>A: Không ghép đôi
  else like hoặc super_invite
    S->>R: Kiểm tra lượt thích chiều ngược lại
    opt Cần kiểm tra lịch sử
      S->>D: Đọc lượt thích đã lưu
    end
    opt Hai phía cùng thích
      S->>D: Tìm hoặc tạo match và tra quán
      S-->>A: ID match và gợi ý
    end
  end
```

[SwipeService](../backend/apps/api/src/modules/swipe/swipe.service.ts) tách ghi lịch sử khỏi xử lý ghép đôi. Vì thế lúc vừa nhận phản hồi, bảng `swipes` có thể chưa có dòng tương ứng. Hạn mức Free theo [hằng số](../backend/packages/shared/src/constants.ts) là 50 lượt/giờ và 30 lượt/ngày, Super Invite 1 lần/ngày. Trên cùng ngày, ngưỡng ngày có thể chặn trước ngưỡng giờ.

[VenueService](../backend/apps/api/src/modules/venue/venue.service.ts) tính điểm giữa bằng helper, dùng PostGIS tìm quán trong 1.500 m, loại quán bị đưa vào danh sách đen và quán dưới 4,0 điểm. Ưu tiên quán đang mở, có thể bù bằng quán khác nếu chưa đủ ba. Có thể không có quán phù hợp.

[ChatService](../backend/apps/api/src/modules/chat/chat.service.ts) lưu xác nhận của từng bên. Đổi quán đặt lại xác nhận phía kia. Điều kiện `sameProposal` so sánh ID quán, nên cần kiểm tra riêng trường hợp chỉ đổi giờ. Khi cả hai xác nhận, trạng thái thành `confirmed` và service lên lịch nhắc. [SafetyService](../backend/apps/api/src/modules/safety/safety.service.ts) có thể chuyển cuộc hẹn đã xác nhận sang `checked_in` khi tạo link với `checkInNow`.

## Bàn nhóm và chỗ cuối cùng

[decideRequest](../backend/apps/api/src/modules/group-table/group-table.service.ts) dùng [khóa Redis](../backend/apps/api/src/infrastructure/redis/redis.service.ts) `zomate:lock:table:<tableId>` với `SET NX PX`. Mã Lua so token trước khi nhả khóa. Trong transaction PostgreSQL, service khóa bản ghi bàn và yêu cầu bằng `FOR UPDATE`, kiểm tra chủ bàn và trạng thái `pending`.

- Từ chối chuyển đơn sang `rejected`, giữ nguyên số chỗ.
- Chấp thuận yêu cầu bàn `open` và `filled_slots < max_slots`. Cập nhật đơn, cộng một vào số chỗ đã nhận và ghi tin hệ thống. Chỗ cuối chuyển bàn sang **closed** dù schema còn cho phép giá trị `full`.
- `current_members` là số người ban đầu. Khi tính chỗ còn nhận, dùng `max_slots - filled_slots`. Quyền chat bàn thuộc chủ bàn hoặc người có đơn approved.

Thông báo diễn ra sau phần cập nhật. Nếu client mất phản hồi, đọc lại trạng thái đơn trước khi thử lại. DB không có ràng buộc trực tiếp `filled_slots <= max_slots` trong migration đầu, nên mọi đường ghi mới cần giữ điều kiện này.

## Bản đồ 15 bảng

Xem [schema nền](../backend/apps/api/drizzle/0001_initial_schema.sql), [mốc đọc](../backend/apps/api/drizzle/0002_conversation_reads.sql), [rủi ro KYC và check-in](../backend/apps/api/drizzle/0003_kyc_hybrid_risk_and_checkin.sql) và [sinh trắc](../backend/apps/api/drizzle/0004_kyc_face_biometric_match.sql).

| Bảng | Quan hệ và điều kiện cần nhớ |
| --- | --- |
| `users`, `refresh_tokens`, `kyc_face_verifications` | Người dùng gắn với phiên xác thực và lịch sử kiểm tra khuôn mặt. Phân biệt tuổi, KYC và trạng thái tài khoản. |
| `live_sessions`, `swipes` | Một người có thể có nhiều phiên theo thời gian. Khóa duy nhất lượt vuốt gồm người vuốt, mục tiêu và phiên. |
| `venues`, `matches` | Hai user ID và quán được chọn nếu có. Vị trí quán tách khỏi vị trí người dùng. |
| `group_tables`, `table_requests` | Chủ bàn thuộc users. Một đơn cho mỗi cặp bàn và người xin vào. |
| `messages`, `conversation_reads` | Tin thuộc đúng một match hoặc một bàn theo ràng buộc XOR. Mốc đọc thuộc từng người và phòng. |
| `reviews`, `blocks`, `reports` | Mỗi người đánh giá một lần trên một match. Chặn và báo cáo có hướng, được lưu riêng. |
| `safety_checkins` | Token duy nhất, thời hạn, thông tin địa điểm và bản chụp thông tin người đi cùng. |

## Tác vụ nền và thời hạn

Tên lấy từ [queues.ts](../backend/apps/api/src/common/constants/queues.ts). Các mốc là lịch dự kiến. Độ trễ thực phụ thuộc worker.

| Hàng đợi | Khi nào và kiểm tra gì |
| --- | --- |
| [live-session-queue](../backend/apps/api/src/modules/live-session/live-session.processor.ts) | Nhắc trước 30 phút nếu còn thời gian, hết hạn thì tắt phiên và dọn Redis, sau 24 giờ đặt `exact_location=NULL` và ghi `gps_purged_at`. |
| [swipe-persist-queue](../backend/apps/api/src/modules/swipe/swipe.processor.ts) | Lưu lượt vuốt từ payload của job. Kiểm tra độ trễ khi đối soát Redis với DB. |
| [group-table-queue](../backend/apps/api/src/modules/group-table/group-table.processor.ts) | Đóng bàn theo hạn 4 giờ. Bàn có thể đóng sớm khi đã đủ chỗ. |
| [meetup-lifecycle-queue](../backend/apps/api/src/modules/safety/meetup-lifecycle.processor.ts) | Hết hạn đề xuất chưa chốt sau 6 giờ, nhắc trước hẹn 30 phút và gợi ý đánh giá sau hẹn 12 giờ. Processor kiểm tra trạng thái trước khi gửi. |

[TrustScoreService](../backend/apps/api/src/modules/profile/trust-score.service.ts) dùng thang 0–100. Mốc ban đầu 85, thưởng KYC 15, đánh giá tích cực cộng 2, vắng mặt trừ 15. Dưới 50 có mốc hạn chế 7 ngày. Hai người báo cáo độc lập thuộc nhóm nghiêm trọng có thể dẫn tới khóa tài khoản. Nhóm này gồm `booking_bar_scam`, `harassment` và `forced_drinking`. Kiểm tra trạng thái thực tế trong DB khi xử lý khiếu nại, kể cả thời điểm hết hạn hạn chế.

[Xóa tài khoản](../backend/apps/api/src/modules/profile/profile.service.ts) dọn một số khóa Redis, đặt cờ chặn 24 giờ và xóa dòng users. Dữ liệu liên quan phụ thuộc từng khóa ngoại. Cần kiểm chứng riêng file ảnh, cache, dữ liệu sao chép và bản sao lưu.
