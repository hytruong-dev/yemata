import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CreateSwipeDto, CreateSwipeSchema } from '@zomate/shared';
import { AuthUserPayload, CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  ApiErrorResponseDto,
  CreateSwipeSwaggerDto,
  RewindSwipeResponseDto,
  SwipeResponseDto,
} from '../../common/swagger';
import { SwipeService } from './swipe.service';

@ApiTags('Swipe & Match Engine')
@ApiBearerAuth()
@ApiCookieAuth('access_token')
@ApiUnauthorizedResponse({ type: ApiErrorResponseDto, description: 'Thiếu hoặc sai JWT Access Token' })
@ApiForbiddenResponse({ type: ApiErrorResponseDto, description: 'Chưa xác minh đủ 18 tuổi' })
@Controller('swipes')
export class SwipeController {
  constructor(private readonly swipeService: SwipeService) { }

  @Post()
  @ApiOperation({
    summary:
      'Gửi hành động pass / like / super_invite (Hot Path < 15ms); trả về isMatch + Top 3 quán điểm giữa (FR-04 & FR-07)',
    description:
      'Nếu 2 bên cùng Like hoặc Super Invite nhau, hệ thống tự tạo phòng Match 1-1 (`matchId`) và gợi ý ngay Top 3 quán điểm giữa (`midpointVenues`).',
  })
  @ApiBody({ type: CreateSwipeSwaggerDto })
  @ApiCreatedResponse({ type: SwipeResponseDto, description: 'Kết quả quẹt thẻ & thông tin Match nếu tương hợp' })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Tự quẹt chính mình hoặc inviteNote vi phạm kiểm duyệt nội dung',
  })
  @ApiTooManyRequestsResponse({
    type: ApiErrorResponseDto,
    description: 'Vượt hạn mức quẹt theo giờ hoặc lượt Super Invite trong ngày',
  })
  swipe(
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(CreateSwipeSchema)) dto: CreateSwipeDto,
  ) {
    return this.swipeService.swipe(user.sub, user.subscriptionTier, dto);
  }

  @Post('rewind')
  @ApiOperation({ summary: 'Hoàn tác thẻ vừa quẹt trái gần nhất (FR-04 BR-04.3)' })
  @ApiCreatedResponse({ type: RewindSwipeResponseDto, description: 'Đã hoàn tác và trả lại hồ sơ vừa quẹt trái' })
  @ApiNotFoundResponse({
    type: ApiErrorResponseDto,
    description: 'Không có thẻ quẹt trái nào gần đây để hoàn tác (SWIPE_REWIND_EMPTY)',
  })
  rewind(@CurrentUser() user: AuthUserPayload) {
    return this.swipeService.rewindLastPass(user.sub);
  }
}
