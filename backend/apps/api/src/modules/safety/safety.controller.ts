import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  buildRideHailingDeepLinks,
  CreateBlockDto,
  CreateBlockSchema,
  CreateReportDto,
  CreateReportSchema,
  CreateReviewDto,
  CreateReviewSchema,
  CreateSafetyLinkDto,
  CreateSafetyLinkSchema,
} from '@yemata/shared';
import { AuthUserPayload, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  ApiErrorResponseDto,
  CreateBlockResponseDto,
  CreateBlockSwaggerDto,
  BlockedUserItemDto,
  UnblockResponseDto,
  CreateReportResponseDto,
  CreateReportSwaggerDto,
  CreateReviewResponseDto,
  CreateReviewSwaggerDto,
  CreateSafetyLinkResponseDto,
  CreateSafetyLinkSwaggerDto,
  PublicSafetyLinkResponseDto,
  RideLinksResponseDto,
} from '../../common/swagger';
import { SafetyService } from './safety.service';

@ApiTags('Safety, Check-in & Double-Blind Review')
@Controller()
export class SafetyController {
  constructor(private readonly safetyService: SafetyService) {}

  @ApiBearerAuth()
  @ApiCookieAuth('access_token')
  @Post('safety/share-link')
  @ApiOperation({
    summary: 'Tạo link Báo tin người thân (hiệu lực 12h) & Check-in An toàn (FR-09 BR-09.1)',
  })
  @ApiBody({ type: CreateSafetyLinkSwaggerDto })
  @ApiCreatedResponse({ type: CreateSafetyLinkResponseDto, description: 'Đã tạo link chia sẻ an toàn kèm deep-link đặt xe' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Cần truyền ít nhất 1 trong matchId, tableId hoặc venueName' })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto, description: 'Chưa đăng nhập' })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto, description: 'Chưa xác minh 18+ hoặc không thuộc kèo Match' })
  createShareLink(
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(CreateSafetyLinkSchema)) dto: CreateSafetyLinkDto,
  ) {
    return this.safetyService.createShareLink(user.sub, dto);
  }

  @Public()
  @Get('safety/share-link/:token')
  @ApiOperation({ summary: 'Trang công khai cho người thân xem thông tin quán & bạn nhậu (12h TTL)' })
  @ApiParam({ name: 'token', description: 'Token chia sẻ an toàn (48 ký tự hex)', example: '8b4e32f0a1c2d3e4f5a6...' })
  @ApiOkResponse({ type: PublicSafetyLinkResponseDto, description: 'Thông tin quán, bạn nhậu & trạng thái check-in' })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto, description: 'Link không tồn tại hoặc đã hết hạn 12 giờ' })
  getShareLink(@Param('token') token: string) {
    return this.safetyService.getPublicShareLink(token);
  }

  @ApiBearerAuth()
  @ApiCookieAuth('access_token')
  @Get('safety/ride-links')
  @ApiOperation({ summary: 'Lấy Deep-link đặt xe Grab / XanhSM / Be an toàn (FR-09)' })
  @ApiQuery({ name: 'lat', required: false, type: Number, example: 10.7769, description: 'Vĩ độ điểm đến' })
  @ApiQuery({ name: 'lng', required: false, type: Number, example: 106.7009, description: 'Kinh độ điểm đến' })
  @ApiQuery({ name: 'name', required: false, type: String, example: 'Pasteur Street Brewing Co.', description: 'Tên điểm đến' })
  @ApiOkResponse({ type: RideLinksResponseDto, description: 'Danh sách deep-link Grab / XanhSM / Be + cảnh báo Không lái xe' })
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
  @ApiCookieAuth('access_token')
  @Post('matches/:id/review')
  @ApiOperation({
    summary: 'Gửi đánh giá ẩn danh 2 chiều & tự động cập nhật Trust Score (FR-09 BR-09.2/09.3)',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'UUID của kèo Match' })
  @ApiBody({ type: CreateReviewSwaggerDto })
  @ApiCreatedResponse({ type: CreateReviewResponseDto, description: 'Đã lưu đánh giá và cập nhật Trust Score đối phương' })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto, description: 'Không tìm thấy kèo Match' })
  @ApiConflictResponse({ type: ApiErrorResponseDto, description: 'Bạn đã gửi đánh giá cho kèo này rồi' })
  submitReview(
    @Param('id', new ParseUUIDPipe()) matchId: string,
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(CreateReviewSchema)) dto: CreateReviewDto,
  ) {
    return this.safetyService.submitMatchReview(matchId, user.sub, dto);
  }

  @ApiBearerAuth()
  @ApiCookieAuth('access_token')
  @Post('safety/reports')
  @ApiOperation({
    summary: 'Báo cáo khẩn cấp (Chim mồi / Ép uống / Quấy rối / Bom kèo) & chặn ngay lập tức',
  })
  @ApiBody({ type: CreateReportSwaggerDto })
  @ApiCreatedResponse({ type: CreateReportResponseDto, description: 'Đã ghi nhận báo cáo & chặn đối phương ngay lập tức' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Không thể tự báo cáo chính mình hoặc dữ liệu không hợp lệ' })
  createReport(
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(CreateReportSchema)) dto: CreateReportDto,
  ) {
    return this.safetyService.createReport(user.sub, dto);
  }

  @ApiBearerAuth()
  @ApiCookieAuth('access_token')
  @Post('safety/blocks')
  @ApiOperation({
    summary: 'Chặn người dùng từ chat 1-1 mà không bắt buộc tạo báo cáo',
  })
  @ApiBody({ type: CreateBlockSwaggerDto })
  @ApiCreatedResponse({ type: CreateBlockResponseDto, description: 'Đã chặn người dùng' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Không thể tự chặn chính mình' })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto, description: 'Không tìm thấy người dùng' })
  createBlock(
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(CreateBlockSchema)) dto: CreateBlockDto,
  ) {
    return this.safetyService.createBlock(user.sub, dto);
  }

  @ApiBearerAuth()
  @ApiCookieAuth('access_token')
  @Get('safety/blocks')
  @ApiOperation({ summary: 'Danh sách người đã chặn' })
  @ApiOkResponse({ type: [BlockedUserItemDto], description: 'Danh sách người đã chặn' })
  listBlocks(@CurrentUser() user: AuthUserPayload) {
    return this.safetyService.listBlocks(user.sub);
  }

  @ApiBearerAuth()
  @ApiCookieAuth('access_token')
  @Delete('safety/blocks/:blockedUserId')
  @ApiOperation({ summary: 'Bỏ chặn người dùng' })
  @ApiParam({ name: 'blockedUserId', format: 'uuid' })
  @ApiOkResponse({ type: UnblockResponseDto, description: 'Đã bỏ chặn' })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto, description: 'Không tìm thấy người đã chặn' })
  unblockUser(
    @CurrentUser() user: AuthUserPayload,
    @Param('blockedUserId', new ParseUUIDPipe()) blockedUserId: string,
  ) {
    return this.safetyService.unblockUser(user.sub, blockedUserId);
  }
}
