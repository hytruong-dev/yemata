import { Body, Controller, Get, Post, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  GoogleAuthDto,
  GoogleAuthSchema,
  OtpRequestDto,
  OtpRequestSchema,
  OtpVerifyDto,
  OtpVerifySchema,
  RefreshTokenDto,
  RefreshTokenSchema,
  VerifyAgeKycDto,
  VerifyAgeKycSchema,
} from '@zomate/shared';
import { FastifyReply } from 'fastify';
import { AuthUserPayload, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public, SkipAgeCheck } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthService } from './auth.service';

@ApiTags('Auth & 18+ KYC')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('otp/request')
  @ApiOperation({ summary: 'Gửi mã OTP đăng nhập qua số điện thoại (FR-01)' })
  requestOtp(@Body(new ZodValidationPipe(OtpRequestSchema)) dto: OtpRequestDto) {
    return this.authService.requestOtp(dto);
  }

  @Public()
  @Post('otp/verify')
  @ApiOperation({ summary: 'Xác thực mã OTP và cấp JWT + HttpOnly Cookie (FR-01)' })
  async verifyOtp(
    @Body(new ZodValidationPipe(OtpVerifySchema)) dto: OtpVerifyDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.authService.verifyOtp(dto);
    this.setAuthCookies(reply, result.accessToken, result.refreshToken);
    return result;
  }

  @Public()
  @Post('google')
  @ApiOperation({ summary: 'Đăng nhập nhanh qua Google OAuth (FR-01)' })
  async googleLogin(
    @Body(new ZodValidationPipe(GoogleAuthSchema)) dto: GoogleAuthDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.authService.loginWithGoogle(dto);
    this.setAuthCookies(reply, result.accessToken, result.refreshToken);
    return result;
  }

  @Public()
  @Post('refresh')
  @ApiOperation({ summary: 'Làm mới Access Token bằng Refresh Token xoay vòng' })
  async refresh(
    @Body(new ZodValidationPipe(RefreshTokenSchema)) dto: RefreshTokenDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.authService.refreshTokens(dto.refreshToken);
    this.setAuthCookies(reply, result.accessToken, result.refreshToken);
    return result;
  }

  @ApiBearerAuth()
  @SkipAgeCheck()
  @Get('kyc-challenge')
  @ApiOperation({ summary: 'Lấy cử chỉ ngẫu nhiên cho Selfie KYC (BR-01.3)' })
  getKycChallenge() {
    return this.authService.getKycChallenge();
  }

  @ApiBearerAuth()
  @SkipAgeCheck()
  @Post('verify-age-kyc')
  @ApiOperation({ summary: 'Xác nhận đủ 18 tuổi, đồng ý Nghị định 13 & tải ảnh Selfie KYC (FR-01)' })
  async verifyAgeKyc(
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(VerifyAgeKycSchema)) dto: VerifyAgeKycDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.authService.verifyAgeAndKyc(user.sub, dto);
    this.setAuthCookies(reply, result.accessToken, result.refreshToken);
    return result;
  }

  @ApiBearerAuth()
  @SkipAgeCheck()
  @Post('logout')
  @ApiOperation({ summary: 'Đăng xuất và thu hồi Refresh Token' })
  async logout(
    @Body() body: { refreshToken?: string },
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    reply.clearCookie('access_token', { path: '/' });
    reply.clearCookie('refresh_token', { path: '/' });
    return this.authService.logout(body?.refreshToken);
  }

  private setAuthCookies(reply: FastifyReply, accessToken: string, refreshToken: string) {
    const isProd = process.env.NODE_ENV === 'production';
    reply.setCookie('access_token', accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      maxAge: 15 * 60,
    });
    reply.setCookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/api/auth',
      maxAge: 7 * 24 * 60 * 60,
    });
  }
}

