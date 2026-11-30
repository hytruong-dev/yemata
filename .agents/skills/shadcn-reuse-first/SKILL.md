---
name: shadcn-reuse-first
description: Enforce strict reuse of installed shadcn/ui components in frontend/src/components/ui/ and auto-install missing components via shadcn CLI before writing any custom UI code. Use on EVERY frontend UI task in ZÔMATE.
---

# ZÔMATE — shadcn/ui Reuse-First Skill

Mục tiêu: **Không bao giờ tự viết lại các UI primitives mà `shadcn/ui` đã có sẵn.** Mọi giao diện mới đều phải tận dụng tối đa thư viện trong `frontend/src/components/ui/`.

1. **Kiểm tra trước**: Liệt kê `frontend/src/components/ui/` trước khi viết bất kỳ UI nào.
2. **Tái sử dụng nếu đã có**: Import từ `@/components/ui/<name>`, không tự code lại `<button>`, `<input>`, card, modal, tabs, badge.
3. **Tự cài nếu chưa có**: Chạy `pnpm dlx shadcn@latest add <component> -y` trong `frontend/` trước khi dùng.
4. **Dùng semantic tokens**: Áp dụng theme Blue ZÔMATE (`#071124`, `#0F1D36`, `#2563EB`, `#38BDF8`) qua `globals.css`.

