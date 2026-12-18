# Cài đặt và vận hành local

[Trang chủ](../README.md) · [API](api.md) · [Kiểm thử](kiem-thu.md)

## Chuẩn bị máy

Dùng Node.js và pnpm. [Backend](../backend/package.json) khai báo pnpm 9.15.0 và dùng Turbo cho hai package `@yemata/shared`, `@yemata/api`. [Frontend](../frontend/package.json) có lockfile độc lập. Để dựng hạ tầng local, cần Docker có Compose. Cổng mặc định cần trống gồm 3000, 4000, 5432 và 6379.

Các đoạn PowerShell bên dưới bắt đầu từ thư mục gốc repo, mỗi cửa sổ chạy một ứng dụng. Nếu đã có file môi trường, kiểm tra đích kết nối trước khi tiếp tục. Không dùng DB hoặc Redis đang phục vụ người dùng.

### Cửa sổ 1 — backend

```powershell
Set-Location backend
node --version
pnpm --version
docker compose version
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
pnpm install --frozen-lockfile
```

Mở `backend/.env`. Đối chiếu [Compose](../backend/docker-compose.yml) với [schema cấu hình](../backend/apps/api/src/common/config/env.validation.ts). API tìm `.env` trong thư mục ứng dụng và `../../.env` nên cần kiểm tra cả `backend/apps/api/.env` nếu có.

| Nhóm | Cấu hình dùng khi phát triển |
| --- | --- |
| PostgreSQL | `DATABASE_URL` trỏ đến DB local với user, password, cổng và tên DB khớp `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT`, `POSTGRES_DB`. Để trống `DIRECT_URL` nếu chỉ dùng một kết nối. `DATABASE_SSL=false` cho Compose mặc định. |
| Redis | `REDIS_HOST=localhost`, `REDIS_PORT=6379`. Compose mặc định không đặt mật khẩu. Giới hạn truy cập cổng hạ tầng trên máy phát triển. |
| HTTP | `PORT=4000`, `API_PUBLIC_URL=http://localhost:4000`, `APP_PUBLIC_URL=http://localhost:3000`. `CORS_ORIGIN` là danh sách origin web phân tách bằng dấu phẩy. |
| Xác thực | Đặt `JWT_ACCESS_SECRET` ngẫu nhiên riêng cho từng môi trường, schema yêu cầu tối thiểu 16 ký tự. Access token mặc định 15 phút. Nếu dùng Google, đặt cùng client ID ở hai ứng dụng. |
| OTP thử nghiệm | `NODE_ENV=development`, `SMS_DRIVER=console`, `SMS_REQUIRE_REAL=false` để tránh gửi SMS thật. Kiểm tra `devOtp` trong phản hồi yêu cầu OTP ở chế độ này. Mã lưu ở Redis 300 giây. |
| Media | `MEDIA_STORAGE_DRIVER=local` để lưu trong `uploads` của tiến trình. Khi dùng Supabase, cấu hình URL, service role và bucket ở backend. Không đưa service role vào biến public. |

Sau khi kiểm tra môi trường, tiếp tục trong cửa sổ 1.

```powershell
pnpm db:up
docker compose ps
```

Chờ cả `postgres` và `redis` báo healthy rồi chạy tiếp.

```powershell
pnpm build
pnpm db:migrate
pnpm db:seed
pnpm dev:api
```

Compose chỉ gắn `0001` cho lần khởi tạo volume PostgreSQL mới. [Migrate](../backend/apps/api/src/infrastructure/database/migrate.ts) ưu tiên `DIRECT_URL` rồi `DATABASE_URL` và chạy **tất cả** file SQL theo tên mỗi lần gọi. Không có bảng theo dõi phiên bản trong script. Xem [SQL](../backend/apps/api/drizzle/) và sao lưu trước khi áp dụng vào DB có dữ liệu. [Seed](../backend/apps/api/src/infrastructure/database/seed.ts) thêm quán mẫu, có thể bỏ qua khi đã có dữ liệu. Chạy build trước để API dùng được package shared.

### Cửa sổ 2 — frontend

```powershell
Set-Location frontend
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
pnpm install --frozen-lockfile
pnpm dev
```

[Web](../frontend/src/lib/env.ts) dùng `NEXT_PUBLIC_API_URL=http://localhost:4000/api`, `NEXT_PUBLIC_WS_URL=http://localhost:4000/realtime` và `NEXT_PUBLIC_APP_URL=http://localhost:3000`. Google dùng `NEXT_PUBLIC_GOOGLE_CLIENT_ID`. Sau khi đổi biến public, khởi động lại dev server hoặc build lại bản phát hành.

### Xác nhận hệ thống

```powershell
Invoke-RestMethod http://localhost:4000/health
Invoke-RestMethod http://localhost:4000/ready
```

[Probe](../backend/apps/api/src/health.controller.ts) đầu kiểm tra tiến trình. Probe sau cần cả `postgresPostgis` và `redis` ở trạng thái `up`, trả HTTP 503 nếu phụ thuộc lỗi. Mở [Swagger](http://localhost:4000/api/docs) và [đăng nhập](http://localhost:3000/login). Kiểm tra OTP thử nghiệm rồi thực hiện [kịch bản hai tài khoản](kiem-thu.md). Dừng hai tiến trình với Ctrl+C và chạy `pnpm db:down` trong `backend` để dừng Compose, giữ volume.

## Chẩn đoán theo triệu chứng

| Dấu hiệu | Thứ tự kiểm tra |
| --- | --- |
| API chạy nhưng thiếu cột KYC hoặc bảng đọc tin | Kiểm tra DB đích của API so với migration. Xác minh cả 0002–0004 đã chạy trên cùng DB. |
| Swagger hoạt động nhưng web lỗi kết nối | Kiểm tra có đúng một tiền tố `/api`, origin chính xác gồm giao thức và cổng, sau đó xem lỗi cookie và CORS. |
| Máy tính mở được QR nhưng điện thoại không tải | `localhost` trên điện thoại trỏ về điện thoại. Dùng địa chỉ HTTPS mà cả hai thiết bị truy cập được, đồng bộ URL web, API, socket và CORS. Kiểm tra quyền camera. |
| Upload được nhưng đối chiếu mặt thất bại | Kiểm tra loại ảnh, khả năng đọc lại ảnh của API và tải mô hình. Bộ giải mã sinh trắc có nhánh JPEG và PNG. |
| Có tin trong lịch sử nhưng không hiện ngay | Kiểm tra token lúc bắt tay, namespace, ack vào phòng, proxy WebSocket và Redis Pub/Sub. |
| Feed đã đổi nhưng DB chưa có swipe | Kiểm tra hàng đợi persist và processor trước khi gửi lại. Theo dõi độ trễ và job lỗi. |

## Trước khi phát hành

Tách bí mật khỏi source, tắt cấu hình OTP thử, kiểm tra URL công khai và vùng lưu ảnh. Xác minh khả năng phục hồi DB và Redis, quyền truy cập upload, hạn lưu GPS và các job bị trễ. Nếu chạy nhiều instance, kiểm tra cùng một ảnh trên hai instance và số lần nhận một event. `/ready` chỉ phản ánh kiểm tra DB và Redis, chưa xác nhận SMS, camera, storage hay processor đang xử lý đúng.
