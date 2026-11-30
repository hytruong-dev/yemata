import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface AuthUserPayload {
  sub: string;
  phone?: string | null;
  email?: string | null;
  isAdultVerified: boolean;
  isKycVerified: boolean;
  accountStatus: string;
  subscriptionTier: string;
}

export const CurrentUser = createParamDecorator(
  (data: keyof AuthUserPayload | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<{ user?: AuthUserPayload }>();
    if (!request.user) {
      return undefined;
    }
    return data ? request.user[data] : request.user;
  },
);

