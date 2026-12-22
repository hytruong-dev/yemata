import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BillSplitDto,
  buildVietQrUrl,
  calculateEqualBillSplit,
  ConfirmVenueDto,
  roundUpToNearestThousand,
  SendMessageDto,
  YEMATA_CONSTANTS,
  YEMATA_ERROR_CODES,
} from '@yemata/shared';
import { Queue } from 'bullmq';
import { JOB_NAMES, QUEUE_NAMES } from '../../common/constants/queues';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { NotificationService } from '../../infrastructure/notification/notification.service';
import { VenueService } from '../venue/venue.service';

@Injectable()
export class ChatService {
  constructor(
    private readonly db: DatabaseService,
    private readonly venueService: VenueService,
    private readonly notificationService: NotificationService,
    @InjectQueue(QUEUE_NAMES.MEETUP_LIFECYCLE)
    private readonly meetupLifecycleQueue: Queue,
  ) {}

  async listMyMatches(userId: string) {
    const res = await this.db.query<{
      id: string;
      meetup_status: string;
      scheduled_time: string | null;
      confirmed_by_a: boolean;
      confirmed_by_b: boolean;
      created_at: string;
      partner_id: string;
      partner_name: string;
      partner_avatar: string | null;
      partner_trust_score: number;
      partner_kyc: boolean;
      user_a_id: string;
      venue_id: string | null;
      venue_name: string | null;
      venue_address: string | null;
      venue_vibe: string | null;
      unread_count: string;
      last_msg_id: string | null;
      last_msg_type: string | null;
      last_msg_content: string | null;
      last_msg_sender_id: string | null;
      last_msg_created_at: string | null;
    }>(
      `SELECT
         m.id, m.meetup_status, m.scheduled_time::text,
         m.confirmed_by_a, m.confirmed_by_b, m.created_at::text,
         u.id AS partner_id, u.display_name AS partner_name,
         u.avatar_url AS partner_avatar, u.trust_score AS partner_trust_score,
         u.is_kyc_verified AS partner_kyc, m.user_a_id,
         v.id AS venue_id, v.name AS venue_name, v.address AS venue_address,
         v.vibe_category AS venue_vibe,
         COALESCE((
           SELECT COUNT(*)::text
           FROM messages msg
           LEFT JOIN conversation_reads cr
             ON cr.room_type = 'match' AND cr.room_id = m.id AND cr.user_id = $1
           WHERE msg.match_id = m.id
             AND msg.sender_id <> $1
             AND msg.created_at > COALESCE(cr.last_read_at, '1970-01-01'::timestamptz)
         ), '0') AS unread_count,
         lm.id AS last_msg_id,
         lm.msg_type AS last_msg_type,
         lm.content AS last_msg_content,
         lm.sender_id AS last_msg_sender_id,
         lm.created_at::text AS last_msg_created_at
       FROM matches m
       JOIN users u ON u.id = CASE WHEN m.user_a_id = $1 THEN m.user_b_id ELSE m.user_a_id END
       LEFT JOIN venues v ON v.id = m.selected_venue_id
       LEFT JOIN LATERAL (
         SELECT id, msg_type, content, sender_id, created_at
         FROM messages
         WHERE match_id = m.id
         ORDER BY created_at DESC
         LIMIT 1
       ) lm ON TRUE
       WHERE m.user_a_id = $1 OR m.user_b_id = $1
       ORDER BY COALESCE(lm.created_at, m.created_at) DESC
       LIMIT 50`,
      [userId],
    );
    return res.rows.map((row) => {
      const isUserA = row.user_a_id === userId;
      return {
        ...row,
        meetupStatus: row.meetup_status,
        scheduledTime: row.scheduled_time,
        confirmedByA: row.confirmed_by_a,
        confirmedByB: row.confirmed_by_b,
        myConfirmed: isUserA ? row.confirmed_by_a : row.confirmed_by_b,
        partnerConfirmed: isUserA ? row.confirmed_by_b : row.confirmed_by_a,
        createdAt: row.created_at,
        unreadCount: Number(row.unread_count ?? 0),
        lastMessage: row.last_msg_id
          ? {
              id: row.last_msg_id,
              msgType: row.last_msg_type,
              content: row.last_msg_content,
              senderId: row.last_msg_sender_id,
              createdAt: row.last_msg_created_at,
            }
          : null,
        partner: {
          id: row.partner_id,
          displayName: row.partner_name,
          avatarUrl: row.partner_avatar,
          trustScore: row.partner_trust_score,
          isKycVerified: row.partner_kyc,
        },
        venue: row.venue_id
          ? {
              id: row.venue_id,
              name: row.venue_name,
              address: row.venue_address,
              vibeCategory: row.venue_vibe,
            }
          : null,
      };
    });
  }

  /**
   * FR-07 BR-07.3: Propose & confirm a midpoint venue + meetup time.
   * When both sides confirm (or second side confirms proposed venue), meetup_status -> 'confirmed',
   * scheduling 30m reminder + 12h anonymous review prompt in BullMQ.
   */
  async confirmVenue(matchId: string, userId: string, dto: ConfirmVenueDto) {
    const matchRes = await this.db.query<{
      id: string;
      user_a_id: string;
      user_b_id: string;
      selected_venue_id: string | null;
      meetup_status: string;
      confirmed_by_a: boolean;
      confirmed_by_b: boolean;
    }>(
      `SELECT id, user_a_id, user_b_id, selected_venue_id, meetup_status, confirmed_by_a, confirmed_by_b
       FROM matches WHERE id = $1`,
      [matchId],
    );
    const match = matchRes.rows[0];
    if (!match) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.MATCH_NOT_FOUND,
        message: 'Không tìm thấy kèo Match.',
        detail: `Match ${matchId} does not exist.`,
      });
    }
    if (match.user_a_id !== userId && match.user_b_id !== userId) {
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.MATCH_FORBIDDEN,
        message: 'Bạn không thuộc kèo Match này.',
        detail: `User ${userId} is neither user_a nor user_b of match ${matchId}.`,
      });
    }
    if (['cancelled', 'expired', 'completed', 'reviewed'].includes(match.meetup_status)) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.MATCH_INVALID_STATE,
        message: `Không thể chốt quán ở trạng thái ${match.meetup_status}.`,
        detail: `Match ${matchId} is already in terminal state=${match.meetup_status}.`,
      });
    }

    const venue = await this.venueService.getVenueById(dto.venueId);
    if (!venue) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.VENUE_NOT_FOUND,
        message: 'Quán nhậu không tồn tại trong hệ thống.',
        detail: `Venue ${dto.venueId} not found.`,
      });
    }
    if (venue.is_blacklisted) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.VENUE_BLACKLISTED,
        message:
          '⚠️ CẢNH BÁO AN TOÀN: Quán này nằm trong danh sách đen (nghi vấn chặt chém/Booking Bar) và đã bị chặn.',
        detail: `Venue ${dto.venueId} is blacklisted.`,
      });
    }

    const isUserA = match.user_a_id === userId;
    const sameProposal = match.selected_venue_id === dto.venueId;
    const nextConfirmedA = isUserA ? true : sameProposal ? match.confirmed_by_a : false;
    const nextConfirmedB = !isUserA ? true : sameProposal ? match.confirmed_by_b : false;
    const bothConfirmed = nextConfirmedA && nextConfirmedB;
    const nextStatus = bothConfirmed ? 'confirmed' : 'proposed';

    await this.db.query(
      `UPDATE matches
       SET selected_venue_id = $2,
           scheduled_time = $3::timestamptz,
           confirmed_by_a = $4,
           confirmed_by_b = $5,
           meetup_status = $6,
           updated_at = NOW()
       WHERE id = $1`,
      [
        matchId,
        dto.venueId,
        dto.scheduledTime,
        nextConfirmedA,
        nextConfirmedB,
        nextStatus,
      ],
    );

    const cardContent = bothConfirmed
      ? `🍻 CHỐT KÈO THÀNH CÔNG tại ${venue.name}! Hẹn gặp lúc ${dto.scheduledTime}.`
      : `📍 Đề xuất quán: ${venue.name} lúc ${dto.scheduledTime}. Bấm "Chốt Kèo 🍻" để xác nhận!`;

    const msg = await this.insertMessageInternal({
      roomId: matchId,
      roomType: 'match',
      senderId: userId,
      msgType: 'venue_proposal',
      content: cardContent,
      metadata: {
        venueId: venue.id,
        venueName: venue.name,
        venueAddress: venue.address,
        vibeCategory: venue.vibe_category,
        scheduledTime: dto.scheduledTime,
        meetupStatus: nextStatus,
        bothConfirmed,
      },
    });

    if (bothConfirmed) {
      const scheduledMs = new Date(dto.scheduledTime).getTime();
      const nowMs = Date.now();
      const remindDelay =
        scheduledMs - nowMs - YEMATA_CONSTANTS.MEETUP_REMINDER_BEFORE_MINUTES * 60 * 1000;
      const reviewDelay =
        Math.max(0, scheduledMs - nowMs) +
        YEMATA_CONSTANTS.REVIEW_PROMPT_DELAY_HOURS * 60 * 60 * 1000;

      if (remindDelay > 5_000) {
        await this.meetupLifecycleQueue.add(
          JOB_NAMES.REMIND_MEETUP_SOON,
          { matchId, venueName: venue.name },
          { jobId: `remind-meetup-${matchId}`, delay: remindDelay, removeOnComplete: true },
        );
      }

      await this.meetupLifecycleQueue.add(
        JOB_NAMES.PROMPT_MEETUP_REVIEW,
        { matchId },
        { jobId: `review-prompt-${matchId}`, delay: reviewDelay, removeOnComplete: true },
      );
    }

    return {
      matchId,
      meetupStatus: nextStatus,
      bothConfirmed,
      venue: {
        id: venue.id,
        name: venue.name,
        address: venue.address,
        vibeCategory: venue.vibe_category,
      },
      scheduledTime: dto.scheduledTime,
      message: msg,
      legalWarning: YEMATA_CONSTANTS.LEGAL_WARNINGS.DONT_DRINK_AND_DRIVE,
    };
  }

  async assertRoomMembership(
    roomId: string,
    roomType: 'match' | 'table',
    userId: string,
  ): Promise<void> {
    if (roomType === 'match') {
      const res = await this.db.query<{ id: string }>(
        `SELECT id FROM matches WHERE id = $1 AND (user_a_id = $2 OR user_b_id = $2)`,
        [roomId, userId],
      );
      if (res.rows.length === 0) {
        throw new ForbiddenException({
          code: YEMATA_ERROR_CODES.CHAT_ROOM_FORBIDDEN,
          message: 'Bạn không có quyền truy cập phòng chat này.',
          detail: `User ${userId} is not a participant of match ${roomId}.`,
        });
      }

      const blocked = await this.db.query<{ blocked: boolean }>(
        `SELECT EXISTS (
           SELECT 1
           FROM matches m
           JOIN blocks b ON (
             (b.blocker_id = m.user_a_id AND b.blocked_id = m.user_b_id)
             OR (b.blocker_id = m.user_b_id AND b.blocked_id = m.user_a_id)
           )
           WHERE m.id = $1
         ) AS blocked`,
        [roomId],
      );
      if (blocked.rows[0]?.blocked) {
        throw new ForbiddenException({
          code: YEMATA_ERROR_CODES.CHAT_ROOM_FORBIDDEN,
          message: 'Hai bạn đã chặn nhau nên không thể nhắn tin.',
          detail: `Match ${roomId} is blocked for user ${userId}.`,
        });
      }
      return;
    }

    const res = await this.db.query<{ allowed: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM group_tables WHERE id = $1 AND host_id = $2
         UNION
         SELECT 1 FROM table_requests WHERE table_id = $1 AND applicant_id = $2 AND status = 'approved'
       ) AS allowed`,
      [roomId, userId],
    );
    if (!res.rows[0]?.allowed) {
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.CHAT_ROOM_FORBIDDEN,
        message: 'Chỉ chủ bàn và thành viên đã duyệt mới được vào Group Chat.',
        detail: `User ${userId} is not approved for group table ${roomId}.`,
      });
    }
  }

  async getMessages(roomId: string, roomType: 'match' | 'table', userId: string, limit = 50) {
    await this.assertRoomMembership(roomId, roomType, userId);

    const col = roomType === 'match' ? 'm.match_id' : 'm.table_id';
    const res = await this.db.query<{
      id: string;
      sender_id: string;
      sender_name: string;
      sender_avatar: string | null;
      msg_type: string;
      content: string;
      metadata: Record<string, unknown>;
      created_at: string;
    }>(
      `SELECT m.id, m.sender_id, u.display_name AS sender_name, u.avatar_url AS sender_avatar,
              m.msg_type, m.content, m.metadata, m.created_at::text
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       WHERE ${col} = $1
       ORDER BY m.created_at DESC
       LIMIT $2`,
      [roomId, Math.min(100, Math.max(1, limit))],
    );

    const messages = res.rows.reverse().map((row) => ({
      ...row,
      senderId: row.sender_id,
      senderName: row.sender_name,
      senderAvatar: row.sender_avatar,
      msgType: row.msg_type,
      createdAt: row.created_at,
    }));

    await this.upsertConversationRead(roomId, roomType, userId);

    return {
      roomId,
      roomType,
      quickReplies: YEMATA_CONSTANTS.QUICK_REPLIES,
      messages,
    };
  }

  async markConversationRead(roomId: string, roomType: 'match' | 'table', userId: string) {
    await this.assertRoomMembership(roomId, roomType, userId);
    const readAt = await this.upsertConversationRead(roomId, roomType, userId);
    return {
      roomId,
      roomType,
      lastReadAt: readAt,
    };
  }

  async getUnreadSummary(userId: string) {
    const res = await this.db.query<{
      room_type: 'match' | 'table';
      room_id: string;
      unread_count: string;
      last_message_at: string | null;
      last_message_preview: string | null;
    }>(
      `WITH user_rooms AS (
         SELECT 'match'::text AS room_type, id AS room_id
         FROM matches m
         WHERE (m.user_a_id = $1 OR m.user_b_id = $1)
           AND NOT EXISTS (
             SELECT 1 FROM blocks b
             WHERE (b.blocker_id = m.user_a_id AND b.blocked_id = m.user_b_id)
                OR (b.blocker_id = m.user_b_id AND b.blocked_id = m.user_a_id)
           )
         UNION ALL
         SELECT 'table'::text AS room_type, id AS room_id
         FROM group_tables
         WHERE host_id = $1
         UNION ALL
         SELECT 'table'::text AS room_type, table_id AS room_id
         FROM table_requests
         WHERE applicant_id = $1 AND status = 'approved'
       )
       SELECT
         ur.room_type,
         ur.room_id,
         (
           SELECT COUNT(*)::text
           FROM messages msg
           LEFT JOIN conversation_reads cr
             ON cr.room_type = ur.room_type AND cr.room_id = ur.room_id AND cr.user_id = $1
           WHERE ((ur.room_type = 'match' AND msg.match_id = ur.room_id)
               OR (ur.room_type = 'table' AND msg.table_id = ur.room_id))
             AND msg.sender_id <> $1
             AND msg.created_at > COALESCE(cr.last_read_at, '1970-01-01'::timestamptz)
         ) AS unread_count,
         lm.created_at::text AS last_message_at,
         lm.content AS last_message_preview
       FROM user_rooms ur
       LEFT JOIN LATERAL (
         SELECT content, created_at
         FROM messages msg
         WHERE (ur.room_type = 'match' AND msg.match_id = ur.room_id)
            OR (ur.room_type = 'table' AND msg.table_id = ur.room_id)
         ORDER BY msg.created_at DESC
         LIMIT 1
       ) lm ON TRUE
       ORDER BY lm.created_at DESC NULLS LAST`,
      [userId],
    );

    const rooms = res.rows.map((r) => ({
      roomId: r.room_id,
      roomType: r.room_type,
      unreadCount: Number(r.unread_count ?? 0),
      lastMessageAt: r.last_message_at,
      lastMessagePreview: r.last_message_preview,
    }));

    const totalUnread = rooms.reduce((sum, r) => sum + r.unreadCount, 0);
    return { totalUnread, rooms };
  }

  async listConversations(userId: string) {
    const res = await this.db.query<{
      room_type: 'match' | 'table';
      room_id: string;
      title: string;
      avatar_url: string | null;
      vibe_category: string | null;
      unread_count: string;
      last_message_at: string | null;
      last_message_preview: string | null;
      sort_at: string;
    }>(
      `WITH user_rooms AS (
         SELECT
           'match'::text AS room_type,
           m.id AS room_id,
           u.display_name AS title,
           u.avatar_url AS avatar_url,
           NULL::text AS vibe_category,
           m.created_at AS created_at
         FROM matches m
         JOIN users u ON u.id = CASE WHEN m.user_a_id = $1 THEN m.user_b_id ELSE m.user_a_id END
         WHERE (m.user_a_id = $1 OR m.user_b_id = $1)
           AND NOT EXISTS (
             SELECT 1 FROM blocks b
             WHERE (b.blocker_id = m.user_a_id AND b.blocked_id = m.user_b_id)
                OR (b.blocker_id = m.user_b_id AND b.blocked_id = m.user_a_id)
           )
         UNION ALL
         SELECT
           'table'::text AS room_type,
           gt.id AS room_id,
           gt.title AS title,
           NULL::text AS avatar_url,
           gt.vibe_category AS vibe_category,
           gt.created_at AS created_at
         FROM group_tables gt
         WHERE gt.host_id = $1
            OR EXISTS (
              SELECT 1 FROM table_requests tr
              WHERE tr.table_id = gt.id
                AND tr.applicant_id = $1
                AND tr.status = 'approved'
            )
       )
       SELECT
         ur.room_type,
         ur.room_id,
         ur.title,
         ur.avatar_url,
         ur.vibe_category,
         (
           SELECT COUNT(*)::text
           FROM messages msg
           LEFT JOIN conversation_reads cr
             ON cr.room_type = ur.room_type AND cr.room_id = ur.room_id AND cr.user_id = $1
           WHERE ((ur.room_type = 'match' AND msg.match_id = ur.room_id)
               OR (ur.room_type = 'table' AND msg.table_id = ur.room_id))
             AND msg.sender_id <> $1
             AND msg.created_at > COALESCE(cr.last_read_at, '1970-01-01'::timestamptz)
         ) AS unread_count,
         lm.created_at::text AS last_message_at,
         lm.content AS last_message_preview,
         COALESCE(lm.created_at, ur.created_at)::text AS sort_at
       FROM user_rooms ur
       LEFT JOIN LATERAL (
         SELECT content, created_at
         FROM messages msg
         WHERE (ur.room_type = 'match' AND msg.match_id = ur.room_id)
            OR (ur.room_type = 'table' AND msg.table_id = ur.room_id)
         ORDER BY msg.created_at DESC
         LIMIT 1
       ) lm ON TRUE
       ORDER BY COALESCE(lm.created_at, ur.created_at) DESC
       LIMIT 80`,
      [userId],
    );

    return {
      conversations: res.rows.map((row) => ({
        roomId: row.room_id,
        roomType: row.room_type,
        title: row.title,
        avatarUrl: row.avatar_url,
        vibeCategory: row.vibe_category,
        unreadCount: Number(row.unread_count ?? 0),
        lastMessageAt: row.last_message_at,
        lastMessagePreview: row.last_message_preview,
      })),
    };
  }

  private async upsertConversationRead(
    roomId: string,
    roomType: 'match' | 'table',
    userId: string,
  ): Promise<string> {
    const res = await this.db.query<{ last_read_at: string }>(
      `INSERT INTO conversation_reads (room_type, room_id, user_id, last_read_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (room_type, room_id, user_id)
       DO UPDATE SET last_read_at = NOW()
       RETURNING last_read_at::text`,
      [roomType, roomId, userId],
    );
    return res.rows[0]?.last_read_at ?? new Date().toISOString();
  }

  async sendMessage(roomId: string, userId: string, dto: SendMessageDto) {
    await this.assertRoomMembership(roomId, dto.roomType, userId);

    // FR-08 BR-08.1: images from strangers are blurred by default until recipient taps to reveal
    const metadata: Record<string, unknown> = { ...(dto.metadata ?? {}) };
    if (dto.msgType === 'image') {
      metadata.blurredByDefault = true;
    }

    return this.insertMessageInternal({
      roomId,
      roomType: dto.roomType,
      senderId: userId,
      msgType: dto.msgType,
      content: dto.content,
      metadata,
    });
  }

  /**
   * FR-08 BR-08.2: Campuchia Bill Split Calculator + Dynamic VietQR Card in Chat.
   */
  async createBillSplitCard(roomId: string, userId: string, dto: BillSplitDto) {
    await this.assertRoomMembership(roomId, dto.roomType, userId);

    const equalSplit = calculateEqualBillSplit({
      totalAmountVnd: dto.totalAmountVnd,
      participantCount: dto.participantCount,
      bankId: dto.bankId,
      accountNumber: dto.accountNumber,
      accountName: dto.accountName,
      description: dto.description,
    });

    const customBreakdown = dto.customSharesVnd?.map((share) => {
      const rounded = roundUpToNearestThousand(share.amountVnd);
      return {
        label: share.label,
        amountVnd: rounded,
        vietQrUrl: buildVietQrUrl({
          bankId: dto.bankId,
          accountNumber: dto.accountNumber,
          accountName: dto.accountName,
          amountVnd: rounded,
          description: dto.description,
        }),
      };
    });

    const metadata = {
      totalAmountVnd: dto.totalAmountVnd,
      participantCount: dto.participantCount,
      perPersonVnd: equalSplit.perPersonVnd,
      bankId: dto.bankId.toUpperCase(),
      accountNumber: dto.accountNumber,
      accountName: dto.accountName.toUpperCase(),
      description: dto.description,
      vietQrUrl: equalSplit.vietQrUrl,
      customShares: customBreakdown ?? null,
      disclaimer: 'Chuyển khoản trực tiếp qua VietQR — YÊMATA không giữ tiền hộ.',
    };

    const content = `💸 Chia bill Campuchia: Tổng ${dto.totalAmountVnd.toLocaleString('vi-VN')}đ / ${dto.participantCount} người = ${equalSplit.perPersonVnd.toLocaleString('vi-VN')}đ/người.`;

    const message = await this.insertMessageInternal({
      roomId,
      roomType: dto.roomType,
      senderId: userId,
      msgType: 'bill_split',
      content,
      metadata,
    });

    return {
      ...metadata,
      billSplit: metadata,
      message,
    };
  }

  private async insertMessageInternal(params: {
    roomId: string;
    roomType: 'match' | 'table';
    senderId: string;
    msgType: string;
    content: string;
    metadata: Record<string, unknown>;
  }) {
    const matchId = params.roomType === 'match' ? params.roomId : null;
    const tableId = params.roomType === 'table' ? params.roomId : null;

    const inserted = await this.db.query<{
      id: string;
      match_id: string | null;
      table_id: string | null;
      sender_id: string;
      msg_type: string;
      content: string;
      metadata: Record<string, unknown>;
      created_at: string;
    }>(
      `INSERT INTO messages (match_id, table_id, sender_id, msg_type, content, metadata)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)
       RETURNING id, match_id, table_id, sender_id, msg_type, content, metadata, created_at::text`,
      [matchId, tableId, params.senderId, params.msgType, params.content, JSON.stringify(params.metadata)],
    );

    const rawRow = inserted.rows[0];
    const row = {
      ...rawRow,
      matchId: rawRow.match_id,
      tableId: rawRow.table_id,
      senderId: rawRow.sender_id,
      msgType: rawRow.msg_type,
      createdAt: rawRow.created_at,
    };

    // Also notify room via NotificationService pub/sub for gateway broadcast
    await this.notificationService.emitToUser({
      eventCode: 'EVT_MATCH',
      userId: `room:${params.roomType}:${params.roomId}`,
      title: 'chat:message',
      body: row.content,
      data: { message: row, roomId: params.roomId, roomType: params.roomType },
    });

    return row;
  }
}

