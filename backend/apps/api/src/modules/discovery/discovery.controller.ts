import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DiscoveryQueryDto, DiscoveryQuerySchema } from '@zomate/shared';
import { AuthUserPayload, CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { DiscoveryService } from './discovery.service';

@ApiTags('Discovery & Geo-Radar')
@ApiBearerAuth()
@Controller('discovery')
export class DiscoveryController {
  constructor(private readonly discoveryService: DiscoveryService) {}

  @Get('feed')
  @ApiOperation({
    summary:
      'Lấy danh sách thẻ quẹt xếp hạng theo điểm ưu tiên + tọa độ fuzzed (200-400m) cho Radar (FR-04 & FR-05)',
  })
  getFeed(
    @CurrentUser() user: AuthUserPayload,
    @Query(new ZodValidationPipe(DiscoveryQuerySchema)) query: DiscoveryQueryDto,
  ) {
    return this.discoveryService.getDiscoveryFeed(user.sub, user.subscriptionTier, query);
  }
}

