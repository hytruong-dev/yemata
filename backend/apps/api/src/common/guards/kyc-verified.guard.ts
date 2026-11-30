import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ZOMATE_ERROR_CODES } from '@zomate/shared';
import { AuthUserPayload } from '../decorators/current-user.decorator';

@Injectable()
export class KycVerifiedGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ user?: AuthUserPayload }>();
    if (!request.user?.isKycVerified) {
      throw new ForbiddenException({
        code: ZOMATE_ERROR_CODES.AUTH_KYC_REQUIRED,
        message: 'Tính năng này yêu cầu tài khoản đã xác thực KYC Selfie ✓.',
        detail: 'Caller must verify Selfie KYC via POST /api/auth/verify-age-kyc.',
      });
    }
    return true;
  }
}

