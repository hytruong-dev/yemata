---
trigger: always_on
description: Bắt buộc tái sử dụng component từ shadcn/ui (src/components/ui) và tự cài nếu thiếu khi phát triển UI trong frontend/
globs: "src/**/*.tsx, src/**/*.ts"
---

# Quy tắc bắt buộc: Reuse shadcn/ui First

1. **Không tự viết lại UI primitives**: Trước khi tạo button, card, input, badge, modal/dialog, drawer/sheet, tabs, switch, slider, select, tooltip, avatar, toast, OTP input, table, skeleton..., hãy kiểm tra `src/components/ui/`.
2. **Có sẵn -> Import dùng ngay**: Luôn import từ `@/components/ui/<component>` và dùng đúng `CardHeader`/`CardTitle`/`CardContent`, `DialogTitle`, `AvatarFallback`, `variant`/`size`.
3. **Chưa có -> Cài từ shadcn/ui**: Chạy `pnpm dlx shadcn@latest add <component> -y` tại `frontend/` thay vì tự code một component tương đương.
4. **Tuân thủ Blue Theme YÊMATA**: Dùng semantic tokens (`bg-background`, `bg-card`, `bg-primary`, `text-foreground`, `border-border`) đã ánh xạ với `#071124`, `#0F1D36`, `#2563EB`, `#38BDF8` trong `src/app/globals.css`.
