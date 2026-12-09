import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { YEMATA_CONSTANTS, YEMATA_ERROR_CODES } from '@yemata/shared';
import { AuthUserPayload } from '../decorators/current-user.decorator';
import { IS_PUBLIC_KEY, SKIP_AGE_CHECK_KEY } from '../decorators/public.decorator';

@Injectable()
export class Adult18Guard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') {
      return true;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{ user?: AuthUserPayload }>();
    const user = request.user;
    if (!user) {
      return true;
    }

    if (user.accountStatus === 'banned') {
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.AUTH_ACCOUNT_BANNED,
        message:
          'Tài khoản của bạn đã bị khóa vĩnh viễn do vi phạm tiêu chuẩn an toàn cộng đồng YÊMATA.',
        detail: `User ${user.sub} has accountStatus=banned.`,
      });
    }

    const skipAgeCheck = this.reflector.getAllAndOverride<boolean>(SKIP_AGE_CHECK_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skipAgeCheck) {
      return true;
    }

    if (!user.isAdultVerified) {
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.AUTH_AGE_VERIFICATION_REQUIRED,
        message: `Bạn cần xác nhận đủ 18 tuổi trước khi sử dụng tính năng này. ${YEMATA_CONSTANTS.LEGAL_WARNINGS.UNDER_18}`,
        detail: 'Caller must complete POST /api/auth/verify-age-kyc first.',
      });
    }

    if (!user.isKycVerified) {
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.AUTH_KYC_REQUIRED,
        message: 'Bạn cần hoàn tất quét khuôn mặt xác thực người thật (KYC) trước khi vào YÊMATA.',
        detail:
          'Caller must complete Face Liveness KYC via POST /api/auth/kyc-liveness/verify (or QR handoff) first.',
      });
    }

    return true;
  }
}

