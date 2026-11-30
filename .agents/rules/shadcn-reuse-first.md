---
trigger: always_on
description: Bắt buộc tái sử dụng component từ shadcn/ui (frontend/src/components/ui) và tự cài nếu thiếu khi phát triển Frontend UI
globs: "frontend/src/**/*.tsx, frontend/src/**/*.ts"
---

# Quy tắc bắt buộc: Reuse shadcn/ui First

1. Luôn kiểm tra `frontend/src/components/ui/` trước khi tạo component UI mới.
2. Nếu đã có -> import từ `@/components/ui/<component>`.
3. Nếu chưa có -> chạy `pnpm dlx shadcn@latest add <component> -y` trong `frontend/` rồi mới dùng.
4. Không tự viết lại HTML/Tailwind cho button, input, card, badge, dialog, sheet, tabs, switch, slider, select, avatar, toast, skeleton.
