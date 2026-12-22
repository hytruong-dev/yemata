# Hợp đồng HTTP và realtime

[Trang chủ](../README.md) · [Luồng sản phẩm](san-pham.md) · [Kiểm thử](kiem-thu.md)

## Tra cứu HTTP

Ghép `http://localhost:4000/api` với cột đường dẫn. Thay `:id` bằng ID tài nguyên, `:reqId` bằng ID yêu cầu vào bàn. Hai probe `/health`, `/ready` và đường dẫn tệp `/uploads/` nằm ngoài bảng. Xem [Swagger local](http://localhost:4000/api/docs) khi API chạy.

| Quyền | Kiểm tra ở tầng HTTP |
| --- | --- |
| Mở | `@Public()` bỏ yêu cầu JWT. Token trên URL, mã OTP hoặc refresh token vẫn có thể bắt buộc. |
| JWT | Đã đăng nhập, `@SkipAgeCheck()` cho phép hoàn tất hồ sơ hoặc thoát. Guard tuổi vẫn chặn tài khoản banned. |
| 18+ | JWT hợp lệ, không bị banned và `isAdultVerified`. |
| KYC | Thêm `KycVerifiedGuard` kiểm tra trạng thái khuôn mặt và yêu cầu xác minh lại. |

Bảng đọc từ decorator trong từng controller. Service còn kiểm tra điều kiện nghiệp vụ như chủ bàn, thành viên phòng hay phiên đang hoạt động. Cột cuối ghi [schema Zod](../backend/packages/shared/src/schemas.ts) truyền vào pipe ở controller. Dấu “—” chỉ việc không thấy pipe đó. Xem controller để biết query bổ sung, cookie, multipart và tham số đường dẫn.

| Controller | Phương thức và đường dẫn | Quyền | Schema |
| --- | --- | --- | --- |
| [auth](../backend/apps/api/src/modules/auth/auth.controller.ts) | `POST /auth/otp/request` | Mở | OtpRequestSchema |
| [auth](../backend/apps/api/src/modules/auth/auth.controller.ts) | `POST /auth/otp/verify` | Mở | OtpVerifySchema |
| [auth](../backend/apps/api/src/modules/auth/auth.controller.ts) | `POST /auth/google` | Mở | GoogleAuthSchema |
| [auth](../backend/apps/api/src/modules/auth/auth.controller.ts) | `POST /auth/refresh` | Mở | OptionalRefreshTokenSchema |
| [auth](../backend/apps/api/src/modules/auth/auth.controller.ts) | `GET /auth/kyc-challenge` | JWT | — |
| [auth](../backend/apps/api/src/modules/auth/auth.controller.ts) | `POST /auth/kyc-liveness/session` | JWT | — |
| [auth](../backend/apps/api/src/modules/auth/auth.controller.ts) | `POST /auth/kyc-liveness/verify` | JWT | VerifyKycLivenessSchema |
| [auth](../backend/apps/api/src/modules/auth/auth.controller.ts) | `GET /auth/kyc-face/status` | JWT | — |
| [auth](../backend/apps/api/src/modules/auth/auth.controller.ts) | `POST /auth/kyc-handoff` | JWT | — |
| [auth](../backend/apps/api/src/modules/auth/auth.controller.ts) | `GET /auth/kyc-handoff/:token/public` | Mở | — |
| [auth](../backend/apps/api/src/modules/auth/auth.controller.ts) | `GET /auth/kyc-handoff/:token` | JWT | — |
| [auth](../backend/apps/api/src/modules/auth/auth.controller.ts) | `POST /auth/kyc-handoff/:token/complete` | Mở | CompleteKycHandoffSchema |
| [auth](../backend/apps/api/src/modules/auth/auth.controller.ts) | `POST /auth/verify-age-kyc` | JWT | VerifyAgeKycSchema |
| [auth](../backend/apps/api/src/modules/auth/auth.controller.ts) | `POST /auth/logout` | JWT | — |
| [chat](../backend/apps/api/src/modules/chat/chat.controller.ts) | `GET /matches` | 18+ | — |
| [chat](../backend/apps/api/src/modules/chat/chat.controller.ts) | `PATCH /matches/:id/confirm-venue` | KYC | ConfirmVenueSchema |
| [chat](../backend/apps/api/src/modules/chat/chat.controller.ts) | `GET /conversations/unread-summary` | 18+ | — |
| [chat](../backend/apps/api/src/modules/chat/chat.controller.ts) | `POST /conversations/:id/read` | 18+ | — |
| [chat](../backend/apps/api/src/modules/chat/chat.controller.ts) | `GET /conversations/:id/messages` | 18+ | — |
| [chat](../backend/apps/api/src/modules/chat/chat.controller.ts) | `POST /conversations/:id/messages` | KYC | SendMessageSchema |
| [chat](../backend/apps/api/src/modules/chat/chat.controller.ts) | `POST /conversations/:id/bill-split` | KYC | BillSplitSchema |
| [discovery](../backend/apps/api/src/modules/discovery/discovery.controller.ts) | `GET /discovery/feed` | 18+ | DiscoveryQuerySchema |
| [group-table](../backend/apps/api/src/modules/group-table/group-table.controller.ts) | `GET /tables` | 18+ | GeoQuerySchema |
| [group-table](../backend/apps/api/src/modules/group-table/group-table.controller.ts) | `POST /tables` | KYC | CreateGroupTableSchema |
| [group-table](../backend/apps/api/src/modules/group-table/group-table.controller.ts) | `POST /tables/:id/requests` | KYC | CreateTableRequestSchema |
| [group-table](../backend/apps/api/src/modules/group-table/group-table.controller.ts) | `GET /tables/:id/requests` | 18+ | — |
| [group-table](../backend/apps/api/src/modules/group-table/group-table.controller.ts) | `PATCH /tables/:id/requests/:reqId` | KYC | DecideTableRequestSchema |
| [live-session](../backend/apps/api/src/modules/live-session/live-session.controller.ts) | `GET /sessions/live` | 18+ | — |
| [live-session](../backend/apps/api/src/modules/live-session/live-session.controller.ts) | `POST /sessions/live` | KYC | UpsertLiveSessionSchema |
| [live-session](../backend/apps/api/src/modules/live-session/live-session.controller.ts) | `POST /sessions/live/extend` | KYC | — |
| [live-session](../backend/apps/api/src/modules/live-session/live-session.controller.ts) | `DELETE /sessions/live` | 18+ | — |
| [media](../backend/apps/api/src/modules/media/media.controller.ts) | `POST /media/upload` | JWT | — |
| [media](../backend/apps/api/src/modules/media/media.controller.ts) | `POST /media/kyc-handoff/:token/upload` | Mở | — |
| [profile](../backend/apps/api/src/modules/profile/profile.controller.ts) | `GET /profile/me` | 18+ | — |
| [profile](../backend/apps/api/src/modules/profile/profile.controller.ts) | `PATCH /profile/me` | 18+ | UpdateProfileSchema |
| [profile](../backend/apps/api/src/modules/profile/profile.controller.ts) | `DELETE /profile/me` | JWT | — |
| [safety](../backend/apps/api/src/modules/safety/safety.controller.ts) | `POST /safety/share-link` | 18+ | CreateSafetyLinkSchema |
| [safety](../backend/apps/api/src/modules/safety/safety.controller.ts) | `GET /safety/share-link/:token` | Mở | — |
| [safety](../backend/apps/api/src/modules/safety/safety.controller.ts) | `GET /safety/ride-links` | 18+ | — |
| [safety](../backend/apps/api/src/modules/safety/safety.controller.ts) | `POST /matches/:id/review` | 18+ | CreateReviewSchema |
| [safety](../backend/apps/api/src/modules/safety/safety.controller.ts) | `POST /safety/reports` | 18+ | CreateReportSchema |
| [swipe](../backend/apps/api/src/modules/swipe/swipe.controller.ts) | `GET /swipes/incoming` | 18+ | — |
| [swipe](../backend/apps/api/src/modules/swipe/swipe.controller.ts) | `POST /swipes` | KYC | CreateSwipeSchema |
| [swipe](../backend/apps/api/src/modules/swipe/swipe.controller.ts) | `POST /swipes/rewind` | KYC | — |
| [venue](../backend/apps/api/src/modules/venue/venue.controller.ts) | `GET /venues/nearby` | 18+ | GeoQuerySchema |
| [venue](../backend/apps/api/src/modules/venue/venue.controller.ts) | `GET /venues/midpoint` | 18+ | MidpointQuerySchema |

## Một lượt tích hợp

1. Gửi `POST /auth/otp/request` với `phone` rồi `POST /auth/otp/verify` với cùng số và `code` dạng chuỗi 6 ký tự. Luồng Google nhận `idToken`. Gửi `Authorization: Bearer <accessToken>` hoặc cookie `access_token`. Khi access token hết hạn, gọi `POST /auth/refresh` và cập nhật cặp token.
2. Hoàn tất xác nhận tuổi và KYC theo [luồng giao diện](san-pham.md). Không dùng URL selfie mẫu để thay cho phiên liveness. Xem [enum](../backend/packages/shared/src/enums.ts) trước khi gửi dữ liệu.
3. Với tài khoản thử đủ quyền, gọi `POST /sessions/live`. Ví dụ dưới dùng điểm giả lập và bán kính tính bằng mét.

```json
{
  "timeSlot": "tonight",
  "vibeCategory": "craft_beer",
  "billPolicy": "campuchia",
  "statusQuote": "Tìm nhóm trò chuyện",
  "lat": 10.77,
  "lng": 106.70,
  "searchRadiusMeters": 3000
}
```

4. Gọi `GET /discovery/feed?radius=3000&vibe=all&limit=20`. Feed dùng vị trí phiên của người gọi. `GET /tables` và `GET /venues/nearby` nhận `lat`, `lng` trong query. Tránh ghi query vị trí vào log. `GET /venues/midpoint` nhận hai cặp `latA/lngA` và `latB/lngB`. Với match, ưu tiên gợi ý do backend tính để giữ kín tọa độ người kia.
5. Gửi `POST /swipes` với `{"targetId":"<UUID người kia>","action":"like"}`. Các lựa chọn khác gồm `pass` và `super_invite`. `inviteNote` tối đa 100 ký tự. Sau khi hai bên thích nhau, lấy ID từ `GET /matches`.
6. Hai bên gửi `PATCH /matches/:id/confirm-venue` với cùng `venueId` và `scheduledTime` dạng ISO UTC, ví dụ `2030-06-01T12:00:00Z`. Kiểm tra `bothConfirmed`. Với bàn nhóm, người xin vào gửi `POST /tables/:id/requests`, chủ bàn lấy danh sách rồi PATCH yêu cầu với `{"status":"approved"}` hoặc `{"status":"rejected"}`.
7. Lấy lịch sử bằng `GET /conversations/:id/messages?roomType=table&limit=50`. ID là ID bàn hoặc match tương ứng. Đọc lịch sử cập nhật mốc đã đọc. Khi gửi tin, đặt `roomType` trong body, mặc định `match`. Ví dụ `{"roomType":"table","msgType":"text","content":"Mình đã đến."}`. Tin dài tối đa 1.000 ký tự.
8. Để chia hóa đơn, gửi `roomType`, `totalAmountVnd`, `participantCount`, `bankId`, `accountNumber` dạng chuỗi và `accountName` tới `bill-split`. Schema cho phép 2–20 người và tổng 1.000–500.000.000 đồng. Kiểm tra số tiền làm tròn và người nhận trước khi hiển thị QR.
9. Tạo link an toàn bằng `{"matchId":"<UUID>","checkInNow":true}`. Dùng `shareUrl` để mở trang công khai. Khi đánh giá, gửi `didMeet` và tùy trường hợp `positiveBadges` hoặc `negativeFlag`. Báo cáo riêng cần `reportedUserId` và `reason`, mặc định `blockUser=true`.

## Socket.IO

[Client](../frontend/src/lib/socket.ts) kết nối namespace `/realtime` bằng transport WebSocket và `auth: { token }`. [Gateway](../backend/apps/api/src/modules/chat/chat.gateway.ts) kiểm JWT, tuổi và trạng thái banned khi kết nối. Client đăng ký listener trước khi vào phòng.

| Chiều | Event | Dữ liệu hoặc tác dụng |
| --- | --- | --- |
| Gửi | `room:join` | `{roomId, roomType}`. Server kiểm tra thành viên, trả ack có `ok` và tên phòng khi thành công. |
| Gửi | `chat:send` | `{roomId, roomType, msgType, content}`. Kiểm tra ack `ok` trước khi đánh dấu gửi thành công. |
| Nhận | `chat:message` | Tin của phòng. Dùng ID tin để tránh hiển thị trùng với ack hoặc lịch sử. |
| Nhận | `notification`, `match:created`, `table:join_request`, `kyc:handoff_completed` | Thông báo cá nhân. Tải lại tài nguyên liên quan khi cần. |

Sau reconnect, vào lại phòng và đọc lịch sử qua HTTP để bù sự kiện bị lỡ. Không giả định guard HTTP áp dụng cho Socket.IO. Kiểm thử riêng quyền gửi qua cả hai kênh.

## Khi gặp lỗi

[Filter](../backend/apps/api/src/common/filters/all-exceptions.filter.ts) trả các trường `statusCode`, `code`, `message`, `timestamp`, `path` và có thể có `detail`, `errors`. Dùng `code` để rẽ nhánh, chỉ hiển thị thông báo phù hợp. Che token và vị trí trong `path` trước khi gửi log hỗ trợ.

- **400** — kiểm tra tên enum, số thay vì chuỗi trong JSON, UUID, thời gian và lỗi từng trường.
- **401** — [client](../frontend/src/lib/api/client.ts) gộp các lần refresh đang chờ và thử lại có giới hạn. Nếu thất bại, đăng nhập lại.
- **403** — kiểm tra tuổi, KYC, trạng thái tài khoản và tư cách thành viên. Refresh token không cấp thêm quyền nghiệp vụ.
- **429** — phân biệt hạn mức thao tác với giới hạn request chung. Tránh tự gửi lại liên tục.
- **503** — kiểm tra `/ready` và dịch vụ liên quan đến thao tác, chẳng hạn bộ xử lý ảnh.
