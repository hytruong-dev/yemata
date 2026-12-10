import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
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
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CreateSwipeDto, CreateSwipeSchema } from '@yemata/shared';
import { AuthUserPayload, CurrentUser } from '../../common/decorators/current-user.decorator';
import { KycVerifiedGuard } from '../../common/guards/kyc-verified.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  ApiErrorResponseDto,
  CreateSwipeSwaggerDto,
  IncomingInvitesResponseDto,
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

  @Get('incoming')
  @ApiOperation({
    summary: 'Danh sách lời mời Rủ Nhậu / Mời 1 Ly đang chờ phản hồi (trong 24h)',
    description:
      'Trả về những bạn nhậu đã quẹt phải (`like` hoặc `super_invite`) cho bạn trong 24h qua (chỉ trả về tọa độ làm mờ 200-400m và khoảng cách làm tròn).',
  })
  @ApiOkResponse({ type: IncomingInvitesResponseDto, description: 'Danh sách lời mời đang chờ' })
  getIncomingInvites(@CurrentUser() user: AuthUserPayload) {
    return this.swipeService.getIncomingInvites(user.sub);
  }

  @UseGuards(KycVerifiedGuard)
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

  @UseGuards(KycVerifiedGuard)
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
