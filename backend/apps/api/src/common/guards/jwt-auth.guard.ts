import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { FastifyRequest } from 'fastify';
import { ZOMATE_ERROR_CODES } from '@zomate/shared';
import { REDIS_KEYS } from '../constants/redis-keys';
import { AuthUserPayload } from '../decorators/current-user.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { RedisService } from '../../infrastructure/redis/redis.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly reflector: Reflector,
    private readonly redis: RedisService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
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

    const request = context
      .switchToHttp()
      .getRequest<FastifyRequest & { user?: AuthUserPayload; cookies?: Record<string, string> }>();
    const token = this.extractToken(request);
    if (!token) {
      throw new UnauthorizedException({
        code: ZOMATE_ERROR_CODES.AUTH_TOKEN_MISSING,
        message: 'Yêu cầu đăng nhập để tiếp tục.',
        detail: 'Missing Authorization Bearer token or access_token cookie.',
      });
    }

    let payload: AuthUserPayload;
    try {
      const secret = this.configService.get<string>('JWT_ACCESS_SECRET') ?? 'dev-access-secret';
      payload = await this.jwtService.verifyAsync<AuthUserPayload>(token, { secret });
    } catch (err) {
      throw new UnauthorizedException({
        code: ZOMATE_ERROR_CODES.AUTH_TOKEN_INVALID,
        message: 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ.',
        detail: (err as Error).message,
      });
    }

    const isBannedOrDeleted = await this.redis.client.get(
      REDIS_KEYS.bannedUserFlag(payload.sub),
    );
    if (isBannedOrDeleted) {
      throw new ForbiddenException({
        code: ZOMATE_ERROR_CODES.AUTH_ACCOUNT_BANNED,
        message: 'Tài khoản không khả dụng hoặc đã bị khóa vĩnh viễn.',
        detail: `User ${payload.sub} session revoked due to ban or deletion.`,
      });
    }

    request.user = payload;
    return true;
  }

  private extractToken(
    request: FastifyRequest & { cookies?: Record<string, string> },
  ): string | undefined {
    const authHeader = request.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    return request.cookies?.access_token;
  }
}

