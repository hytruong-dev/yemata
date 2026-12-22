import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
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
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  BillSplitDto,
  BillSplitSchema,
  ConfirmVenueDto,
  ConfirmVenueSchema,
  SendMessageDto,
  SendMessageSchema,
} from '@yemata/shared';
import { AuthUserPayload, CurrentUser } from '../../common/decorators/current-user.decorator';
import { KycVerifiedGuard } from '../../common/guards/kyc-verified.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  ApiErrorResponseDto,
  BillSplitResponseDto,
  BillSplitSwaggerDto,
  ChatMessageDto,
  ConfirmVenueResponseDto,
  ConfirmVenueSwaggerDto,
  GetMessagesResponseDto,
  MarkConversationReadResponseDto,
  ConversationInboxResponseDto,
  MatchListItemDto,
  SendMessageSwaggerDto,
  UnreadSummaryResponseDto,
} from '../../common/swagger';
import { ChatService } from './chat.service';

@ApiTags('Matches, Realtime Chat & VietQR Bill Split')
@ApiBearerAuth()
@ApiCookieAuth('access_token')
@ApiUnauthorizedResponse({ type: ApiErrorResponseDto, description: 'Thiếu hoặc sai JWT Access Token' })
@ApiForbiddenResponse({ type: ApiErrorResponseDto, description: 'Chưa xác minh đủ 18 tuổi hoặc không thuộc phòng chat/kèo' })
@Controller()
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('matches')
  @ApiOperation({ summary: 'Danh sách kèo Match 1-1 của người dùng' })
  @ApiOkResponse({ type: [MatchListItemDto], description: 'Danh sách kèo Match 1-1 kèm thông tin đối phương & quán' })
  listMatches(@CurrentUser() user: AuthUserPayload) {
    return this.chatService.listMyMatches(user.sub);
  }

  @UseGuards(KycVerifiedGuard)
  @Patch('matches/:id/confirm-venue')
  @ApiOperation({
    summary: 'Đề xuất / Chốt quán điểm giữa & thời gian gặp mặt (FR-07 BR-07.3)',
    description:
      'Người đầu tiên gọi sẽ chuyển kèo sang `proposed` và gửi thẻ đề xuất vào chat. Khi người còn lại xác nhận cùng quán, trạng thái chuyển sang `confirmed` (`bothConfirmed: true`).',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'UUID của kèo Match' })
  @ApiBody({ type: ConfirmVenueSwaggerDto })
  @ApiOkResponse({ type: ConfirmVenueResponseDto, description: 'Trạng thái chốt quán điểm giữa' })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto, description: 'Không tìm thấy kèo Match hoặc quán' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Quán nằm trong danh sách đen (VENUE_BLACKLISTED) hoặc kèo đã kết thúc' })
  confirmVenue(
    @Param('id', new ParseUUIDPipe()) matchId: string,
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(ConfirmVenueSchema)) dto: ConfirmVenueDto,
  ) {
    return this.chatService.confirmVenue(matchId, user.sub, dto);
  }

  @Get('conversations')
  @ApiOperation({
    summary: 'Hộp thư Tin nhắn: hội thoại Match 1-1 và Group Table đã duyệt',
  })
  @ApiOkResponse({
    type: ConversationInboxResponseDto,
    description: 'Danh sách hội thoại kèm preview, unread và avatar/title',
  })
  listConversations(@CurrentUser() user: AuthUserPayload) {
    return this.chatService.listConversations(user.sub);
  }

  @Get('conversations/unread-summary')
  @ApiOperation({
    summary: 'Thống kê tổng số tin nhắn chưa đọc trên tất cả phòng Match & Bàn Nhóm (cho Unread Badge)',
  })
  @ApiOkResponse({ type: UnreadSummaryResponseDto, description: 'Tổng unread & chi tiết từng phòng chat' })
  getUnreadSummary(@CurrentUser() user: AuthUserPayload) {
    return this.chatService.getUnreadSummary(user.sub);
  }

  @Post('conversations/:id/read')
  @ApiOperation({ summary: 'Đánh dấu đã đọc hết tin nhắn trong phòng chat' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'UUID phòng chat (Match ID hoặc Table ID)' })
  @ApiQuery({ name: 'roomType', required: false, enum: ['match', 'table'], example: 'match' })
  @ApiCreatedResponse({ type: MarkConversationReadResponseDto, description: 'Đã cập nhật mốc đã đọc' })
  markConversationRead(
    @Param('id', new ParseUUIDPipe()) roomId: string,
    @CurrentUser() user: AuthUserPayload,
    @Query('roomType') roomType: 'match' | 'table' = 'match',
  ) {
    return this.chatService.markConversationRead(
      roomId,
      roomType === 'table' ? 'table' : 'match',
      user.sub,
    );
  }

  @Get('conversations/:id/messages')
  @ApiOperation({ summary: 'Tải lịch sử tin nhắn phòng Match hoặc Group Table (FR-08)' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'UUID của Match (khi roomType=match) hoặc GroupTable (khi roomType=table)' })
  @ApiQuery({ name: 'roomType', required: false, enum: ['match', 'table'], example: 'match', description: 'Loại phòng chat' })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 50, description: 'Số lượng tin nhắn gần nhất (1 - 100)' })
  @ApiOkResponse({ type: GetMessagesResponseDto, description: 'Danh sách tin nhắn + quickReplies gợi ý sẵn' })
  getMessages(
    @Param('id', new ParseUUIDPipe()) roomId: string,
    @CurrentUser() user: AuthUserPayload,
    @Query('roomType') roomType: 'match' | 'table' = 'match',
    @Query('limit') limit?: string,
  ) {
    const parsedLimit = limit ? Number(limit) : 50;
    return this.chatService.getMessages(
      roomId,
      roomType === 'table' ? 'table' : 'match',
      user.sub,
      Number.isFinite(parsedLimit) ? parsedLimit : 50,
    );
  }

  @UseGuards(KycVerifiedGuard)
  @Post('conversations/:id/messages')
  @ApiOperation({ summary: 'Gửi tin nhắn văn bản / ảnh / đề xuất vào khung chat (FR-08)' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'UUID phòng chat (Match ID hoặc Table ID)' })
  @ApiBody({ type: SendMessageSwaggerDto })
  @ApiCreatedResponse({ type: ChatMessageDto, description: 'Tin nhắn đã lưu và phát realtime qua Socket.IO' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Nội dung tin nhắn không hợp lệ' })
  sendMessage(
    @Param('id', new ParseUUIDPipe()) roomId: string,
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(SendMessageSchema)) dto: SendMessageDto,
  ) {
    return this.chatService.sendMessage(roomId, user.sub, dto);
  }

  @UseGuards(KycVerifiedGuard)
  @Post('conversations/:id/bill-split')
  @ApiOperation({
    summary:
      'Máy tính chia bill Campuchia (làm tròn lên 1.000đ) + tạo thẻ VietQR gửi vào chat (FR-08 BR-08.2)',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'UUID phòng chat (Match ID hoặc Table ID)' })
  @ApiBody({ type: BillSplitSwaggerDto })
  @ApiCreatedResponse({ type: BillSplitResponseDto, description: 'Thẻ chia bill VietQR đã được tạo & gửi vào phòng chat' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Số tiền, số người hoặc số tài khoản không hợp lệ' })
  createBillSplit(
    @Param('id', new ParseUUIDPipe()) roomId: string,
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(BillSplitSchema)) dto: BillSplitDto,
  ) {
    return this.chatService.createBillSplitCard(roomId, user.sub, dto);
  }
}
