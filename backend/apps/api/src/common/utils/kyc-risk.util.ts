import { YEMATA_CONSTANTS } from '@yemata/shared';
import { createHash } from 'crypto';

export type KycReverifyReason =
  | 'avatar_changed'
  | 'new_device'
  | 'inactivity_14d'
  | 'low_trust_score'
  | 'reported_suspicious'
  | 'face_mismatch'
  | 'face_enrollment_required';

export interface KycRiskUserInput {
  is_kyc_verified: boolean;
  kyc_verified_at?: string | null;
  kyc_reverify_required?: boolean;
  kyc_reverify_reason?: string | null;
  trust_score: number;
  /**
   * Face biometric enrollment timestamp. `null` = verified before biometric matching existed
   * (legacy) -> one quick re-scan is required to enroll. `undefined` = column not selected.
   */
  kyc_face_enrolled_at?: string | null;
}

export interface KycRiskEvaluation {
  isKycVerified: boolean;
  kycVerifiedAt: string | null;
  kycReverifyRequired: boolean;
  kycReverifyReason: KycReverifyReason | null;
  requiresFaceKyc: boolean;
}

const VALID_REASONS = new Set<KycReverifyReason>([
  'avatar_changed',
  'new_device',
  'inactivity_14d',
  'low_trust_score',
  'reported_suspicious',
  'face_mismatch',
  'face_enrollment_required',
]);

export function hashDeviceFingerprint(rawFingerprint?: string | null): string | null {
  const normalized = rawFingerprint?.trim();
  if (!normalized) return null;
  return createHash('sha256').update(normalized).digest('hex');
}

export function evaluateKycRisk(user: KycRiskUserInput, now: Date = new Date()): KycRiskEvaluation {
  const kycVerifiedAt = user.kyc_verified_at ?? null;

  if (!user.is_kyc_verified) {
    return {
      isKycVerified: false,
      kycVerifiedAt,
      kycReverifyRequired: false,
      kycReverifyReason: null,
      requiresFaceKyc: true,
    };
  }

  if (user.kyc_reverify_required) {
    const rawReason = user.kyc_reverify_reason as KycReverifyReason | undefined;
    const reason: KycReverifyReason =
      rawReason && VALID_REASONS.has(rawReason) ? rawReason : 'reported_suspicious';
    return {
      isKycVerified: true,
      kycVerifiedAt,
      kycReverifyRequired: true,
      kycReverifyReason: reason,
      requiresFaceKyc: true,
    };
  }

  if (user.kyc_face_enrolled_at === null) {
    return {
      isKycVerified: true,
      kycVerifiedAt,
      kycReverifyRequired: true,
      kycReverifyReason: 'face_enrollment_required',
      requiresFaceKyc: true,
    };
  }

  if (user.trust_score < YEMATA_CONSTANTS.KYC_REVERIFY_TRUST_THRESHOLD) {
    return {
      isKycVerified: true,
      kycVerifiedAt,
      kycReverifyRequired: true,
      kycReverifyReason: 'low_trust_score',
      requiresFaceKyc: true,
    };
  }

  if (kycVerifiedAt) {
    const verifiedMs = new Date(kycVerifiedAt).getTime();
    const inactivityMs = YEMATA_CONSTANTS.KYC_REVERIFY_INACTIVITY_DAYS * 24 * 60 * 60 * 1000;
    if (Number.isFinite(verifiedMs) && now.getTime() - verifiedMs > inactivityMs) {
      return {
        isKycVerified: true,
        kycVerifiedAt,
        kycReverifyRequired: true,
        kycReverifyReason: 'inactivity_14d',
        requiresFaceKyc: true,
      };
    }
  }

  return {
    isKycVerified: true,
    kycVerifiedAt,
    kycReverifyRequired: false,
    kycReverifyReason: null,
    requiresFaceKyc: false,
  };
}

export function reverifyReasonMessage(reason: KycReverifyReason): string {
  switch (reason) {
    case 'face_mismatch':
      return 'Khuôn mặt quét gần đây không khớp với khuôn mặt đã xác thực của chủ tài khoản. Chủ tài khoản vui lòng quét lại để mở khóa.';
    case 'face_enrollment_required':
      return 'YÊMATA vừa nâng cấp xác thực sinh trắc khuôn mặt. Vui lòng quét nhanh 1 lần để đăng ký khuôn mặt chủ tài khoản.';
    case 'avatar_changed':
      return 'Bạn vừa thay đổi ảnh đại diện. Vui lòng quét khuôn mặt nhanh để xác thực lại tài khoản.';
    case 'new_device':
      return 'Phát hiện đăng nhập trên thiết bị mới. Vui lòng quét khuôn mặt nhanh để bảo vệ tài khoản.';
    case 'inactivity_14d':
      return 'Đã hơn 14 ngày kể từ lần xác thực khuôn mặt gần nhất. Vui lòng quét nhanh lại trước khi Lên Đèn.';
    case 'low_trust_score':
      return 'Điểm uy tín dưới 80. Vui lòng quét khuôn mặt xác thực người thật lại để tiếp tục tương tác.';
    default:
      return 'Vì an toàn cộng đồng, vui lòng quét khuôn mặt nhanh để xác thực lại tài khoản.';
  }
}

