import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  BillSplitDto,
  BillSplitSchema,
  ConfirmVenueDto,
  ConfirmVenueSchema,
  SendMessageDto,
  SendMessageSchema,
} from '@zomate/shared';
import { AuthUserPayload, CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ChatService } from './chat.service';

@ApiTags('Matches, Realtime Chat & VietQR Bill Split')
@ApiBearerAuth()
@Controller()
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('matches')
  @ApiOperation({ summary: 'Danh sách kèo Match 1-1 của người dùng' })
  listMatches(@CurrentUser() user: AuthUserPayload) {
    return this.chatService.listMyMatches(user.sub);
  }

  @Patch('matches/:id/confirm-venue')
  @ApiOperation({
    summary: 'Đề xuất / Chốt quán điểm giữa & thời gian gặp mặt (FR-07 BR-07.3)',
  })
  confirmVenue(
    @Param('id', new ParseUUIDPipe()) matchId: string,
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(ConfirmVenueSchema)) dto: ConfirmVenueDto,
  ) {
    return this.chatService.confirmVenue(matchId, user.sub, dto);
  }

  @Get('conversations/:id/messages')
  @ApiOperation({ summary: 'Tải lịch sử tin nhắn phòng Match hoặc Group Table (FR-08)' })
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

  @Post('conversations/:id/messages')
  @ApiOperation({ summary: 'Gửi tin nhắn văn bản / ảnh / đề xuất vào khung chat (FR-08)' })
  sendMessage(
    @Param('id', new ParseUUIDPipe()) roomId: string,
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(SendMessageSchema)) dto: SendMessageDto,
  ) {
    return this.chatService.sendMessage(roomId, user.sub, dto);
  }

  @Post('conversations/:id/bill-split')
  @ApiOperation({
    summary:
      'Máy tính chia bill Campuchia (làm tròn lên 1.000đ) + tạo thẻ VietQR gửi vào chat (FR-08 BR-08.2)',
  })
  createBillSplit(
    @Param('id', new ParseUUIDPipe()) roomId: string,
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(BillSplitSchema)) dto: BillSplitDto,
  ) {
    return this.chatService.createBillSplitCard(roomId, user.sub, dto);
  }
}
