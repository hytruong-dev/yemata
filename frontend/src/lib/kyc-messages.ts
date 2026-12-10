import { API_ERROR_CODES, ApiError } from "@/lib/api";
import type { KycReverifyReason } from "@/lib/api/types";

export const KYC_REVERIFY_COPY: Record<KycReverifyReason, string> = {
  avatar_changed:
    "Bạn vừa đổi ảnh đại diện. Vui lòng quét khuôn mặt nhanh để xác thực trùng khớp.",
  new_device:
    "Phát hiện đăng nhập trên thiết bị mới. Quét khuôn mặt nhanh để bảo vệ tài khoản.",
  inactivity_14d:
    "Đã hơn 14 ngày từ lần xác thực trước. Quét mặt nhanh lại để tiếp tục Lên Đèn.",
  low_trust_score:
    "Điểm uy tín dưới 80. Vui lòng xác thực lại khuôn mặt người thật để tiếp tục tương tác.",
  reported_suspicious:
    "Vì an toàn cộng đồng, vui lòng quét khuôn mặt nhanh để xác thực lại tài khoản.",
  face_mismatch:
    "Khuôn mặt quét gần đây không khớp với chủ tài khoản. Chính chủ vui lòng quét lại để mở khóa.",
  face_enrollment_required:
    "YÊMATA vừa nâng cấp đối chiếu khuôn mặt 1:1. Vui lòng quét nhanh 1 lần để đăng ký khuôn mặt gốc.",
};

export const KYC_FIRST_TIME_COPY =
  "Xác thực khuôn mặt 1 lần duy nhất để nhận tích xanh KYC ✓ (+15 uy tín) và mở khóa Lên Đèn, Quẹt, Ghép bàn, Chat.";

export function faceKycMessage(input: {
  reverify?: boolean;
  reason?: KycReverifyReason | null;
  fallback?: string;
}) {
  if (input.reason && KYC_REVERIFY_COPY[input.reason]) {
    return KYC_REVERIFY_COPY[input.reason];
  }
  if (input.reverify && input.fallback) return input.fallback;
  if (input.reverify) {
    return "Vui lòng quét khuôn mặt nhanh để tiếp tục.";
  }
  return input.fallback || KYC_FIRST_TIME_COPY;
}

export function isFaceKycGateError(error: unknown): error is ApiError {
  return (
    error instanceof ApiError &&
    (error.code === API_ERROR_CODES.AUTH_KYC_REQUIRED ||
      error.code === API_ERROR_CODES.KYC_REVERIFY_REQUIRED)
  );
}
