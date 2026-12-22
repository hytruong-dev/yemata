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

export function isFaceKycAbortError(error: unknown): boolean {
  return (
    isFaceKycGateError(error) ||
    (error instanceof Error &&
      error.message.startsWith("Cần xác thực khuôn mặt"))
  );
}

export function isFaceBiometricError(error: unknown): error is ApiError {
  return (
    error instanceof ApiError &&
    (error.code === API_ERROR_CODES.KYC_FACE_MISMATCH ||
      error.code === API_ERROR_CODES.KYC_FACE_NOT_ENROLLED ||
      error.code === API_ERROR_CODES.KYC_FACE_NOT_DETECTED ||
      error.code === API_ERROR_CODES.KYC_FACE_MULTIPLE ||
      error.code === API_ERROR_CODES.KYC_FACE_LOW_QUALITY)
  );
}

export function faceMismatchToastMessage(error: ApiError): string {
  const faceMatch = error.body?.faceMatch;
  if (error.code === API_ERROR_CODES.KYC_FACE_MISMATCH && faceMatch) {
    const similarity =
      faceMatch.similarity != null ? `${faceMatch.similarity}%` : "—";
    const attempts = `${faceMatch.mismatchCount}/3`;
    return `Khuôn mặt không khớp chủ tài khoản (độ giống ${similarity}, lần lệch ${attempts}). Hãy nhìn thẳng camera và chụp lại.`;
  }
  if (error.code === API_ERROR_CODES.KYC_FACE_NOT_ENROLLED) {
    return "Chưa đăng ký khuôn mặt gốc. Vui lòng quét KYC trước khi check-in tối nay.";
  }
  if (error.code === API_ERROR_CODES.KYC_FACE_LOW_QUALITY) {
    return "Ảnh check-in chưa đạt (mờ / nghiêng / quá xa). Nhìn thẳng camera rồi chụp lại.";
  }
  if (error.code === API_ERROR_CODES.KYC_FACE_MULTIPLE) {
    return "Phát hiện nhiều khuôn mặt trong khung. Chỉ để một người nhìn thẳng camera.";
  }
  if (error.code === API_ERROR_CODES.KYC_FACE_NOT_DETECTED) {
    return "Không nhận diện được khuôn mặt. Đưa mặt vào khung rồi chụp lại.";
  }
  return error.message;
}

const FACE_UNCLEAR_RE =
  /tối|không nhận diện|không thấy|chưa thấy|mờ|quality|sáng hơn|low.?quality|not detected/i;

export function mapKycFaceErrorCopy(input: {
  code?: string;
  message: string;
}): { title: string; subtitle: string } {
  const unclear =
    input.code === API_ERROR_CODES.KYC_FACE_NOT_DETECTED ||
    input.code === API_ERROR_CODES.KYC_FACE_LOW_QUALITY ||
    FACE_UNCLEAR_RE.test(input.message);
  if (unclear) {
    return {
      title: "Chưa thấy rõ mặt",
      subtitle: "Đưa mặt vào vùng sáng hơn.",
    };
  }
  if (input.code === API_ERROR_CODES.KYC_FACE_MISMATCH) {
    return {
      title: "Khuôn mặt chưa khớp",
      subtitle: input.message,
    };
  }
  if (input.code === API_ERROR_CODES.KYC_FACE_MULTIPLE) {
    return {
      title: "Chỉ một người trong khung",
      subtitle: input.message,
    };
  }
  if (input.code === API_ERROR_CODES.KYC_LIVENESS_SESSION_EXPIRED) {
    return {
      title: "Phiên quét đã hết",
      subtitle: "Thử lại để tạo phiên mới.",
    };
  }
  return {
    title: "Chưa xác minh được",
    subtitle: input.message || "Thử lại giúp mình nhé.",
  };
}
