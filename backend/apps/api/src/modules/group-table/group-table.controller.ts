import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CreateGroupTableDto,
  CreateGroupTableSchema,
  CreateTableRequestDto,
  CreateTableRequestSchema,
  DecideTableRequestDto,
  DecideTableRequestSchema,
  GeoQueryDto,
  GeoQuerySchema,
} from '@zomate/shared';
import { AuthUserPayload, CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { GroupTableService } from './group-table.service';

@ApiTags('Group Tables (Ghép Bàn Nhóm)')
@ApiBearerAuth()
@Controller('tables')
export class GroupTableController {
  constructor(private readonly groupTableService: GroupTableService) {}

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách bàn ghép đang mở quanh đây (FR-06)' })
  listTables(@Query(new ZodValidationPipe(GeoQuerySchema)) query: GeoQueryDto) {
    return this.groupTableService.listNearbyTables({
      lat: query.lat,
      lng: query.lng,
      radiusMeters: query.radius ?? 5000,
      vibeCategory: query.vibe && query.vibe !== 'all' ? query.vibe : undefined,
    });
  }

  @Post()
  @ApiOperation({ summary: 'Mở bàn ghép mới (tự động đóng sau 4h, FR-06 BR-06.1)' })
  createTable(
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(CreateGroupTableSchema)) dto: CreateGroupTableDto,
  ) {
    return this.groupTableService.createTable(user.sub, user.subscriptionTier, dto);
  }

  @Post(':id/requests')
  @ApiOperation({ summary: 'Gửi yêu cầu xin nhập hội vào bàn (FR-06 BR-06.2)' })
  requestToJoin(
    @Param('id', new ParseUUIDPipe()) tableId: string,
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(CreateTableRequestSchema)) dto: CreateTableRequestDto,
  ) {
    return this.groupTableService.requestToJoin(tableId, user.sub, dto);
  }

  @Get(':id/requests')
  @ApiOperation({ summary: 'Chủ bàn xem danh sách người xin nhập hội + điểm uy tín' })
  listRequests(
    @Param('id', new ParseUUIDPipe()) tableId: string,
    @CurrentUser() user: AuthUserPayload,
  ) {
    return this.groupTableService.listTableRequests(tableId, user.sub);
  }

  @Patch(':id/requests/:reqId')
  @ApiOperation({
    summary: 'Chủ bàn duyệt (approved) hoặc từ chối (rejected) với Redis Atomic Lock (FR-06)',
  })
  decideRequest(
    @Param('id', new ParseUUIDPipe()) tableId: string,
    @Param('reqId', new ParseUUIDPipe()) reqId: string,
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(DecideTableRequestSchema)) dto: DecideTableRequestDto,
  ) {
    return this.groupTableService.decideRequest(tableId, reqId, user.sub, dto);
  }
}
