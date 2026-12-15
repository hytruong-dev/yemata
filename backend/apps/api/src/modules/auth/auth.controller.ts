import { Body, Controller, Get, Param, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  CompleteKycHandoffDto,
  CompleteKycHandoffSchema,
  GoogleAuthDto,
  GoogleAuthSchema,
  OptionalRefreshTokenDto,
  OptionalRefreshTokenSchema,
  OtpRequestDto,
  OtpRequestSchema,
  OtpVerifyDto,
  OtpVerifySchema,
  VerifyAgeKycDto,
  VerifyAgeKycSchema,
  VerifyKycLivenessDto,
  VerifyKycLivenessSchema,
  YEMATA_ERROR_CODES,
} from '@yemata/shared';
import { FastifyReply, FastifyRequest } from 'fastify';
import { AuthUserPayload, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public, SkipAgeCheck } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  ApiErrorResponseDto,
  AuthTokensResponseDto,
  CompleteKycHandoffSwaggerDto,
  GoogleAuthSwaggerDto,
  KycChallengeResponseDto,
  KycFaceStatusResponseDto,
  KycHandoffCreateResponseDto,
  KycHandoffPublicInfoResponseDto,
  KycHandoffStatusResponseDto,
  KycLivenessSessionResponseDto,
  KycLivenessVerifyResponseDto,
  KycLivenessVerifySwaggerDto,
  LogoutResponseDto,
  LogoutSwaggerDto,
  OtpRequestResponseDto,
  OtpRequestSwaggerDto,
  OtpVerifySwaggerDto,
  RefreshTokenSwaggerDto,
  RefreshTokensResponseDto,
  VerifyAgeKycResponseDto,
  VerifyAgeKycSwaggerDto,
} from '../../common/swagger';
import { AuthService } from './auth.service';

@ApiTags('Auth & 18+ KYC')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('otp/request')
  @Throttle({
    default: {
      limit: process.env.NODE_ENV === 'production' ? 5 : 30,
      ttl: 60_000,
    },
  })
  @ApiOperation({
    summary: 'Gửi mã OTP đăng nhập qua số điện thoại (FR-01)',
    description:
      'Gửi mã OTP 6 chữ số tới SĐT Việt Nam (hiệu lực 5 phút) qua Vonage, Zalo ZNS, Telegram Bot, Android SMS Gateway hoặc eSMS.vn / SpeedSMS.vn khi đã cấu hình. Nếu chưa cấu hình ở môi trường dev sẽ trả về `devOtp` để test.',
  })
  @ApiBody({ type: OtpRequestSwaggerDto })
  @ApiCreatedResponse({ type: OtpRequestResponseDto, description: 'Đã tạo và gửi mã OTP thành công' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'SĐT Việt Nam không hợp lệ' })
  @ApiForbiddenResponse({
    type: ApiErrorResponseDto,
    description: 'SĐT bị chặn 24h do chưa đủ 18 tuổi (AUTH_UNDERAGE_BLOCKED)',
  })
  requestOtp(@Body(new ZodValidationPipe(OtpRequestSchema)) dto: OtpRequestDto) {
    return this.authService.requestOtp(dto);
  }

  @Public()
  @Post('otp/verify')
  @Throttle({
    default: {
      limit: process.env.NODE_ENV === 'production' ? 10 : 60,
      ttl: 60_000,
    },
  })
  @ApiOperation({
    summary: 'Xác thực mã OTP và cấp JWT + HttpOnly Cookie (FR-01)',
    description:
      'Xác thực OTP 6 chữ số, tự động tạo user nếu là người mới và cấp cặp accessToken (15m) + refreshToken (7d). Nếu `requiresAgeVerification = true`, Frontend cần điều hướng sang bước xác nhận 18+.',
  })
  @ApiBody({ type: OtpVerifySwaggerDto })
  @ApiCreatedResponse({ type: AuthTokensResponseDto, description: 'Đăng nhập OTP thành công' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Payload không hợp lệ' })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto, description: 'Mã OTP sai hoặc đã hết hạn' })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto, description: 'Tài khoản bị khóa vĩnh viễn' })
  async verifyOtp(
    @Body(new ZodValidationPipe(OtpVerifySchema)) dto: OtpVerifyDto,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.authService.verifyOtp(dto, this.extractDeviceFingerprint(req));
    this.setAuthCookies(reply, result.accessToken, result.refreshToken);
    return result;
  }

  @Public()
  @Post('google')
  @ApiOperation({ summary: 'Đăng nhập nhanh qua Google OAuth (FR-01)' })
  @ApiBody({ type: GoogleAuthSwaggerDto })
  @ApiCreatedResponse({ type: AuthTokensResponseDto, description: 'Đăng nhập Google thành công' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'idToken không hợp lệ' })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto, description: 'Tài khoản bị khóa vĩnh viễn' })
  async googleLogin(
    @Body(new ZodValidationPipe(GoogleAuthSchema)) dto: GoogleAuthDto,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.authService.loginWithGoogle(dto, this.extractDeviceFingerprint(req));
    this.setAuthCookies(reply, result.accessToken, result.refreshToken);
    return result;
  }

  @Public()
  @Post('refresh')
  @ApiOperation({
    summary: 'Làm mới Access Token bằng Refresh Token xoay vòng',
    description:
      'Nhận `refreshToken` trong body hoặc tự động đọc từ HttpOnly Cookie `refresh_token` nếu body bỏ trống.',
  })
  @ApiBody({ type: RefreshTokenSwaggerDto, required: false })
  @ApiCreatedResponse({ type: RefreshTokensResponseDto, description: 'Cấp lại cặp token mới thành công' })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto, description: 'Refresh token hết hạn hoặc đã bị thu hồi' })
  async refresh(
    @Body(new ZodValidationPipe(OptionalRefreshTokenSchema)) dto: OptionalRefreshTokenDto | undefined,
    @Req() req: FastifyRequest & { cookies?: Record<string, string> },
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const token = dto?.refreshToken ?? req.cookies?.refresh_token;
    if (!token || token.length < 20) {
      throw new UnauthorizedException({
        code: YEMATA_ERROR_CODES.AUTH_REFRESH_TOKEN_INVALID,
        message: 'Refresh token không hợp lệ hoặc đã hết hạn.',
        detail: 'Missing refresh token in both body and refresh_token cookie.',
      });
    }
    const result = await this.authService.refreshTokens(token);
    this.setAuthCookies(reply, result.accessToken, result.refreshToken);
    return result;
  }

  @ApiBearerAuth()
  @ApiCookieAuth('access_token')
  @SkipAgeCheck()
  @Get('kyc-challenge')
  @ApiOperation({ summary: 'Lấy cử chỉ ngẫu nhiên cho Selfie KYC (BR-01.3)' })
  @ApiOkResponse({ type: KycChallengeResponseDto, description: 'Trả về cử chỉ ngẫu nhiên và hướng dẫn' })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto, description: 'Chưa đăng nhập' })
  getKycChallenge() {
    return this.authService.getKycChallenge();
  }

  @ApiBearerAuth()
  @ApiCookieAuth('access_token')
  @SkipAgeCheck()
  @Post('kyc-liveness/session')
  @ApiOperation({
    summary: 'Khởi tạo phiên quét khuôn mặt xác thực người thật (Face Liveness — 5 phút TTL)',
    description:
      'Tạo `sessionId` dùng 1 lần kèm chuỗi 2 bước thử thách ngẫu nhiên (chuyển động khuôn mặt + cử chỉ tay) để Frontend mở khung oval Camera quét người thật.',
  })
  @ApiCreatedResponse({
    type: KycLivenessSessionResponseDto,
    description: 'Tạo phiên quét khuôn mặt Liveness thành công',
  })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto, description: 'Chưa đăng nhập' })
  createKycLivenessSession(@CurrentUser() user: AuthUserPayload) {
    return this.authService.createKycLivenessSession(user.sub);
  }

  @ApiBearerAuth()
  @ApiCookieAuth('access_token')
  @SkipAgeCheck()
  @Post('kyc-liveness/verify')
  @ApiOperation({
    summary: 'Xác thực kết quả quét khuôn mặt người thật (Face Liveness Hard Gate)',
    description:
      'Kiểm tra phiên Liveness hợp lệ trong Redis, xác minh ảnh chụp trực tiếp từ Camera có khuôn mặt + đủ chuyển động + khớp 2 bước thử thách từ server. Khi đạt sẽ gắn tích xanh `isKycVerified = true`, cộng +15 Trust Score và cấp JWT mới.',
  })
  @ApiBody({ type: KycLivenessVerifySwaggerDto })
  @ApiCreatedResponse({
    type: KycLivenessVerifyResponseDto,
    description: 'Quét khuôn mặt xác thực người thật thành công',
  })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Không đạt kiểm tra người thật (`KYC_LIVENESS_FAILED`) hoặc phiên đã dùng',
  })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description: 'Phiên quét khuôn mặt hết hạn (`KYC_LIVENESS_SESSION_EXPIRED`)',
  })
  @ApiForbiddenResponse({
    type: ApiErrorResponseDto,
    description:
      'Khuôn mặt không khớp chủ tài khoản (`KYC_FACE_MISMATCH`), dưới 18 tuổi, hoặc phiên không thuộc user hiện tại',
  })
  async verifyKycLiveness(
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(VerifyKycLivenessSchema)) dto: VerifyKycLivenessDto,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.authService.verifyKycLiveness(
      user.sub,
      dto,
      this.extractDeviceFingerprint(req),
    );
    this.setAuthCookies(reply, result.accessToken, result.refreshToken);
    return result;
  }

  @ApiBearerAuth()
  @ApiCookieAuth('access_token')
  @SkipAgeCheck()
  @Get('kyc-face/status')
  @ApiOperation({
    summary: 'Xem trạng thái sinh trắc khuôn mặt & lịch sử đối chiếu 1:1 (Minh bạch theo NĐ 13)',
    description:
      'Trả về trạng thái đã đăng ký khuôn mặt gốc hay chưa, số lần lệch khuôn mặt, ngưỡng khớp (%) và 20 lần đối chiếu gần nhất (tuyệt đối không lộ vector sinh trắc).',
  })
  @ApiOkResponse({ type: KycFaceStatusResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto, description: 'Chưa đăng nhập' })
  getKycFaceStatus(@CurrentUser() user: AuthUserPayload) {
    return this.authService.getKycFaceStatus(user.sub);
  }

  @ApiBearerAuth()
  @ApiCookieAuth('access_token')
  @SkipAgeCheck()
  @Post('kyc-handoff')
  @ApiOperation({
    summary: 'Tạo mã QR Handoff Desktop -> Mobile để chụp Selfie KYC (10 phút TTL)',
    description:
      'Desktop gọi endpoint này để sinh `handoffUrl` vẽ mã QR, sau đó poll `GET /api/auth/kyc-handoff/:token` hoặc lắng nghe sự kiện Socket `kyc:handoff_completed`.',
  })
  @ApiCreatedResponse({ type: KycHandoffCreateResponseDto, description: 'Tạo phiên QR Handoff thành công' })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto, description: 'Chưa đăng nhập' })
  createKycHandoff(@CurrentUser() user: AuthUserPayload) {
    return this.authService.createKycHandoff(user.sub);
  }

  @Public()
  @Get('kyc-handoff/:token/public')
  @ApiOperation({
    summary: 'Mobile đọc hướng dẫn cử chỉ Selfie của phiên QR Handoff không cần đăng nhập (BE-1)',
    description:
      'Chỉ trả về `status`, `gesture`, `instruction`, `expiresAt` (không trả JWT hay thông tin cá nhân).',
  })
  @ApiParam({ name: 'token', description: 'handoffToken từ QR code' })
  @ApiOkResponse({ type: KycHandoffPublicInfoResponseDto, description: 'Thông tin cử chỉ & trạng thái phiên QR' })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto, description: 'Phiên QR không tồn tại hoặc đã hết hạn' })
  getPublicKycHandoffInfo(@Param('token') handoffToken: string) {
    return this.authService.getPublicKycHandoffInfo(handoffToken);
  }

  @ApiBearerAuth()
  @ApiCookieAuth('access_token')
  @SkipAgeCheck()
  @Get('kyc-handoff/:token')
  @ApiOperation({ summary: 'Kiểm tra trạng thái phiên QR Handoff KYC (Desktop polling)' })
  @ApiParam({ name: 'token', description: 'handoffToken từ POST /api/auth/kyc-handoff' })
  @ApiOkResponse({ type: KycHandoffStatusResponseDto, description: 'Trạng thái phiên QR KYC' })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto, description: 'Phiên QR không tồn tại hoặc đã hết hạn' })
  getKycHandoffStatus(
    @CurrentUser() user: AuthUserPayload,
    @Param('token') handoffToken: string,
  ) {
    return this.authService.getKycHandoffStatus(user.sub, handoffToken);
  }

  @Public()
  @Post('kyc-handoff/:token/complete')
  @ApiOperation({
    summary: 'Mobile hoàn tất chụp Selfie KYC cho phiên QR Handoff của Desktop',
    description:
      'Sau khi quét QR từ Desktop, mobile upload ảnh lên `POST /api/media/upload?purpose=kyc` rồi gửi URL về endpoint này bằng `handoffToken`.',
  })
  @ApiParam({ name: 'token', description: 'handoffToken từ QR code' })
  @ApiBody({ type: CompleteKycHandoffSwaggerDto })
  @ApiCreatedResponse({ type: KycHandoffStatusResponseDto, description: 'Hoàn tất KYC Handoff thành công' })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto, description: 'Phiên QR không tồn tại hoặc đã hết hạn' })
  completeKycHandoff(
    @Param('token') handoffToken: string,
    @Body(new ZodValidationPipe(CompleteKycHandoffSchema)) dto: CompleteKycHandoffDto,
  ) {
    return this.authService.completeKycHandoff(handoffToken, dto);
  }

  @ApiBearerAuth()
  @ApiCookieAuth('access_token')
  @SkipAgeCheck()
  @Post('verify-age-kyc')
  @ApiOperation({
    summary: 'Xác nhận đủ 18 tuổi, đồng ý Nghị định 13 & cập nhật Hồ sơ Thần Cồn (FR-01)',
    description:
      'Nếu dưới 18 tuổi sẽ bị chặn 24h. Hỗ trợ lưu luôn `displayName`, `gender`, `drinkingCapacity`, `favDrinks`, `favFoods`, `styleTags` trong cùng request. Lưu ý: Face KYC bắt buộc thực hiện riêng qua `POST /api/auth/kyc-liveness/verify` hoặc `POST /api/auth/kyc-handoff/:token/complete`.',
  })
  @ApiBody({ type: VerifyAgeKycSwaggerDto })
  @ApiCreatedResponse({ type: VerifyAgeKycResponseDto, description: 'Xác nhận tuổi & KYC thành công, trả về JWT mới' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Thiếu gpsConsent hoặc sai định dạng birthDate' })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto, description: 'Người dùng chưa đủ 18 tuổi' })
  async verifyAgeKyc(
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(VerifyAgeKycSchema)) dto: VerifyAgeKycDto,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.authService.verifyAgeAndKyc(
      user.sub,
      dto,
      this.extractDeviceFingerprint(req),
    );
    this.setAuthCookies(reply, result.accessToken, result.refreshToken);
    return result;
  }

  @ApiBearerAuth()
  @ApiCookieAuth('access_token')
  @SkipAgeCheck()
  @Post('logout')
  @ApiOperation({ summary: 'Đăng xuất và thu hồi Refresh Token' })
  @ApiBody({ type: LogoutSwaggerDto, required: false })
  @ApiCreatedResponse({ type: LogoutResponseDto, description: 'Đăng xuất thành công' })
  async logout(
    @Body() body: { refreshToken?: string } | undefined,
    @Req() req: FastifyRequest & { cookies?: Record<string, string> },
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const tokenToRevoke = body?.refreshToken ?? req.cookies?.refresh_token;
    reply.clearCookie('access_token', { path: '/' });
    reply.clearCookie('refresh_token', { path: '/api/auth' });
    return this.authService.logout(tokenToRevoke);
  }

  private extractDeviceFingerprint(req: FastifyRequest): string | undefined {
    const deviceId = req.headers['x-device-id'];
    if (typeof deviceId === 'string' && deviceId.trim()) {
      return deviceId.trim();
    }
    const ua = req.headers['user-agent'];
    return typeof ua === 'string' && ua.trim() ? ua.trim() : undefined;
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
