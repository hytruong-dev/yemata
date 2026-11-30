import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateSwipeDto, CreateSwipeSchema } from '@zomate/shared';
import { AuthUserPayload, CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { SwipeService } from './swipe.service';

@ApiTags('Swipe & Match Engine')
@ApiBearerAuth()
@Controller('swipes')
export class SwipeController {
  constructor(private readonly swipeService: SwipeService) {}

  @Post()
  @ApiOperation({
    summary:
      'Gửi hành động pass / like / super_invite (Hot Path < 15ms); trả về isMatch + Top 3 quán điểm giữa (FR-04 & FR-07)',
  })
  swipe(
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(CreateSwipeSchema)) dto: CreateSwipeDto,
  ) {
    return this.swipeService.swipe(user.sub, user.subscriptionTier, dto);
  }

  @Post('rewind')
  @ApiOperation({ summary: 'Hoàn tác thẻ vừa quẹt trái gần nhất (FR-04 BR-04.3)' })
  rewind(@CurrentUser() user: AuthUserPayload) {
    return this.swipeService.rewindLastPass(user.sub);
  }
}

