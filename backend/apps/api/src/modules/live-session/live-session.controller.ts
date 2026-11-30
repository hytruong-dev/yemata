import { Body, Controller, Delete, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UpsertLiveSessionDto, UpsertLiveSessionSchema } from '@zomate/shared';
import { AuthUserPayload, CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { LiveSessionService } from './live-session.service';

@ApiTags('Live Session (Chế độ Lên Đèn)')
@ApiBearerAuth()
@Controller('sessions/live')
export class LiveSessionController {
  constructor(private readonly liveSessionService: LiveSessionService) {}

  @Get()
  @ApiOperation({ summary: 'Xem trạng thái Lên Đèn hiện tại của bản thân (FR-03)' })
  getMyLiveSession(@CurrentUser() user: AuthUserPayload) {
    return this.liveSessionService.getActiveSession(user.sub);
  }

  @Post()
  @ApiOperation({
    summary: 'Bật / Cập nhật phiên Lên Đèn (Redis GEO + Location Fuzzing + BullMQ TTL 6h)',
  })
  upsertLiveSession(
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(UpsertLiveSessionSchema)) dto: UpsertLiveSessionDto,
  ) {
    return this.liveSessionService.upsertLiveSession(user.sub, user.subscriptionTier, dto);
  }

  @Post('extend')
  @ApiOperation({ summary: 'Gia hạn phiên Lên Đèn thêm 2 giờ (BR-03.2)' })
  extendLiveSession(@CurrentUser() user: AuthUserPayload) {
    return this.liveSessionService.extendLiveSession(user.sub);
  }

  @Delete()
  @ApiOperation({ summary: 'Tắt trạng thái Lên Đèn thủ công (giữ nguyên các Match đã tạo)' })
  deactivateLiveSession(@CurrentUser() user: AuthUserPayload) {
    return this.liveSessionService.deactivateLiveSession(user.sub);
  }
}

