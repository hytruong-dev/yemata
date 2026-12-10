import { Body, Controller, Delete, Get, Post, UseGuards } from '@nestjs/common';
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
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UpsertLiveSessionDto, UpsertLiveSessionSchema } from '@yemata/shared';
import { AuthUserPayload, CurrentUser } from '../../common/decorators/current-user.decorator';
import { KycVerifiedGuard } from '../../common/guards/kyc-verified.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  ApiErrorResponseDto,
  DeactivateLiveSessionResponseDto,
  ExtendLiveSessionResponseDto,
  GetLiveSessionResponseDto,
  UpsertLiveSessionResponseDto,
  UpsertLiveSessionSwaggerDto,
} from '../../common/swagger';
import { LiveSessionService } from './live-session.service';

@ApiTags('Live Session (Chế độ Lên Đèn)')
@ApiBearerAuth()
@ApiCookieAuth('access_token')
@ApiUnauthorizedResponse({ type: ApiErrorResponseDto, description: 'Thiếu hoặc sai JWT Access Token' })
@ApiForbiddenResponse({ type: ApiErrorResponseDto, description: 'Chưa xác minh đủ 18 tuổi' })
@Controller('sessions/live')
export class LiveSessionController {
  constructor(private readonly liveSessionService: LiveSessionService) {}

  @Get()
  @ApiOperation({ summary: 'Xem trạng thái Lên Đèn hiện tại của bản thân (FR-03)' })
  @ApiOkResponse({ type: GetLiveSessionResponseDto, description: 'Trạng thái phiên Lên Đèn (isActive + session nếu đang bật)' })
  getMyLiveSession(@CurrentUser() user: AuthUserPayload) {
    return this.liveSessionService.getActiveSession(user.sub);
  }

  @UseGuards(KycVerifiedGuard)
  @Post()
  @ApiOperation({
    summary: 'Bật / Cập nhật phiên Lên Đèn (Redis GEO + Location Fuzzing + BullMQ TTL 6h)',
    description:
      'Tạo/cập nhật trạng thái Lên Đèn (yêu cầu đã quét khuôn mặt KYC & không có cờ re-verify). Tùy chọn gửi `tonightSelfieUrl` để nhận huy hiệu "Vừa xác thực tối nay ✓".',
  })
  @ApiBody({ type: UpsertLiveSessionSwaggerDto })
  @ApiCreatedResponse({ type: UpsertLiveSessionResponseDto, description: 'Đã bật/cập nhật Lên Đèn thành công' })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'statusQuote vi phạm bộ lọc kiểm duyệt (chứa SĐT/link) hoặc tọa độ sai',
  })
  upsertLiveSession(
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(UpsertLiveSessionSchema)) dto: UpsertLiveSessionDto,
  ) {
    return this.liveSessionService.upsertLiveSession(user.sub, user.subscriptionTier, dto);
  }

  @UseGuards(KycVerifiedGuard)
  @Post('extend')
  @ApiOperation({ summary: 'Gia hạn phiên Lên Đèn thêm 2 giờ (BR-03.2)' })
  @ApiCreatedResponse({ type: ExtendLiveSessionResponseDto, description: 'Gia hạn thành công' })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto, description: 'Không có phiên Lên Đèn nào đang bật' })
  extendLiveSession(@CurrentUser() user: AuthUserPayload) {
    return this.liveSessionService.extendLiveSession(user.sub);
  }

  @Delete()
  @ApiOperation({ summary: 'Tắt trạng thái Lên Đèn thủ công (giữ nguyên các Match đã tạo)' })
  @ApiOkResponse({ type: DeactivateLiveSessionResponseDto, description: 'Đã tắt Lên Đèn' })
  deactivateLiveSession(@CurrentUser() user: AuthUserPayload) {
    return this.liveSessionService.deactivateLiveSession(user.sub);
  }
}
