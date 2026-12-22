import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  checkContentModeration,
  CreateGroupTableDto,
  CreateTableRequestDto,
  DecideTableRequestDto,
  YEMATA_CONSTANTS,
  YEMATA_ERROR_CODES,
} from '@yemata/shared';
import { Queue } from 'bullmq';
import { randomUUID } from 'crypto';
import { JOB_NAMES, QUEUE_NAMES } from '../../common/constants/queues';
import { REDIS_KEYS } from '../../common/constants/redis-keys';
import {
  formatPublicDistance,
  fuzzCoordinatesForSession,
} from '../../common/utils/geo-fuzzing.util';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { NotificationService } from '../../infrastructure/notification/notification.service';
import { RedisService } from '../../infrastructure/redis/redis.service';

@Injectable()
export class GroupTableService {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
    private readonly notificationService: NotificationService,
    @InjectQueue(QUEUE_NAMES.GROUP_TABLE)
    private readonly groupTableQueue: Queue,
  ) {}

  private remainingSlots(maxSlots: number, currentMembers: number, filledSlots: number) {
    return Math.max(0, maxSlots - currentMembers - filledSlots);
  }

  private occupiedCount(currentMembers: number, filledSlots: number) {
    return currentMembers + filledSlots;
  }

  private mapListRow(
    row: {
      id: string;
      host_id: string;
      host_name: string;
      host_avatar: string | null;
      host_trust_score: number;
      host_kyc: boolean;
      title: string;
      venue_name_custom: string;
      vibe_category: string;
      bill_policy: string;
      current_members: number;
      max_slots: number;
      filled_slots: number;
      estimated_bill_vnd: number | null;
      description: string | null;
      status: string;
      radar_lat: number;
      radar_lng: number;
      distance_meters: string;
      expires_at: string;
      created_at: string;
      meet_at: string | null;
      district_name: string | null;
      my_request_status: string | null;
    },
    userId: string,
  ) {
    const { distanceKm, distanceLabel } = formatPublicDistance(Number(row.distance_meters));
    const radarLat = Number(row.radar_lat);
    const radarLng = Number(row.radar_lng);
    const myRequestStatus =
      row.my_request_status === 'pending' ||
      row.my_request_status === 'approved' ||
      row.my_request_status === 'rejected'
        ? row.my_request_status
        : null;
    return {
      id: row.id,
      host: {
        id: row.host_id,
        displayName: row.host_name,
        avatarUrl: row.host_avatar,
        trustScore: row.host_trust_score,
        isKycVerified: row.host_kyc,
      },
      title: row.title,
      venueName: row.venue_name_custom,
      vibeCategory: row.vibe_category,
      billPolicy: row.bill_policy,
      currentMembers: row.current_members,
      maxSlots: row.max_slots,
      filledSlots: row.filled_slots,
      remainingSlots: this.remainingSlots(
        row.max_slots,
        row.current_members,
        row.filled_slots,
      ),
      estimatedBillVnd: row.estimated_bill_vnd,
      description: row.description,
      status: row.status,
      // Fuzzed coordinates only until approved (BR-05.1 & BR-06.2)
      lat: radarLat,
      lng: radarLng,
      radarLat,
      radarLng,
      distanceMeters: Math.round(distanceKm * 1000),
      distanceKm,
      distanceLabel,
      expiresAt: row.expires_at,
      createdAt: row.created_at,
      meetAt: row.meet_at,
      districtName: row.district_name,
      isHost: row.host_id === userId,
      myRequestStatus,
    };
  }

  async listNearbyTables(params: {
    lat: number;
    lng: number;
    radiusMeters?: number;
    vibeCategory?: string;
    userId: string;
  }) {
    const radius = Math.min(15_000, Math.max(1000, params.radiusMeters ?? 5000));
    const res = await this.db.query<{
      id: string;
      host_id: string;
      host_name: string;
      host_avatar: string | null;
      host_trust_score: number;
      host_kyc: boolean;
      title: string;
      venue_name_custom: string;
      vibe_category: string;
      bill_policy: string;
      current_members: number;
      max_slots: number;
      filled_slots: number;
      estimated_bill_vnd: number | null;
      description: string | null;
      status: string;
      radar_lat: number;
      radar_lng: number;
      distance_meters: string;
      expires_at: string;
      created_at: string;
      meet_at: string | null;
      district_name: string | null;
      my_request_status: string | null;
    }>(
      `SELECT
         gt.id, gt.host_id,
         u.display_name AS host_name,
         u.avatar_url AS host_avatar,
         u.trust_score AS host_trust_score,
         u.is_kyc_verified AS host_kyc,
         gt.title, gt.venue_name_custom, gt.vibe_category, gt.bill_policy,
         gt.current_members, gt.max_slots, gt.filled_slots, gt.estimated_bill_vnd,
         gt.description, gt.status,
         ST_Y(gt.fuzzed_location::geometry) AS radar_lat,
         ST_X(gt.fuzzed_location::geometry) AS radar_lng,
         ROUND(ST_Distance(
           gt.location,
           ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
         )::numeric, 0)::text AS distance_meters,
         gt.expires_at::text, gt.created_at::text,
         gt.meet_at::text, v.district AS district_name,
         tr.status AS my_request_status
       FROM group_tables gt
       JOIN users u ON u.id = gt.host_id
       LEFT JOIN venues v ON v.id = gt.venue_id
       LEFT JOIN table_requests tr
         ON tr.table_id = gt.id AND tr.applicant_id = $5
       WHERE gt.expires_at > NOW()
         AND u.account_status = 'active'
         AND ($3::text IS NULL OR gt.vibe_category = $3)
         AND (
           (
             gt.status = 'open'
             AND ST_DWithin(
               gt.location,
               ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
               $4
             )
           )
           OR gt.host_id = $5
           OR tr.id IS NOT NULL
         )
       ORDER BY
         CASE WHEN gt.host_id = $5 OR tr.id IS NOT NULL THEN 0 ELSE 1 END,
         ST_Distance(gt.location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) ASC
       LIMIT 30`,
      [params.lng, params.lat, params.vibeCategory ?? null, radius, params.userId],
    );

    return res.rows.map((row) => this.mapListRow(row, params.userId));
  }

  async getTableById(tableId: string, userId: string, coords?: { lat: number; lng: number }) {
    const res = await this.db.query<{
      id: string;
      host_id: string;
      host_name: string;
      host_avatar: string | null;
      host_trust_score: number;
      host_kyc: boolean;
      title: string;
      venue_name_custom: string;
      venue_address: string | null;
      table_number: string | null;
      vibe_category: string;
      bill_policy: string;
      current_members: number;
      max_slots: number;
      filled_slots: number;
      estimated_bill_vnd: number | null;
      description: string | null;
      status: string;
      radar_lat: number;
      radar_lng: number;
      distance_meters: string;
      expires_at: string;
      created_at: string;
      meet_at: string | null;
      district_name: string | null;
      my_request_status: string | null;
    }>(
      `SELECT
         gt.id, gt.host_id,
         u.display_name AS host_name,
         u.avatar_url AS host_avatar,
         u.trust_score AS host_trust_score,
         u.is_kyc_verified AS host_kyc,
         gt.title, gt.venue_name_custom, gt.venue_address, gt.table_number,
         gt.vibe_category, gt.bill_policy,
         gt.current_members, gt.max_slots, gt.filled_slots, gt.estimated_bill_vnd,
         gt.description, gt.status,
         ST_Y(gt.fuzzed_location::geometry) AS radar_lat,
         ST_X(gt.fuzzed_location::geometry) AS radar_lng,
         ROUND(ST_Distance(
           gt.location,
           ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography
         )::numeric, 0)::text AS distance_meters,
         gt.expires_at::text, gt.created_at::text,
         gt.meet_at::text, v.district AS district_name,
         tr.status AS my_request_status
       FROM group_tables gt
       JOIN users u ON u.id = gt.host_id
       LEFT JOIN venues v ON v.id = gt.venue_id
       LEFT JOIN table_requests tr
         ON tr.table_id = gt.id AND tr.applicant_id = $4
       WHERE gt.id = $1
         AND gt.expires_at > NOW()`,
      [
        tableId,
        coords?.lng ?? 106.7009,
        coords?.lat ?? 10.7769,
        userId,
      ],
    );

    const row = res.rows[0];
    if (!row) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.TABLE_NOT_FOUND,
        message: 'Không tìm thấy bàn ghép.',
        detail: `Group table ${tableId} does not exist or has expired.`,
      });
    }

    const mapped = this.mapListRow(row, userId);
    const membersRes = await this.db.query<{
      id: string;
      display_name: string;
      avatar_url: string | null;
      is_kyc_verified: boolean;
    }>(
      `SELECT u.id, u.display_name, u.avatar_url, u.is_kyc_verified, 0 AS sort_order
       FROM users u
       WHERE u.id = $2
       UNION ALL
       SELECT u.id, u.display_name, u.avatar_url, u.is_kyc_verified, 1 AS sort_order
       FROM table_requests tr
       JOIN users u ON u.id = tr.applicant_id
       WHERE tr.table_id = $1 AND tr.status = 'approved'
       ORDER BY sort_order, display_name`,
      [tableId, row.host_id],
    );

    const canSeeVenue =
      mapped.isHost || mapped.myRequestStatus === 'approved';

    return {
      ...mapped,
      members: membersRes.rows.map((member) => ({
        id: member.id,
        displayName: member.display_name,
        avatarUrl: member.avatar_url,
        isKycVerified: member.is_kyc_verified,
      })),
      venueAddress: canSeeVenue ? row.venue_address : null,
      tableNumber: canSeeVenue ? row.table_number : null,
    };
  }

  async createTable(
    hostId: string,
    subscriptionTier: string,
    dto: CreateGroupTableDto,
  ) {
    const titleMod = checkContentModeration(dto.title);
    if (!titleMod.safe) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.CONTENT_MODERATION_BLOCKED,
        message: titleMod.reason,
        detail: 'Field title failed content moderation check.',
      });
    }
    const descMod = checkContentModeration(dto.description ?? '');
    if (!descMod.safe) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.CONTENT_MODERATION_BLOCKED,
        message: descMod.reason,
        detail: 'Field description failed content moderation check.',
      });
    }

    // Free tier: max 1 open group table per day (Section 8.1)
    if (subscriptionTier !== 'plus') {
      const countRes = await this.db.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM group_tables
         WHERE host_id = $1 AND created_at > NOW() - INTERVAL '24 hours'`,
        [hostId],
      );
      if (Number(countRes.rows[0]?.cnt ?? 0) >= YEMATA_CONSTANTS.FREE_GROUP_TABLES_PER_DAY) {
        throw new HttpException(
          {
            code: YEMATA_ERROR_CODES.QUOTA_GROUP_TABLE_EXCEEDED,
            message: 'Tài khoản Free chỉ mở tối đa 1 bàn ghép mỗi ngày.',
            detail: `Free tier limit (${YEMATA_CONSTANTS.FREE_GROUP_TABLES_PER_DAY}/24h) reached.`,
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    const tableId = randomUUID();
    const fuzzed = fuzzCoordinatesForSession({ lat: dto.lat, lng: dto.lng }, tableId);
    const ttlMs = YEMATA_CONSTANTS.GROUP_TABLE_TTL_HOURS * 60 * 60 * 1000;
    const expiresAt = new Date(Date.now() + ttlMs);
    const meetAt = dto.meetAt ? new Date(dto.meetAt) : null;

    const inserted = await this.db.query<{
      id: string;
      title: string;
      venue_name_custom: string;
      status: string;
      max_slots: number;
      filled_slots: number;
      current_members: number;
      expires_at: string;
      meet_at: string | null;
    }>(
      `INSERT INTO group_tables (
        id, host_id, title, venue_id, venue_name_custom, venue_address, table_number,
        vibe_category, bill_policy, location, fuzzed_location,
        current_members, max_slots, filled_slots, estimated_bill_vnd, description,
        status, expires_at, meet_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9,
        ST_SetSRID(ST_MakePoint($10, $11), 4326)::geography,
        ST_SetSRID(ST_MakePoint($12, $13), 4326)::geography,
        $14, $15, 0, $16, $17, 'open', $18, $19
      )
      RETURNING id, title, venue_name_custom, status, max_slots, filled_slots,
                current_members, expires_at::text, meet_at::text`,
      [
        tableId,
        hostId,
        dto.title,
        dto.venueId ?? null,
        dto.venueNameCustom,
        dto.venueAddress ?? null,
        dto.tableNumber ?? null,
        dto.vibeCategory,
        dto.billPolicy,
        dto.lng,
        dto.lat,
        fuzzed.lng,
        fuzzed.lat,
        dto.currentMembers,
        dto.maxSlots,
        dto.estimatedBillVnd ?? null,
        dto.description ?? null,
        expiresAt.toISOString(),
        meetAt && !Number.isNaN(meetAt.getTime()) ? meetAt.toISOString() : null,
      ],
    );

    // Schedule auto-close after 4 hours (FR-06 BR-06.3)
    await this.groupTableQueue.add(
      JOB_NAMES.AUTO_CLOSE_TABLE,
      { tableId },
      {
        jobId: `auto-close-table-${tableId}`,
        delay: ttlMs,
        removeOnComplete: true,
      },
    );

    const row = inserted.rows[0];
    return {
      ...row,
      venueName: row.venue_name_custom,
      venueNameCustom: row.venue_name_custom,
      maxSlots: row.max_slots,
      filledSlots: row.filled_slots,
      currentMembers: row.current_members,
      remainingSlots: this.remainingSlots(
        row.max_slots,
        row.current_members,
        row.filled_slots,
      ),
      expiresAt: row.expires_at,
      meetAt: row.meet_at,
      lat: fuzzed.lat,
      lng: fuzzed.lng,
      radarLocation: fuzzed,
    };
  }

  async requestToJoin(tableId: string, applicantId: string, dto: CreateTableRequestDto) {
    const mod = checkContentModeration(dto.note ?? '');
    if (!mod.safe) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.CONTENT_MODERATION_BLOCKED,
        message: mod.reason,
        detail: 'Field note failed content moderation check.',
      });
    }

    const tableRes = await this.db.query<{
      id: string;
      host_id: string;
      venue_name_custom: string;
      status: string;
      expires_at: string;
      current_members: number;
      max_slots: number;
      filled_slots: number;
    }>(
      `SELECT id, host_id, venue_name_custom, status, expires_at::text,
              current_members, max_slots, filled_slots
       FROM group_tables WHERE id = $1`,
      [tableId],
    );
    const table = tableRes.rows[0];
    if (!table) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.TABLE_NOT_FOUND,
        message: 'Không tìm thấy bàn ghép.',
        detail: `Group table ${tableId} does not exist.`,
      });
    }
    if (table.host_id === applicantId) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.TABLE_HOST_SELF_JOIN,
        message: 'Bạn là chủ bàn này rồi.',
        detail: 'Host cannot submit a join request to their own table.',
      });
    }
    if (
      table.status !== 'open' ||
      new Date(table.expires_at) <= new Date() ||
      this.remainingSlots(table.max_slots, table.current_members, table.filled_slots) <= 0
    ) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.TABLE_CLOSED_OR_FULL,
        message: 'Bàn này đã đủ chỗ hoặc đã đóng.',
        detail: `Table ${tableId} status=${table.status}, expiresAt=${table.expires_at}.`,
      });
    }

    try {
      const inserted = await this.db.query<{
        id: string;
        table_id: string;
        status: string;
        created_at: string;
      }>(
        `INSERT INTO table_requests (table_id, applicant_id, note, status)
         VALUES ($1, $2, $3, 'pending')
         RETURNING id, table_id, status, created_at::text`,
        [tableId, applicantId, dto.note ?? null],
      );

      const applicantRow = await this.db.query<{ display_name: string }>(
        `SELECT display_name FROM users WHERE id = $1`,
        [applicantId],
      );

      await this.notificationService.emitToUser({
        eventCode: 'EVT_TABLE_REQ',
        userId: table.host_id,
        title: 'Có người xin nhập hội! 🪑',
        body: `🪑 ${applicantRow.rows[0]?.display_name ?? 'Một bạn nhậu'} vừa xin nhập hội vào bàn của bạn tại ${table.venue_name_custom}.`,
        data: { tableId, requestId: inserted.rows[0].id, applicantId },
      });

      const reqRow = inserted.rows[0];
      return {
        ...reqRow,
        tableId: reqRow.table_id,
        createdAt: reqRow.created_at,
      };
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new ConflictException({
          code: YEMATA_ERROR_CODES.TABLE_REQUEST_ALREADY_EXISTS,
          message: 'Bạn đã gửi yêu cầu xin ghép bàn này rồi.',
          detail: `Duplicate join request by user ${applicantId} for table ${tableId}.`,
        });
      }
      throw error;
    }
  }

  async listTableRequests(tableId: string, hostId: string) {
    const table = await this.db.query<{ host_id: string }>(
      `SELECT host_id FROM group_tables WHERE id = $1`,
      [tableId],
    );
    if (!table.rows[0]) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.TABLE_NOT_FOUND,
        message: 'Không tìm thấy bàn ghép.',
        detail: `Group table ${tableId} does not exist.`,
      });
    }
    if (table.rows[0].host_id !== hostId) {
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.TABLE_HOST_ONLY,
        message: 'Chỉ chủ bàn mới được xem danh sách yêu cầu.',
        detail: `User ${hostId} is not the host of table ${tableId}.`,
      });
    }

    const res = await this.db.query<{
      id: string;
      applicant_id: string;
      display_name: string;
      avatar_url: string | null;
      trust_score: number;
      is_kyc_verified: boolean;
      drinking_capacity: string;
      note: string | null;
      status: string;
      created_at: string;
    }>(
      `SELECT tr.id, tr.applicant_id, u.display_name, u.avatar_url,
              u.trust_score, u.is_kyc_verified, u.drinking_capacity,
              tr.note, tr.status, tr.created_at::text
       FROM table_requests tr
       JOIN users u ON u.id = tr.applicant_id
       WHERE tr.table_id = $1
       ORDER BY tr.created_at ASC`,
      [tableId],
    );
    return res.rows.map((row) => ({
      ...row,
      tableId,
      applicantId: row.applicant_id,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      trustScore: row.trust_score,
      isKycVerified: row.is_kyc_verified,
      drinkingCapacity: row.drinking_capacity,
      createdAt: row.created_at,
      requester: {
        id: row.applicant_id,
        displayName: row.display_name,
        avatarUrl: row.avatar_url,
        trustScore: row.trust_score,
        isKycVerified: row.is_kyc_verified,
      },
    }));
  }

  /**
   * Host approves/rejects a join request with ATOMIC concurrency safety:
   * - Redis Distributed Lock (SET NX PX) + PostgreSQL Transaction + SELECT FOR UPDATE
   * - Guarantees filled_slots NEVER exceeds max_slots under concurrent approvals!
   * - Auto-closes table when filled_slots == max_slots (BR-06.3)
   */
  async decideRequest(
    tableId: string,
    requestId: string,
    hostId: string,
    dto: DecideTableRequestDto,
  ) {
    const lockResult = await this.redis.withLock(
      REDIS_KEYS.groupTableLock(tableId),
      5000,
      async () => {
        return this.db.withTransaction(async (client) => {
          const tableRes = await client.query<{
            id: string;
            host_id: string;
            venue_name_custom: string;
            venue_address: string | null;
            table_number: string | null;
            max_slots: number;
            filled_slots: number;
            current_members: number;
            status: string;
          }>(
            `SELECT id, host_id, venue_name_custom, venue_address, table_number,
                    max_slots, filled_slots, current_members, status
             FROM group_tables
             WHERE id = $1
             FOR UPDATE`,
            [tableId],
          );

          const table = tableRes.rows[0];
          if (!table) {
            throw new NotFoundException({
              code: YEMATA_ERROR_CODES.TABLE_NOT_FOUND,
              message: 'Không tìm thấy bàn ghép.',
              detail: `Group table ${tableId} does not exist.`,
            });
          }
          if (table.host_id !== hostId) {
            throw new ForbiddenException({
              code: YEMATA_ERROR_CODES.TABLE_HOST_ONLY,
              message: 'Chỉ chủ bàn mới có quyền duyệt thành viên.',
              detail: `User ${hostId} is not the host of table ${tableId}.`,
            });
          }

          const reqRes = await client.query<{
            id: string;
            applicant_id: string;
            status: string;
          }>(
            `SELECT id, applicant_id, status FROM table_requests
             WHERE id = $1 AND table_id = $2
             FOR UPDATE`,
            [requestId, tableId],
          );
          const req = reqRes.rows[0];
          if (!req) {
            throw new NotFoundException({
              code: YEMATA_ERROR_CODES.TABLE_REQUEST_NOT_FOUND,
              message: 'Không tìm thấy yêu cầu xin ghép bàn.',
              detail: `Request ${requestId} not found for table ${tableId}.`,
            });
          }
          if (req.status !== 'pending') {
            throw new ConflictException({
              code: YEMATA_ERROR_CODES.TABLE_REQUEST_ALREADY_DECIDED,
              message: `Yêu cầu này đã được xử lý (${req.status}).`,
              detail: `Request ${requestId} already has status=${req.status}.`,
            });
          }

          if (dto.status === 'rejected') {
            await client.query(
              `UPDATE table_requests SET status = 'rejected' WHERE id = $1`,
              [requestId],
            );
            return {
              requestId,
              status: 'rejected' as const,
              applicantId: req.applicant_id,
              message: 'Bàn này đã đủ chỗ hoặc không phù hợp khung giờ',
              tableStatus: table.status,
              venueDetails: null,
            };
          }

          // Approving: verify slot availability inside lock + transaction
          if (
            table.status !== 'open' ||
            this.occupiedCount(table.current_members, table.filled_slots) >= table.max_slots
          ) {
            throw new ConflictException({
              code: YEMATA_ERROR_CODES.TABLE_CLOSED_OR_FULL,
              message: 'Bàn đã đủ chỗ, không thể duyệt thêm thành viên.',
              detail: `Table ${tableId} occupied=${this.occupiedCount(table.current_members, table.filled_slots)}/${table.max_slots}, status=${table.status}.`,
            });
          }

          const nextFilled = table.filled_slots + 1;
          const nextTableStatus =
            this.occupiedCount(table.current_members, nextFilled) >= table.max_slots
              ? 'closed'
              : 'open';

          await client.query(
            `UPDATE table_requests SET status = 'approved' WHERE id = $1`,
            [requestId],
          );
          await client.query(
            `UPDATE group_tables SET filled_slots = $2, status = $3 WHERE id = $1`,
            [tableId, nextFilled, nextTableStatus],
          );

          // Drop system message into Group Chat revealing venue address + table number (BR-06.2)
          await client.query(
            `INSERT INTO messages (table_id, sender_id, msg_type, content, metadata)
             VALUES ($1, $2, 'system', $3, $4::jsonb)`,
            [
              tableId,
              hostId,
              `🎉 Chào mừng thành viên mới nhập hội tại ${table.venue_name_custom}${table.table_number ? ` (Bàn ${table.table_number})` : ''}!`,
              JSON.stringify({
                applicantId: req.applicant_id,
                venueName: table.venue_name_custom,
                venueAddress: table.venue_address,
                tableNumber: table.table_number,
              }),
            ],
          );

          return {
            requestId,
            status: 'approved' as const,
            applicantId: req.applicant_id,
            message: 'Đã duyệt thành viên vào Group Chat của bàn!',
            tableStatus: nextTableStatus,
            filledSlots: nextFilled,
            maxSlots: table.max_slots,
            venueDetails: {
              venueName: table.venue_name_custom,
              venueAddress: table.venue_address,
              tableNumber: table.table_number,
            },
          };
        });
      },
    );

    if (!lockResult) {
      throw new ConflictException({
        code: YEMATA_ERROR_CODES.TABLE_LOCK_CONTENTION,
        message: 'Hệ thống đang xử lý duyệt ghế khác, vui lòng thử lại ngay.',
        detail: `Could not acquire Redis distributed lock for table ${tableId}.`,
      });
    }

    await this.notificationService.emitToUser({
      eventCode: 'EVT_TABLE_REQ',
      userId: lockResult.applicantId,
      title:
        lockResult.status === 'approved'
          ? '🎉 Bạn đã được duyệt vào bàn!'
          : 'Thông báo xin ghép bàn',
      body:
        lockResult.status === 'approved'
          ? `Chủ bàn đã duyệt bạn tại ${lockResult.venueDetails?.venueName}. Mở Group Chat để xem số bàn ngay!`
          : 'Bàn này đã đủ chỗ hoặc không phù hợp khung giờ.',
      data: { tableId, status: lockResult.status, venueDetails: lockResult.venueDetails },
    });

    return lockResult;
  }
}

