import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  buildRideHailingDeepLinks,
  CreateReportDto,
  CreateReportSchema,
  CreateReviewDto,
  CreateReviewSchema,
  CreateSafetyLinkDto,
  CreateSafetyLinkSchema,
} from '@zomate/shared';
import { AuthUserPayload, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { SafetyService } from './safety.service';

@ApiTags('Safety, Check-in & Double-Blind Review')
@Controller()
export class SafetyController {
  constructor(private readonly safetyService: SafetyService) {}

  @ApiBearerAuth()
  @Post('safety/share-link')
  @ApiOperation({
    summary: 'Tạo link Báo tin người thân (hiệu lực 12h) & Check-in An toàn (FR-09 BR-09.1)',
  })
  createShareLink(
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(CreateSafetyLinkSchema)) dto: CreateSafetyLinkDto,
  ) {
    return this.safetyService.createShareLink(user.sub, dto);
  }

  @Public()
  @Get('safety/share-link/:token')
  @ApiOperation({ summary: 'Trang công khai cho người thân xem thông tin quán & bạn nhậu (12h TTL)' })
  getShareLink(@Param('token') token: string) {
    return this.safetyService.getPublicShareLink(token);
  }

  @ApiBearerAuth()
  @Get('safety/ride-links')
  @ApiOperation({ summary: 'Lấy Deep-link đặt xe Grab / XanhSM / Be an toàn (FR-09)' })
  getRideLinks(
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
    @Query('name') name?: string,
  ) {
    const parsedLat = lat !== undefined ? Number(lat) : undefined;
    const parsedLng = lng !== undefined ? Number(lng) : undefined;
    return buildRideHailingDeepLinks({
      destLat: parsedLat !== undefined && Number.isFinite(parsedLat) ? parsedLat : undefined,
      destLng: parsedLng !== undefined && Number.isFinite(parsedLng) ? parsedLng : undefined,
      destName: name,
    });
  }

  @ApiBearerAuth()
  @Post('matches/:id/review')
  @ApiOperation({
    summary: 'Gửi đánh giá ẩn danh 2 chiều & tự động cập nhật Trust Score (FR-09 BR-09.2/09.3)',
  })
  submitReview(
    @Param('id', new ParseUUIDPipe()) matchId: string,
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(CreateReviewSchema)) dto: CreateReviewDto,
  ) {
    return this.safetyService.submitMatchReview(matchId, user.sub, dto);
  }

  @ApiBearerAuth()
  @Post('safety/reports')
  @ApiOperation({
    summary: 'Báo cáo khẩn cấp (Chim mồi / Ép uống / Quấy rối / Bom kèo) & chặn ngay lập tức',
  })
  createReport(
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(CreateReportSchema)) dto: CreateReportDto,
  ) {
    return this.safetyService.createReport(user.sub, dto);
  }
}
