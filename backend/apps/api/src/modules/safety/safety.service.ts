import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  buildRideHailingDeepLinks,
  CreateBlockDto,
  CreateReportDto,
  CreateReviewDto,
  CreateSafetyLinkDto,
  YEMATA_CONSTANTS,
  YEMATA_ERROR_CODES,
} from '@yemata/shared';
import { randomBytes } from 'crypto';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { TrustScoreService } from '../profile/trust-score.service';
import { VenueService } from '../venue/venue.service';

@Injectable()
export class SafetyService {
  constructor(
    private readonly db: DatabaseService,
    private readonly configService: ConfigService,
    private readonly trustScoreService: TrustScoreService,
    private readonly venueService: VenueService,
  ) {}

  /**
   * FR-09 BR-09.1: Share Trip link (12h TTL) for family/friends + optional Safety Check-in.
   */
  async createShareLink(userId: string, dto: CreateSafetyLinkDto) {
    if (!dto.matchId && !dto.tableId && !dto.venueName) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.SAFETY_SHARE_MISSING_TARGET,
        message: 'Cần cung cấp matchId, tableId hoặc tên quán.',
        detail: 'At least one of matchId, tableId, or venueName is required.',
      });
    }

    let venueName = dto.venueName ?? 'Quán nhậu chưa xác định';
    let venueAddress = dto.venueAddress ?? null;
    let scheduledTime: string | null = null;
    let venueDistrict: string | null = null;
    let vibeCategory: string | null = null;
    let companionSnapshot: Record<string, unknown> = {};

    if (dto.matchId) {
      const matchRes = await this.db.query<{
        id: string;
        user_a_id: string;
        user_b_id: string;
        scheduled_time: string | null;
        meetup_status: string;
        venue_name: string | null;
        venue_address: string | null;
        venue_district: string | null;
        venue_vibe: string | null;
        partner_id: string;
        partner_name: string;
        partner_avatar: string | null;
        partner_kyc: boolean;
        partner_trust: number;
      }>(
        `SELECT m.id, m.user_a_id, m.user_b_id, m.scheduled_time::text, m.meetup_status,
                v.name AS venue_name, v.address AS venue_address,
                v.district AS venue_district, v.vibe_category AS venue_vibe,
                u.id AS partner_id, u.display_name AS partner_name,
                u.avatar_url AS partner_avatar, u.is_kyc_verified AS partner_kyc,
                u.trust_score AS partner_trust
         FROM matches m
         JOIN users u ON u.id = CASE WHEN m.user_a_id = $2 THEN m.user_b_id ELSE m.user_a_id END
         LEFT JOIN venues v ON v.id = m.selected_venue_id
         WHERE m.id = $1 AND (m.user_a_id = $2 OR m.user_b_id = $2)`,
        [dto.matchId, userId],
      );
      const match = matchRes.rows[0];
      if (!match) {
        throw new ForbiddenException({
          code: YEMATA_ERROR_CODES.MATCH_FORBIDDEN,
          message: 'Bạn không thuộc kèo Match này.',
          detail: `Match ${dto.matchId} not found or user ${userId} is not a participant.`,
        });
      }

      venueName = match.venue_name ?? venueName;
      venueAddress = match.venue_address ?? venueAddress;
      scheduledTime = match.scheduled_time;
      venueDistrict = match.venue_district;
      vibeCategory = match.venue_vibe;
      companionSnapshot = {
        type: 'match',
        partnerName: match.partner_name,
        partnerAvatar: match.partner_avatar,
        partnerKycVerified: match.partner_kyc,
        partnerTrustScore: match.partner_trust,
        venueDistrict,
        vibeCategory,
      };

      if (dto.checkInNow && match.meetup_status === 'confirmed') {
        await this.db.query(
          `UPDATE matches SET meetup_status = 'checked_in', updated_at = NOW() WHERE id = $1`,
          [dto.matchId],
        );
      }
    } else if (dto.tableId) {
      const tableRes = await this.db.query<{
        title: string;
        venue_name_custom: string;
        venue_address: string | null;
        meet_at: string | null;
        vibe_category: string | null;
        venue_district: string | null;
        venue_vibe: string | null;
        host_name: string;
        host_avatar: string | null;
        allowed: boolean;
      }>(
        `SELECT gt.title, gt.venue_name_custom, gt.venue_address, gt.meet_at::text,
                gt.vibe_category, v.district AS venue_district,
                COALESCE(v.vibe_category, gt.vibe_category) AS venue_vibe,
                u.display_name AS host_name, u.avatar_url AS host_avatar,
                (
                  gt.host_id = $2 OR EXISTS (
                    SELECT 1 FROM table_requests tr
                    WHERE tr.table_id = gt.id AND tr.applicant_id = $2 AND tr.status = 'approved'
                  )
                ) AS allowed
         FROM group_tables gt
         JOIN users u ON u.id = gt.host_id
         LEFT JOIN venues v ON v.id = gt.venue_id
         WHERE gt.id = $1`,
        [dto.tableId, userId],
      );
      const table = tableRes.rows[0];
      if (!table) {
        throw new NotFoundException({
          code: YEMATA_ERROR_CODES.TABLE_NOT_FOUND,
          message: 'Không tìm thấy bàn ghép.',
          detail: `Group table ${dto.tableId} does not exist.`,
        });
      }
      if (!table.allowed) {
        throw new ForbiddenException({
          code: YEMATA_ERROR_CODES.CHAT_ROOM_FORBIDDEN,
          message: 'Chỉ chủ bàn và thành viên đã duyệt mới được chia sẻ cuộc hẹn.',
          detail: `User ${userId} is not approved for group table ${dto.tableId}.`,
        });
      }

      venueName = table.venue_name_custom;
      venueAddress = table.venue_address;
      scheduledTime = table.meet_at;
      venueDistrict = table.venue_district;
      vibeCategory = table.venue_vibe ?? table.vibe_category;
      companionSnapshot = {
        type: 'group_table',
        tableTitle: table.title,
        hostName: table.host_name,
        hostAvatar: table.host_avatar,
        venueDistrict,
        vibeCategory,
      };
    }

    const shareToken = randomBytes(24).toString('base64url');
    const expiresAt = new Date(
      Date.now() + YEMATA_CONSTANTS.SAFETY_LINK_TTL_HOURS * 60 * 60 * 1000,
    );

    const inserted = await this.db.query<{ id: string; share_token: string; expires_at: string }>(
      `INSERT INTO safety_checkins (
        user_id, match_id, table_id, share_token, venue_name, venue_address,
        scheduled_time, companion_snapshot, checked_in_at, expires_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz, $8::jsonb, $9::timestamptz, $10::timestamptz)
      RETURNING id, share_token, expires_at::text`,
      [
        userId,
        dto.matchId ?? null,
        dto.tableId ?? null,
        shareToken,
        venueName,
        venueAddress,
        scheduledTime,
        JSON.stringify(companionSnapshot),
        dto.checkInNow ? new Date().toISOString() : null,
        expiresAt.toISOString(),
      ],
    );

    const baseUrl = (
      this.configService.get<string>('APP_PUBLIC_URL') ?? 'http://localhost:3000'
    ).replace(/\/+$/, '');
    return {
      checkinId: inserted.rows[0].id,
      shareToken: inserted.rows[0].share_token,
      shareUrl: `${baseUrl}/s/${inserted.rows[0].share_token}`,
      expiresAt: inserted.rows[0].expires_at,
      rideHailingLinks: buildRideHailingDeepLinks(),
      legalWarning: YEMATA_CONSTANTS.LEGAL_WARNINGS.DONT_DRINK_AND_DRIVE,
    };
  }

  async getPublicShareLink(shareToken: string) {
    const res = await this.db.query<{
      venue_name: string;
      venue_address: string | null;
      scheduled_time: string | null;
      companion_snapshot: Record<string, unknown>;
      checked_in_at: string | null;
      expires_at: string;
      owner_name: string;
    }>(
      `SELECT sc.venue_name, sc.venue_address, sc.scheduled_time::text,
              sc.companion_snapshot, sc.checked_in_at::text, sc.expires_at::text,
              u.display_name AS owner_name
       FROM safety_checkins sc
       JOIN users u ON u.id = sc.user_id
       WHERE sc.share_token = $1 AND sc.expires_at > NOW()
       LIMIT 1`,
      [shareToken],
    );
    const row = res.rows[0];
    if (!row) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.SAFETY_SHARE_LINK_EXPIRED,
        message: 'Link chia sẻ an toàn không tồn tại hoặc đã hết hạn 12 giờ.',
        detail: `Share token ${shareToken} not found or expired.`,
      });
    }

    const snap = (row.companion_snapshot ?? {}) as Record<string, unknown>;
    const venueDistrict = typeof snap.venueDistrict === 'string' ? snap.venueDistrict : null;
    const vibeCategory = typeof snap.vibeCategory === 'string' ? snap.vibeCategory : null;
    const companionName =
      typeof snap.partnerName === 'string'
        ? snap.partnerName
        : typeof snap.hostName === 'string'
          ? snap.hostName
          : null;
    const companionAvatarUrl =
      typeof snap.partnerAvatar === 'string'
        ? snap.partnerAvatar
        : typeof snap.hostAvatar === 'string'
          ? snap.hostAvatar
          : null;
    const companionKycVerified = Boolean(snap.partnerKycVerified ?? false);
    const companionTrustScore =
      typeof snap.partnerTrustScore === 'number' ? snap.partnerTrustScore : null;
    const checkedIn = Boolean(row.checked_in_at);

    return {
      ownerName: row.owner_name,
      venueName: row.venue_name,
      venueAddress: row.venue_address,
      venueDistrict,
      vibeCategory,
      scheduledTime: row.scheduled_time,
      companion: row.companion_snapshot,
      companionName,
      companionAvatarUrl,
      companionKycVerified,
      companionTrustScore,
      checkedIn,
      checkedInAt: row.checked_in_at,
      checkInAt: row.checked_in_at,
      status: checkedIn ? 'checked_in' : 'active',
      expiresAt: row.expires_at,
      legalWarning: YEMATA_CONSTANTS.LEGAL_WARNINGS.DONT_DRINK_AND_DRIVE,
    };
  }

  /**
   * FR-09 BR-09.2 & BR-09.3: Double-Blind Anonymous Review & Trust Score recalculation.
   */
  async submitMatchReview(matchId: string, reviewerId: string, dto: CreateReviewDto) {
    const matchRes = await this.db.query<{
      id: string;
      user_a_id: string;
      user_b_id: string;
      selected_venue_id: string | null;
      meetup_status: string;
    }>(
      `SELECT id, user_a_id, user_b_id, selected_venue_id, meetup_status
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
    if (match.user_a_id !== reviewerId && match.user_b_id !== reviewerId) {
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.MATCH_FORBIDDEN,
        message: 'Bạn không thuộc kèo Match này.',
        detail: `User ${reviewerId} is not a participant of match ${matchId}.`,
      });
    }

    const revieweeId = match.user_a_id === reviewerId ? match.user_b_id : match.user_a_id;

    try {
      await this.db.query(
        `INSERT INTO reviews (match_id, reviewer_id, reviewee_id, did_meet, positive_badges, negative_flag)
         VALUES ($1, $2, $3, $4, $5::text[], $6)`,
        [
          matchId,
          reviewerId,
          revieweeId,
          dto.didMeet,
          dto.positiveBadges ?? [],
          dto.negativeFlag ?? null,
        ],
      );
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new ConflictException({
          code: YEMATA_ERROR_CODES.REVIEW_ALREADY_SUBMITTED,
          message: 'Bạn đã gửi đánh giá cho kèo nhậu này rồi.',
          detail: `Duplicate review by ${reviewerId} on match ${matchId}.`,
        });
      }
      throw error;
    }

    let trustUpdate = null;
    if (dto.didMeet && !dto.negativeFlag) {
      trustUpdate = await this.trustScoreService.applyDelta(
        revieweeId,
        YEMATA_CONSTANTS.GOOD_REVIEW_BONUS,
      );
      if (dto.positiveBadges.length > 0) {
        await this.trustScoreService.awardBadges(revieweeId, dto.positiveBadges);
      }
      await this.db.query(
        `UPDATE matches SET meetup_status = 'reviewed', updated_at = NOW() WHERE id = $1`,
        [matchId],
      );
    } else {
      trustUpdate = await this.trustScoreService.applyDelta(
        revieweeId,
        -YEMATA_CONSTANTS.NO_SHOW_PENALTY,
      );
      await this.db.query(
        `UPDATE matches SET meetup_status = 'penalized', updated_at = NOW() WHERE id = $1`,
        [matchId],
      );
    }

    // Severe flags also create an internal safety report for automatic ban evaluation
    let permanentlyBanned = false;
    if (
      dto.negativeFlag &&
      (YEMATA_CONSTANTS.SEVERE_REPORT_REASONS as readonly string[]).includes(dto.negativeFlag)
    ) {
      await this.db.query(
        `INSERT INTO reports (reporter_id, reported_user_id, match_id, venue_id, reason, details)
         VALUES ($1, $2, $3, $4, $5, 'Auto-generated from post-meetup anonymous review')`,
        [reviewerId, revieweeId, matchId, match.selected_venue_id, dto.negativeFlag],
      );
      permanentlyBanned = await this.trustScoreService.evaluateSevereReportsAndBan(revieweeId);
      if (dto.negativeFlag === 'booking_bar_scam' && match.selected_venue_id) {
        await this.evaluateVenueBlacklist(match.selected_venue_id);
      }
    }

    return {
      reviewed: true,
      matchId,
      trustUpdate,
      permanentlyBanned,
      message: 'Cảm ơn bạn đã đóng góp đánh giá văn minh cho cộng đồng YÊMATA!',
    };
  }

  async createBlock(blockerId: string, dto: CreateBlockDto) {
    if (blockerId === dto.blockedUserId) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.BLOCK_SELF_FORBIDDEN,
        message: 'Không thể tự chặn chính mình.',
        detail: `blockerId and blockedUserId are identical (${blockerId}).`,
      });
    }

    const userRes = await this.db.query<{ id: string }>(
      `SELECT id FROM users WHERE id = $1`,
      [dto.blockedUserId],
    );
    if (!userRes.rows[0]) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.PROFILE_NOT_FOUND,
        message: 'Không tìm thấy người dùng cần chặn.',
        detail: `User ${dto.blockedUserId} does not exist.`,
      });
    }

    await this.db.query(
      `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [blockerId, dto.blockedUserId],
    );

    return {
      blocked: true,
      blockedUserId: dto.blockedUserId,
      message: 'Đã chặn người này. Hai bạn sẽ không thể nhắn tin cho nhau.',
    };
  }

  async listBlocks(blockerId: string) {
    const res = await this.db.query<{
      blocked_user_id: string;
      display_name: string;
      avatar_url: string | null;
    }>(
      `SELECT b.blocked_id AS blocked_user_id, u.display_name, u.avatar_url
       FROM blocks b
       INNER JOIN users u ON u.id = b.blocked_id
       WHERE b.blocker_id = $1
       ORDER BY b.created_at DESC`,
      [blockerId],
    );

    return res.rows.map((row) => ({
      blockedUserId: row.blocked_user_id,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
    }));
  }

  async unblockUser(blockerId: string, blockedUserId: string) {
    const deleted = await this.db.query<{ blocked_id: string }>(
      `DELETE FROM blocks
       WHERE blocker_id = $1 AND blocked_id = $2
       RETURNING blocked_id`,
      [blockerId, blockedUserId],
    );

    if (!deleted.rows[0]) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.PROFILE_NOT_FOUND,
        message: 'Không tìm thấy người đã chặn.',
        detail: `Block ${blockerId} -> ${blockedUserId} does not exist.`,
      });
    }

    return {
      unblocked: true,
      blockedUserId,
      message: 'Đã bỏ chặn người này.',
    };
  }

  /**
   * Emergency Report + Instant Block/Unmatch (FR-09 BR-09.1 & Risk Matrix #1).
   */
  async createReport(reporterId: string, dto: CreateReportDto) {
    if (reporterId === dto.reportedUserId) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.REPORT_SELF_FORBIDDEN,
        message: 'Không thể tự báo cáo chính mình.',
        detail: `reporterId and reportedUserId are identical (${reporterId}).`,
      });
    }

    await this.db.query(
      `INSERT INTO reports (reporter_id, reported_user_id, match_id, venue_id, reason, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        reporterId,
        dto.reportedUserId,
        dto.matchId ?? null,
        dto.venueId ?? null,
        dto.reason,
        dto.details ?? null,
      ],
    );

    if (dto.blockUser) {
      await this.db.query(
        `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [reporterId, dto.reportedUserId],
      );
    }

    if (dto.matchId) {
      await this.db.query(
        `UPDATE matches SET meetup_status = 'cancelled', updated_at = NOW()
         WHERE id = $1 AND (user_a_id = $2 OR user_b_id = $2)`,
        [dto.matchId, reporterId],
      );
    }

    if (dto.reason === 'no_show') {
      await this.trustScoreService.applyDelta(
        dto.reportedUserId,
        -YEMATA_CONSTANTS.NO_SHOW_PENALTY,
      );
    }

    // Risk-based Face KYC re-verification trigger on severe/suspicious reports (Uber/Grab pattern)
    if ((YEMATA_CONSTANTS.SEVERE_REPORT_REASONS as readonly string[]).includes(dto.reason)) {
      await this.db.query(
        `UPDATE users
         SET kyc_reverify_required = TRUE,
             kyc_reverify_reason = 'reported_suspicious',
             updated_at = NOW()
         WHERE id = $1 AND is_kyc_verified = TRUE`,
        [dto.reportedUserId],
      );
    }

    const permanentlyBanned = await this.trustScoreService.evaluateSevereReportsAndBan(
      dto.reportedUserId,
    );

    let venueBlacklisted = false;
    if (dto.reason === 'booking_bar_scam' && dto.venueId) {
      venueBlacklisted = await this.evaluateVenueBlacklist(dto.venueId);
    }

    return {
      reported: true,
      blocked: dto.blockUser,
      permanentlyBanned,
      venueBlacklisted,
      message:
        'Báo cáo của bạn đã được ghi nhận và bảo vệ an toàn ngay lập tức. Cảm ơn bạn đã giúp cộng đồng YÊMATA văn minh hơn!',
    };
  }

  private async evaluateVenueBlacklist(venueId: string): Promise<boolean> {
    const res = await this.db.query<{ cnt: string }>(
      `SELECT COUNT(DISTINCT reporter_id)::text AS cnt
       FROM reports
       WHERE venue_id = $1 AND reason = 'booking_bar_scam'`,
      [venueId],
    );
    if (Number(res.rows[0]?.cnt ?? 0) >= YEMATA_CONSTANTS.SEVERE_REPORT_BAN_COUNT) {
      await this.venueService.blacklistVenue(venueId);
      return true;
    }
    return false;
  }
}

