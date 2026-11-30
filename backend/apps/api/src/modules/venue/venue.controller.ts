import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  GeoQueryDto,
  GeoQuerySchema,
  MidpointQueryDto,
  MidpointQuerySchema,
} from '@zomate/shared';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { VenueService } from './venue.service';

@ApiTags('Venues (Quán Nhậu Uy Tín & Điểm Giữa)')
@ApiBearerAuth()
@Controller('venues')
export class VenueController {
  constructor(private readonly venueService: VenueService) {}

  @Get('nearby')
  @ApiOperation({ summary: 'Tìm danh sách quán nhậu uy tín (không blacklist) quanh tọa độ' })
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
  findMidpoint(@Query(new ZodValidationPipe(MidpointQuerySchema)) query: MidpointQueryDto) {
    return this.venueService.findMidpointVenues(
      { lat: query.latA, lng: query.lngA },
      { lat: query.latB, lng: query.lngB },
      query.vibe && query.vibe !== 'all' ? query.vibe : undefined,
    );
  }
}
