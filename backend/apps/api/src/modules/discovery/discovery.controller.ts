import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  DiscoveryQueryDto,
  DiscoveryQuerySchema,
  GENDERS,
  TIME_SLOTS,
  VIBE_CATEGORIES,
} from '@zomate/shared';
import { AuthUserPayload, CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ApiErrorResponseDto, DiscoveryFeedResponseDto } from '../../common/swagger';
import { DiscoveryService } from './discovery.service';

@ApiTags('Discovery & Geo-Radar')
@ApiBearerAuth()
@ApiCookieAuth('access_token')
@ApiUnauthorizedResponse({ type: ApiErrorResponseDto, description: 'Thiếu hoặc sai JWT Access Token' })
@ApiForbiddenResponse({ type: ApiErrorResponseDto, description: 'Chưa xác minh đủ 18 tuổi' })
@Controller('discovery')
export class DiscoveryController {
  constructor(private readonly discoveryService: DiscoveryService) {}

  @Get('feed')
  @ApiOperation({
    summary:
      'Lấy danh sách thẻ quẹt xếp hạng theo điểm ưu tiên + tọa độ fuzzed (200-400m) cho Radar (FR-04 & FR-05)',
    description:
      'Yêu cầu người dùng đã bật Lên Đèn (`POST /api/sessions/live`). Trả về `cards` (danh sách thẻ quẹt) và `radarPins` (gồm cả user cá nhân và bàn ghép nhóm đang mở).',
  })
  @ApiQuery({ name: 'radius', required: false, type: Number, example: 3000, description: 'Bán kính tìm kiếm (1000 - 15000m, mặc định 3000m)' })
  @ApiQuery({ name: 'vibe', required: false, enum: ['all', ...VIBE_CATEGORIES], example: 'all', description: 'Lọc theo gu quán nhậu' })
  @ApiQuery({ name: 'timeSlot', required: false, enum: ['all', ...TIME_SLOTS], example: 'all', description: 'Lọc theo khung giờ rảnh' })
  @ApiQuery({ name: 'gender', required: false, enum: ['all', ...GENDERS], example: 'all', description: 'Lọc theo giới tính' })
  @ApiQuery({ name: 'kycOnly', required: false, type: Boolean, example: false, description: 'Chỉ hiện bạn nhậu đã xác thực KYC ✓' })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 20, description: 'Số lượng thẻ tối đa (1 - 50)' })
  @ApiOkResponse({ type: DiscoveryFeedResponseDto, description: 'Danh sách thẻ quẹt & Pin bản đồ Radar' })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Chưa bật Lên Đèn (LIVE_SESSION_REQUIRED_FOR_DISCOVERY) hoặc tham số lọc sai',
  })
  getFeed(
    @CurrentUser() user: AuthUserPayload,
    @Query(new ZodValidationPipe(DiscoveryQuerySchema)) query: DiscoveryQueryDto,
  ) {
    return this.discoveryService.getDiscoveryFeed(user.sub, user.subscriptionTier, query);
  }
}
