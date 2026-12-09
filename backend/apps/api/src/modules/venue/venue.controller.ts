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
  GeoQueryDto,
  GeoQuerySchema,
  MidpointQueryDto,
  MidpointQuerySchema,
  VIBE_CATEGORIES,
} from '@yemata/shared';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  ApiErrorResponseDto,
  MidpointVenuesResponseDto,
  VenueItemDto,
} from '../../common/swagger';
import { VenueService } from './venue.service';

@ApiTags('Venues (Quán Nhậu Uy Tín & Điểm Giữa)')
@ApiBearerAuth()
@ApiCookieAuth('access_token')
@ApiUnauthorizedResponse({ type: ApiErrorResponseDto, description: 'Thiếu hoặc sai JWT Access Token' })
@ApiForbiddenResponse({ type: ApiErrorResponseDto, description: 'Chưa xác minh đủ 18 tuổi' })
@Controller('venues')
export class VenueController {
  constructor(private readonly venueService: VenueService) {}

  @Get('nearby')
  @ApiOperation({ summary: 'Tìm danh sách quán nhậu uy tín (không blacklist) quanh tọa độ' })
  @ApiQuery({ name: 'lat', required: true, type: Number, example: 10.7769, description: 'Vĩ độ tâm tìm kiếm' })
  @ApiQuery({ name: 'lng', required: true, type: Number, example: 106.7009, description: 'Kinh độ tâm tìm kiếm' })
  @ApiQuery({ name: 'radius', required: false, type: Number, example: 3000, description: 'Bán kính tìm kiếm (500 - 15000m)' })
  @ApiQuery({ name: 'vibe', required: false, enum: ['all', ...VIBE_CATEGORIES], example: 'all', description: 'Lọc theo gu quán' })
  @ApiOkResponse({ type: [VenueItemDto], description: 'Danh sách quán nhậu uy tín (ưu tiên đối tác YÊMATA)' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Thiếu hoặc sai định dạng lat/lng' })
  findNearby(@Query(new ZodValidationPipe(GeoQuerySchema)) query: GeoQueryDto) {
    return this.venueService.findNearbyVenues({
      lat: query.lat,
      lng: query.lng,
      radiusMeters: query.radius ?? 3000,
      vibeCategory: query.vibe && query.vibe !== 'all' ? query.vibe : undefined,
    });
  }

  @Get('midpoint')
  @ApiOperation({ summary: 'Gợi ý Top 3 quán điểm giữa (PostGIS ST_Centroid, FR-07)' })
  @ApiQuery({ name: 'latA', required: true, type: Number, example: 10.7769, description: 'Vĩ độ của bạn' })
  @ApiQuery({ name: 'lngA', required: true, type: Number, example: 106.7009, description: 'Kinh độ của bạn' })
  @ApiQuery({ name: 'latB', required: true, type: Number, example: 10.7905, description: 'Vĩ độ của bạn nhậu' })
  @ApiQuery({ name: 'lngB', required: true, type: Number, example: 106.6851, description: 'Kinh độ của bạn nhậu' })
  @ApiQuery({ name: 'vibe', required: false, enum: ['all', ...VIBE_CATEGORIES], example: 'craft_beer' })
  @ApiOkResponse({ type: MidpointVenuesResponseDto, description: 'Tọa độ điểm giữa + Top 3 quán gợi ý' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Thiếu hoặc sai tọa độ điểm A / B' })
  findMidpoint(@Query(new ZodValidationPipe(MidpointQuerySchema)) query: MidpointQueryDto) {
    return this.venueService.findMidpointVenues(
      { lat: query.latA, lng: query.lngA },
      { lat: query.latB, lng: query.lngB },
      query.vibe && query.vibe !== 'all' ? query.vibe : undefined,
    );
  }
}
