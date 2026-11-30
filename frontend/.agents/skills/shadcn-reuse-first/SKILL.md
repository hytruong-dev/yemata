---
name: shadcn-reuse-first
description: Enforce strict reuse of installed shadcn/ui components in frontend/src/components/ui/ and auto-install missing components via shadcn CLI before writing any custom UI code. Use on EVERY frontend UI task in ZÔMATE.
---

# ZÔMATE — shadcn/ui Reuse-First Skill

Mục tiêu: **Không bao giờ tự viết lại các UI primitives mà `shadcn/ui` đã có sẵn.** Mọi giao diện mới đều phải tận dụng tối đa thư viện trong `src/components/ui/`.

## Quy trình bắt buộc mỗi khi làm UI

1. **Bước 1 — Kiểm tra kho component hiện có (`src/components/ui/`)**
   - Liệt kê các file trong `frontend/src/components/ui/` trước khi code bất kỳ màn hình hay component nào.
   - Đọc `frontend/components.json` để nắm cấu hình (`base`, `style`, `aliases`).

2. **Bước 2 — Tái sử dụng nếu đã có**
   - Nếu component cần dùng (ví dụ: `button`, `card`, `input`, `badge`, `avatar`, `dialog`, `sheet`, `tabs`, `switch`, `slider`, `sonner`, `separator`, `skeleton`, `alert`) đã có trong `src/components/ui/`, **BẮT BUỘC** import từ `@/components/ui/<name>`.
   - Sử dụng `variant` và `size` có sẵn trước khi thêm `className`.
   - Tuyệt đối không viết `<button className="...">`, `<div className="rounded-xl border...">` thay cho `<Button>` hay `<Card>`.

3. **Bước 3 — Tự động cài nếu chưa có**
   - Nếu UI cần component chưa có trong `src/components/ui/` (ví dụ: `select`, `dropdown-menu`, `popover`, `tooltip`, `scroll-area`, `checkbox`, `radio-group`, `textarea`, `progress`, `table`, `drawer`, `input-otp`, `command`, `alert-dialog`):
     1. Chạy tìm kiếm nếu chưa chắc tên: `pnpm dlx shadcn@latest search <tên>`
     2. Cài trực tiếp tại `frontend/`:
        ```bash
        pnpm dlx shadcn@latest add <component-name> -y
        ```
     3. Import component vừa cài vào màn hình/feature và tái sử dụng cho các màn khác.

4. **Bước 4 — Giữ nguyên Blue Theme & Semantic Tokens**
   - Chỉ truyền `className` để bố trí layout (`flex`, `gap-*`, `grid`, `w-full`), không ghi đè màu thô khi semantic tokens (`bg-background`, `bg-card`, `bg-primary`, `text-muted-foreground`, `border-border`) đã đáp ứng.
   - Tham khảo quy chuẩn chi tiết từ skill `shadcn` (composition, accessibility, `cn()`, `size-*`, `DialogTitle`/`SheetTitle`).

