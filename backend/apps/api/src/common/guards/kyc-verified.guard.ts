import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { YEMATA_ERROR_CODES } from '@yemata/shared';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { AuthUserPayload } from '../decorators/current-user.decorator';
import { evaluateKycRisk, reverifyReasonMessage } from '../utils/kyc-risk.util';

/**
 * Hybrid Face KYC Guard (Hard Gate on interactive features + Risk-Based Re-verification):
 * - Allows verified 18+ users to browse UI & profile freely.
 * - Strictly requires Face Liveness KYC (1-time) before Lên Đèn, Swipe, Group Tables, and Chat.
 * - Triggers fast Re-verify when risk signals exist (avatar changed, new device, >14d inactivity,
 *   trust_score < 80, or suspicious report).
 */
@Injectable()
export class KycVerifiedGuard implements CanActivate {
  constructor(private readonly db: DatabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{ user?: AuthUserPayload }>();
    const userId = request.user?.sub;
    if (!userId) {
      return false;
    }

    const res = await this.db.query<{
      is_kyc_verified: boolean;
      kyc_verified_at: string | null;
      kyc_reverify_required: boolean;
      kyc_reverify_reason: string | null;
      trust_score: number;
      kyc_face_enrolled_at: string | null;
    }>(
      `SELECT is_kyc_verified, kyc_verified_at::text, kyc_reverify_required, kyc_reverify_reason, trust_score,
              kyc_face_enrolled_at::text
       FROM users WHERE id = $1 LIMIT 1`,
      [userId],
    );
    const row = res.rows[0];
    if (!row || !row.is_kyc_verified) {
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.AUTH_KYC_REQUIRED,
        message:
          'Bạn cần hoàn tất quét khuôn mặt xác thực người thật (KYC) 1 lần để bật Lên Đèn, Quẹt, Ghép bàn hoặc Nhắn tin.',
        detail:
          'Caller must complete Face Liveness KYC via POST /api/auth/kyc-liveness/verify (or QR handoff) first.',
      });
    }

    const risk = evaluateKycRisk(row);
    if (risk.kycReverifyRequired && risk.kycReverifyReason) {
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.KYC_REVERIFY_REQUIRED,
        message: reverifyReasonMessage(risk.kycReverifyReason),
        detail: `Risk-based re-verification required (reason=${risk.kycReverifyReason}). Complete POST /api/auth/kyc-liveness/verify.`,
      });
    }

    return true;
  }
}
