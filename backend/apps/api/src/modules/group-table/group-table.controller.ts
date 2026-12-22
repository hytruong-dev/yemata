import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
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
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  CreateGroupTableDto,
  CreateGroupTableSchema,
  CreateTableRequestDto,
  CreateTableRequestSchema,
  DecideTableRequestDto,
  DecideTableRequestSchema,
  GeoQueryDto,
  GeoQuerySchema,
  VIBE_CATEGORIES,
} from '@yemata/shared';
import { AuthUserPayload, CurrentUser } from '../../common/decorators/current-user.decorator';
import { KycVerifiedGuard } from '../../common/guards/kyc-verified.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  ApiErrorResponseDto,
  CreateGroupTableResponseDto,
  CreateGroupTableSwaggerDto,
  CreateTableRequestSwaggerDto,
  DecideTableRequestResponseDto,
  DecideTableRequestSwaggerDto,
  GroupTableDetailDto,
  GroupTableItemDto,
  TableApplicantRequestItemDto,
  TableJoinRequestResponseDto,
} from '../../common/swagger';
import { GroupTableService } from './group-table.service';

@ApiTags('Group Tables (Ghép Bàn Nhóm)')
@ApiBearerAuth()
@ApiCookieAuth('access_token')
@ApiUnauthorizedResponse({ type: ApiErrorResponseDto, description: 'Thiếu hoặc sai JWT Access Token' })
@ApiForbiddenResponse({ type: ApiErrorResponseDto, description: 'Chưa xác minh đủ 18 tuổi hoặc không có quyền' })
@Controller('tables')
export class GroupTableController {
  constructor(private readonly groupTableService: GroupTableService) {}

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách bàn ghép đang mở quanh đây (FR-06)' })
  @ApiQuery({ name: 'lat', required: true, type: Number, example: 10.7769, description: 'Vĩ độ hiện tại' })
  @ApiQuery({ name: 'lng', required: true, type: Number, example: 106.7009, description: 'Kinh độ hiện tại' })
  @ApiQuery({ name: 'radius', required: false, type: Number, example: 5000, description: 'Bán kính tìm kiếm (500 - 15000m)' })
  @ApiQuery({ name: 'vibe', required: false, enum: ['all', ...VIBE_CATEGORIES], example: 'all' })
  @ApiOkResponse({ type: [GroupTableItemDto], description: 'Danh sách các bàn ghép đang mở quanh bạn' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Thiếu tọa độ lat/lng' })
  listTables(
    @Query(new ZodValidationPipe(GeoQuerySchema)) query: GeoQueryDto,
    @CurrentUser() user: AuthUserPayload,
  ) {
    return this.groupTableService.listNearbyTables({
      lat: query.lat,
      lng: query.lng,
      radiusMeters: query.radius ?? 5000,
      vibeCategory: query.vibe && query.vibe !== 'all' ? query.vibe : undefined,
      userId: user.sub,
    });
  }

  @UseGuards(KycVerifiedGuard)
  @Post()
  @ApiOperation({ summary: 'Mở bàn ghép mới (tự động đóng sau 4h, FR-06 BR-06.1)' })
  @ApiBody({ type: CreateGroupTableSwaggerDto })
  @ApiCreatedResponse({ type: CreateGroupTableResponseDto, description: 'Đã mở bàn ghép thành công' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Nội dung vi phạm kiểm duyệt hoặc dữ liệu sai' })
  @ApiTooManyRequestsResponse({ type: ApiErrorResponseDto, description: 'Tài khoản Free chỉ được mở tối đa 1 bàn/ngày' })
  createTable(
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(CreateGroupTableSchema)) dto: CreateGroupTableDto,
  ) {
    return this.groupTableService.createTable(user.sub, user.subscriptionTier, dto);
  }

  @UseGuards(KycVerifiedGuard)
  @Post(':id/requests')
  @ApiOperation({ summary: 'Gửi yêu cầu xin nhập hội vào bàn (FR-06 BR-06.2)' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'UUID của bàn ghép' })
  @ApiBody({ type: CreateTableRequestSwaggerDto })
  @ApiCreatedResponse({ type: TableJoinRequestResponseDto, description: 'Đã gửi yêu cầu xin nhập hội' })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto, description: 'Không tìm thấy bàn ghép' })
  @ApiConflictResponse({ type: ApiErrorResponseDto, description: 'Bạn đã gửi yêu cầu vào bàn này rồi' })
  requestToJoin(
    @Param('id', new ParseUUIDPipe()) tableId: string,
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(CreateTableRequestSchema)) dto: CreateTableRequestDto,
  ) {
    return this.groupTableService.requestToJoin(tableId, user.sub, dto);
  }

  @Get(':id/requests')
  @ApiOperation({ summary: 'Chủ bàn xem danh sách người xin nhập hội + điểm uy tín' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'UUID của bàn ghép' })
  @ApiOkResponse({ type: [TableApplicantRequestItemDto], description: 'Danh sách người xin nhập hội' })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto, description: 'Không tìm thấy bàn ghép' })
  listRequests(
    @Param('id', new ParseUUIDPipe()) tableId: string,
    @CurrentUser() user: AuthUserPayload,
  ) {
    return this.groupTableService.listTableRequests(tableId, user.sub);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Chi tiết bàn ghép (tọa độ đã làm mờ, không lộ địa chỉ khi chưa duyệt)' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'UUID của bàn ghép' })
  @ApiQuery({ name: 'lat', required: false, type: Number })
  @ApiQuery({ name: 'lng', required: false, type: Number })
  @ApiOkResponse({ type: GroupTableDetailDto, description: 'Chi tiết bàn ghép' })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto, description: 'Không tìm thấy bàn ghép' })
  getTable(
    @Param('id', new ParseUUIDPipe()) tableId: string,
    @CurrentUser() user: AuthUserPayload,
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
  ) {
    const parsedLat = lat != null ? Number(lat) : undefined;
    const parsedLng = lng != null ? Number(lng) : undefined;
    const coords =
      parsedLat != null &&
      parsedLng != null &&
      Number.isFinite(parsedLat) &&
      Number.isFinite(parsedLng)
        ? { lat: parsedLat, lng: parsedLng }
        : undefined;
    return this.groupTableService.getTableById(tableId, user.sub, coords);
  }

  @UseGuards(KycVerifiedGuard)
  @Patch(':id/requests/:reqId')
  @ApiOperation({
    summary: 'Chủ bàn duyệt (approved) hoặc từ chối (rejected) với Redis Atomic Lock (FR-06)',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'UUID của bàn ghép' })
  @ApiParam({ name: 'reqId', format: 'uuid', description: 'UUID của yêu cầu xin nhập hội' })
  @ApiBody({ type: DecideTableRequestSwaggerDto })
  @ApiOkResponse({ type: DecideTableRequestResponseDto, description: 'Đã duyệt/từ chối thành công' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Bàn đã đủ chỗ hoặc yêu cầu đã được xử lý trước đó' })
  decideRequest(
    @Param('id', new ParseUUIDPipe()) tableId: string,
    @Param('reqId', new ParseUUIDPipe()) reqId: string,
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(DecideTableRequestSchema)) dto: DecideTableRequestDto,
  ) {
    return this.groupTableService.decideRequest(tableId, reqId, user.sub, dto);
  }
}
