# YÊMATA — Real-time Location-based Social Drinking & Group Table Platform

YÊMATA (tên thư mục ZoMate) giúp người đủ 18 tuổi tìm bạn gần mình, ghép bàn, thống nhất địa điểm, chia hóa đơn và chia sẻ thông tin cuộc hẹn với người thân. Người dùng bật phiên “Lên Đèn” có thời hạn để tham gia khám phá.

## Tài liệu dự án

| Bạn muốn làm gì? | Bắt đầu từ đâu? |
| --- | --- |
| Chạy web và API, kiểm tra môi trường, xử lý lỗi | [Cài đặt và vận hành](docs/van-hanh.md) |
| Hiểu hành trình người dùng và tìm màn hình cần sửa | [Sản phẩm và frontend](docs/san-pham.md) |
| Theo dõi dữ liệu qua PostgreSQL, Redis, hàng đợi và Socket.IO | [Kiến trúc và vòng đời dữ liệu](docs/kien-truc.md) |
| Tích hợp ứng dụng, tra quyền và payload | [46 API nghiệp vụ và realtime](docs/api.md) |
| Kiểm thử luồng hai người, quyền riêng tư và tranh chấp chỗ | [Kịch bản QA và điểm cần xác minh](docs/kiem-thu.md) |

Các tài liệu đối chiếu mã nguồn tại `8fb3724`. [Quy tắc dự án](.agents/rules/Yemata-core.md) mô tả yêu cầu. [Mockup](design-ux-ui/README.md) mô tả trải nghiệm mong muốn. Khi tích hợp, dùng đường dẫn trong controller và schema hiện hành.

## Cấu trúc

```text
ZoMate/
├── .agents/                  # Agent Skills & Rules dùng chung toàn dự án
├── backend/                  # NestJS 11 + Fastify + Supabase (PostgreSQL 16 + PostGIS) + Redis + BullMQ + Socket.io
├── frontend/                 # Next.js App Router + React + Tailwind + shadcn/ui
├── design-ux-ui/             # Màn hình tham chiếu mobile và desktop
└── docs/                     # Hướng dẫn kỹ thuật và kiểm thử bằng tiếng Việt
```

> ⚠️ **Tuân thủ Luật Phòng, chống tác hại của rượu, bia (Số 44/2019/QH14):**
> - Người dưới 18 tuổi không được uống rượu, bia.
> - Đã uống rượu, bia — Không lái xe.

## Chạy lần đầu

Hai ứng dụng có lockfile riêng. Làm theo [hướng dẫn local](docs/van-hanh.md) để cấu hình PostgreSQL/PostGIS, Redis và biến môi trường trước khi chạy. Web mặc định ở [cổng 3000](http://localhost:3000), Swagger ở [cổng 4000](http://localhost:4000/api/docs).

Tài liệu từng ứng dụng gồm [backend](backend/README.md), [frontend](frontend/README.md) và [ghi chú tích hợp qua các giai đoạn](frontend/docs/).
