import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  calculateAge,
  checkContentModeration,
  CreateSwipeDto,
  ZOMATE_CONSTANTS,
  ZOMATE_ERROR_CODES,
} from '@zomate/shared';
import { Queue } from 'bullmq';
import { JOB_NAMES, QUEUE_NAMES } from '../../common/constants/queues';
import { REDIS_KEYS } from '../../common/constants/redis-keys';
import { formatPublicDistance } from '../../common/utils/geo-fuzzing.util';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { NotificationService } from '../../infrastructure/notification/notification.service';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { LiveSessionService } from '../live-session/live-session.service';
import { VenueRecommendation, VenueService } from '../venue/venue.service';

@Injectable()
export class SwipeService {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
    private readonly liveSessionService: LiveSessionService,
    private readonly venueService: VenueService,
    private readonly notificationService: NotificationService,
    @InjectQueue(QUEUE_NAMES.SWIPE_PERSIST)
    private readonly swipePersistQueue: Queue,
    @InjectQueue(QUEUE_NAMES.MEETUP_LIFECYCLE)
    private readonly meetupLifecycleQueue: Queue,
  ) {}

  /**
   * Hot Path (< 15ms target) for PASS / LIKE / SUPER_INVITE (FR-04 & FR-07):
   * - Enforces anti-bot hourly/daily swipe limits & super-invite quotas in Redis
   * - O(1) Redis Set check for mutual LIKE -> creates Match + queries Top 3 Midpoint Venues
   * - Enqueues BullMQ Cold Path job to persist swipe log into PostgreSQL asynchronously
   */
  async swipe(swiperId: string, subscriptionTier: string, dto: CreateSwipeDto) {
    if (swiperId === dto.targetId) {
      throw new BadRequestException({
        code: ZOMATE_ERROR_CODES.SWIPE_SELF_FORBIDDEN,
        message: 'Không thể tự quẹt chính mình.',
        detail: `swiperId and targetId are identical (${swiperId}).`,
      });
    }

    if (dto.action === 'super_invite' && dto.inviteNote) {
      const moderation = checkContentModeration(dto.inviteNote);
      if (!moderation.safe) {
        throw new BadRequestException({
          code: ZOMATE_ERROR_CODES.CONTENT_MODERATION_BLOCKED,
          message: moderation.reason,
          detail: 'Field inviteNote failed content moderation check.',
        });
      }
    }

    await this.enforceRateLimits(swiperId, subscriptionTier, dto.action);

    const mySession = await this.liveSessionService.getExactLocationInternal(swiperId);
    const sessionId = mySession?.sessionId ?? null;

    // Hot Path Redis state update
    const seenKey = REDIS_KEYS.userSwipedSet(swiperId);
    const pipeline = this.redis.client.pipeline();
    pipeline.sadd(seenKey, dto.targetId);
    pipeline.expire(seenKey, 86_400);

    if (dto.action === 'pass') {
      pipeline.set(
        REDIS_KEYS.userLastPass(swiperId),
        JSON.stringify({ targetId: dto.targetId, sessionId }),
        'EX',
        3600,
      );
    } else {
      const likedKey = REDIS_KEYS.userLikedSet(swiperId);
      pipeline.sadd(likedKey, dto.targetId);
      pipeline.expire(likedKey, 86_400);

      if (dto.action === 'super_invite') {
        const superKey = REDIS_KEYS.userSuperInvitesReceived(dto.targetId);
        pipeline.hset(superKey, swiperId, dto.inviteNote ?? 'Mời bạn 1 ly giao lưu nhé! 🍻');
        pipeline.expire(superKey, 86_400);
      }
    }
    await pipeline.exec();

    // Cold Path: persist swipe asynchronously via BullMQ
    await this.swipePersistQueue.add(
      JOB_NAMES.PERSIST_SWIPE,
      {
        swiperId,
        targetId: dto.targetId,
        sessionId,
        action: dto.action,
        inviteNote: dto.inviteNote ?? null,
      },
      { removeOnComplete: true, attempts: 3 },
    );

    // Notify target on Super Invite (EVT_SUPER_INVITE)
    if (dto.action === 'super_invite') {
      const swiperRow = await this.db.query<{ display_name: string }>(
        `SELECT display_name FROM users WHERE id = $1`,
        [swiperId],
      );
      const swiperName = swiperRow.rows[0]?.display_name ?? 'Một bạn nhậu';
      await this.notificationService.emitToUser({
        eventCode: 'EVT_SUPER_INVITE',
        userId: dto.targetId,
        title: 'Bạn nhận được lời Mời 1 Ly! 🥃',
        body: `🥃 ${swiperName} vừa mời bạn 1 ly kèm lời nhắn: '${dto.inviteNote ?? 'Giao lưu vài ly nhé!'}'`,
        data: { swiperId, inviteNote: dto.inviteNote ?? null },
      });
    }

    if (dto.action === 'pass') {
      return {
        action: dto.action,
        isMatch: false,
        matchId: null,
        midpointVenues: [] as VenueRecommendation[],
      };
    }

    // O(1) cross-match check in Redis Set (fallback check in DB swipes if Redis restarted)
    let isMutualLike =
      (await this.redis.client.sismember(REDIS_KEYS.userLikedSet(dto.targetId), swiperId)) === 1;

    if (!isMutualLike) {
      const dbCheck = await this.db.query<{ id: string }>(
        `SELECT id FROM swipes
         WHERE swiper_id = $1 AND target_id = $2
           AND action IN ('like', 'super_invite')
           AND created_at > NOW() - INTERVAL '24 hours'
         LIMIT 1`,
        [dto.targetId, swiperId],
      );
      isMutualLike = dbCheck.rows.length > 0;
    }

    if (!isMutualLike) {
      return {
        action: dto.action,
        isMatch: false,
        matchId: null,
        midpointVenues: [] as VenueRecommendation[],
      };
    }

    // MATCH CREATED!
    const match = await this.createMatchAndSuggestVenues(swiperId, dto.targetId);
    return {
      action: dto.action,
      isMatch: true,
      matchId: match.matchId,
      midpoint: match.midpoint,
      midpointVenues: match.midpointVenues,
    };
  }

  /**
   * Rewinds the most recent PASS swipe (FR-04 BR-04.3 — never applies to Matches).
   */
  async rewindLastPass(swiperId: string) {
    const raw = await this.redis.client.get(REDIS_KEYS.userLastPass(swiperId));
    if (!raw) {
      throw new NotFoundException({
        code: ZOMATE_ERROR_CODES.SWIPE_REWIND_EMPTY,
        message: 'Không có thẻ quẹt trái nào gần đây để hoàn tác.',
        detail: 'No recent PASS swipe cached in Redis for rewind.',
      });
    }

    const parsed = JSON.parse(raw) as { targetId: string; sessionId: string | null };

    await this.redis.client
      .pipeline()
      .del(REDIS_KEYS.userLastPass(swiperId))
      .srem(REDIS_KEYS.userSwipedSet(swiperId), parsed.targetId)
      .exec();

    await this.db.query(
      `DELETE FROM swipes
       WHERE id = (
         SELECT id FROM swipes
         WHERE swiper_id = $1 AND target_id = $2 AND action = 'pass'
         ORDER BY created_at DESC LIMIT 1
       )`,
      [swiperId, parsed.targetId],
    );

    const userRes = await this.db.query<{
      id: string;
      display_name: string;
      avatar_url: string | null;
      trust_score: number;
      is_kyc_verified: boolean;
    }>(
      `SELECT id, display_name, avatar_url, trust_score, is_kyc_verified
       FROM users WHERE id = $1`,
      [parsed.targetId],
    );

    return {
      rewound: true,
      target: userRes.rows[0]
        ? {
            userId: userRes.rows[0].id,
            displayName: userRes.rows[0].display_name,
            avatarUrl: userRes.rows[0].avatar_url,
            trustScore: userRes.rows[0].trust_score,
            isKycVerified: userRes.rows[0].is_kyc_verified,
          }
        : null,
    };
  }

  private async createMatchAndSuggestVenues(userAId: string, userBId: string) {
    // Prevent duplicate active matches within 24h
    const existing = await this.db.query<{ id: string }>(
      `SELECT id FROM matches
       WHERE created_at > NOW() - INTERVAL '24 hours'
         AND ((user_a_id = $1 AND user_b_id = $2) OR (user_a_id = $2 AND user_b_id = $1))
       LIMIT 1`,
      [userAId, userBId],
    );

    let matchId = existing.rows[0]?.id;
    if (!matchId) {
      const inserted = await this.db.query<{ id: string }>(
        `INSERT INTO matches (user_a_id, user_b_id, meetup_status)
         VALUES ($1, $2, 'proposed')
         RETURNING id`,
        [userAId, userBId],
      );
      matchId = inserted.rows[0].id;

      // Schedule 6h auto-expiry if neither user confirms a venue (State Machine img4.png)
      await this.meetupLifecycleQueue.add(
        JOB_NAMES.EXPIRE_UNCONFIRMED_MEETUP,
        { matchId },
        {
          jobId: `expire-match-${matchId}`,
          delay: ZOMATE_CONSTANTS.MEETUP_PROPOSAL_TTL_HOURS * 60 * 60 * 1000,
          removeOnComplete: true,
        },
      );
    }

    // Clear any pending super invite badge between these two
    await this.redis.client
      .pipeline()
      .hdel(REDIS_KEYS.userSuperInvitesReceived(userAId), userBId)
      .hdel(REDIS_KEYS.userSuperInvitesReceived(userBId), userAId)
      .exec();

    // Compute midpoint venues using internal exact locations (never leaked)
    const [locA, locB] = await Promise.all([
      this.liveSessionService.getExactLocationInternal(userAId),
      this.liveSessionService.getExactLocationInternal(userBId),
    ]);

    let midpointVenues: VenueRecommendation[] = [];
    let midpoint = null;

    if (locA && locB) {
      const res = await this.venueService.findMidpointVenues(
        locA.exact,
        locB.exact,
        locA.vibeCategory,
      );
      midpoint = res.midpoint;
      midpointVenues = res.venues;
    }

    // Fetch display names for EVT_MATCH push notification
    const namesRes = await this.db.query<{ id: string; display_name: string }>(
      `SELECT id, display_name FROM users WHERE id = ANY($1::uuid[])`,
      [[userAId, userBId]],
    );
    const nameMap = new Map(namesRes.rows.map((r) => [r.id, r.display_name]));

    await Promise.all([
      this.notificationService.emitToUser({
        eventCode: 'EVT_MATCH',
        userId: userAId,
        title: '🍻 Dôôô! Match thành công!',
        body: `🍻 Dôôô! Bạn và ${nameMap.get(userBId) ?? 'bạn nhậu'} đã cụng ly. Xem ngay 3 quán ở giữa hai bạn!`,
        data: { matchId, partnerId: userBId, midpointVenues },
      }),
      this.notificationService.emitToUser({
        eventCode: 'EVT_MATCH',
        userId: userBId,
        title: '🍻 Dôôô! Match thành công!',
        body: `🍻 Dôôô! Bạn và ${nameMap.get(userAId) ?? 'bạn nhậu'} đã cụng ly. Xem ngay 3 quán ở giữa hai bạn!`,
        data: { matchId, partnerId: userAId, midpointVenues },
      }),
    ]);

    return { matchId, midpoint, midpointVenues };
  }

  private async enforceRateLimits(
    userId: string,
    subscriptionTier: string,
    action: string,
  ) {
    const now = new Date();
    const hourBucket = now.toISOString().slice(0, 13);
    const dayBucket = now.toISOString().slice(0, 10);

    if (subscriptionTier !== 'plus') {
      const hourKey = REDIS_KEYS.swipeHourlyCount(userId, hourBucket);
      const hourCount = await this.redis.client.incr(hourKey);
      if (hourCount === 1) await this.redis.client.expire(hourKey, 3600);

      if (hourCount > ZOMATE_CONSTANTS.FREE_SWIPES_PER_HOUR) {
        throw new HttpException(
          {
            code: ZOMATE_ERROR_CODES.RATE_LIMIT_SWIPE_HOURLY,
            message: 'Bạn đã vượt quá giới hạn 50 lượt quẹt/giờ. Vui lòng nghỉ tay một chút nhé!',
            detail: `Hourly swipe limit (${ZOMATE_CONSTANTS.FREE_SWIPES_PER_HOUR}/h) reached.`,
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      const dayKey = REDIS_KEYS.swipeDailyCount(userId, dayBucket);
      const dayCount = await this.redis.client.incr(dayKey);
      if (dayCount === 1) await this.redis.client.expire(dayKey, 86_400);

      if (dayCount > ZOMATE_CONSTANTS.FREE_SWIPES_PER_DAY) {
        throw new HttpException(
          {
            code: ZOMATE_ERROR_CODES.RATE_LIMIT_SWIPE_DAILY,
            message:
              'Tài khoản Free giới hạn 30 lượt quẹt/ngày. Nâng cấp ZÔMATE Plus để quẹt không giới hạn!',
            detail: `Daily Free swipe limit (${ZOMATE_CONSTANTS.FREE_SWIPES_PER_DAY}/day) reached.`,
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    if (action === 'super_invite') {
      const isPlus = subscriptionTier === 'plus';
      const bucket = isPlus ? this.getIsoWeekBucket(now) : dayBucket;
      const limit = isPlus
        ? ZOMATE_CONSTANTS.PLUS_SUPER_INVITES_PER_WEEK
        : ZOMATE_CONSTANTS.FREE_SUPER_INVITES_PER_DAY;
      const ttl = isPlus ? 7 * 86_400 : 86_400;

      const superKey = REDIS_KEYS.superInviteQuota(userId, bucket);
      const count = await this.redis.client.incr(superKey);
      if (count === 1) await this.redis.client.expire(superKey, ttl);

      if (count > limit) {
        throw new HttpException(
          {
            code: ZOMATE_ERROR_CODES.QUOTA_SUPER_INVITE_EXCEEDED,
            message: isPlus
              ? 'Bạn đã dùng hết 5 lượt Mời 1 Ly trong tuần này.'
              : 'Tài khoản Free chỉ có 1 lượt Mời 1 Ly mỗi ngày.',
            detail: `Super invite quota (${limit}) exceeded for tier=${subscriptionTier}.`,
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }
  }

  /**
   * Lists incoming active Likes & Super Invites received by the caller in the last 24h (FR-03/04).
   * Strictly exposes only 200-400m fuzzed radar coordinates and rounded public distances.
   */
  async getIncomingInvites(userId: string) {
    const mySession = await this.liveSessionService.getExactLocationInternal(userId);
    const seenIds = await this.redis.client.smembers(REDIS_KEYS.userSwipedSet(userId));
    const excludedIds = Array.from(new Set([userId, ...seenIds]));

    const res = await this.db.query<{
      swipe_id: string;
      swiper_id: string;
      action: string;
      invite_note: string | null;
      created_at: string;
      display_name: string;
      birth_date: string;
      avatar_url: string | null;
      is_kyc_verified: boolean;
      trust_score: number;
      drinking_capacity: string;
      vibe_category: string | null;
      district_name: string | null;
      radar_lat: number | null;
      radar_lng: number | null;
      distance_meters: string | null;
    }>(
      `SELECT DISTINCT ON (s.swiper_id)
         s.id AS swipe_id,
         s.swiper_id,
         s.action,
         s.invite_note,
         s.created_at::text,
         u.display_name,
         u.birth_date::text,
         u.avatar_url,
         u.is_kyc_verified,
         u.trust_score,
         u.drinking_capacity,
         ls.vibe_category,
         ls.district_name,
         ST_Y(ls.fuzzed_location::geometry) AS radar_lat,
         ST_X(ls.fuzzed_location::geometry) AS radar_lng,
         CASE
           WHEN $3::double precision IS NOT NULL AND $4::double precision IS NOT NULL AND ls.exact_location IS NOT NULL
           THEN ROUND(ST_Distance(
             ls.exact_location,
             ST_SetSRID(ST_MakePoint($4, $3), 4326)::geography
           )::numeric, 0)::text
           ELSE NULL
         END AS distance_meters
       FROM swipes s
       JOIN users u ON u.id = s.swiper_id
       LEFT JOIN live_sessions ls ON ls.user_id = s.swiper_id AND ls.is_active = TRUE AND ls.expires_at > NOW()
       WHERE s.target_id = $1
         AND s.action IN ('like', 'super_invite')
         AND s.created_at > NOW() - INTERVAL '24 hours'
         AND u.account_status = 'active'
         AND s.swiper_id <> ALL($2::uuid[])
         AND NOT EXISTS (
           SELECT 1 FROM blocks b
           WHERE (b.blocker_id = $1 AND b.blocked_id = s.swiper_id)
              OR (b.blocker_id = s.swiper_id AND b.blocked_id = $1)
         )
         AND NOT EXISTS (
           SELECT 1 FROM matches m
           WHERE m.created_at > NOW() - INTERVAL '24 hours'
             AND ((m.user_a_id = $1 AND m.user_b_id = s.swiper_id)
               OR (m.user_a_id = s.swiper_id AND m.user_b_id = $1))
         )
       ORDER BY s.swiper_id, (s.action = 'super_invite') DESC, s.created_at DESC
       LIMIT 30`,
      [
        userId,
        excludedIds,
        mySession?.exact.lat ?? null,
        mySession?.exact.lng ?? null,
      ],
    );

    const invites = res.rows
      .map((row) => {
        const distInfo =
          row.distance_meters !== null
            ? formatPublicDistance(Number(row.distance_meters))
            : null;
        return {
          swipeId: row.swipe_id,
          userId: row.swiper_id,
          displayName: row.display_name,
          age: calculateAge(row.birth_date),
          avatarUrl: row.avatar_url,
          isKycVerified: row.is_kyc_verified,
          trustScore: row.trust_score,
          drinkingCapacity: row.drinking_capacity,
          action: row.action,
          inviteNote: row.invite_note,
          vibeCategory: row.vibe_category,
          districtName: row.district_name,
          radarLat: row.radar_lat !== null ? Number(row.radar_lat) : null,
          radarLng: row.radar_lng !== null ? Number(row.radar_lng) : null,
          distanceKm: distInfo?.distanceKm ?? null,
          distanceMeters: distInfo ? Math.round(distInfo.distanceKm * 1000) : null,
          distanceLabel: distInfo?.distanceLabel ?? null,
          createdAt: row.created_at,
        };
      })
      .sort((a, b) => {
        if ((a.action === 'super_invite') !== (b.action === 'super_invite')) {
          return a.action === 'super_invite' ? -1 : 1;
        }
        return b.createdAt.localeCompare(a.createdAt);
      });

    return {
      totalCount: invites.length,
      invites,
    };
  }

  private getIsoWeekBucket(date: Date): string {
    const startOfYear = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    const week = Math.ceil(((date.getTime() - startOfYear.getTime()) / 86_400_000 + 1) / 7);
    return `${date.getUTCFullYear()}-W${week}`;
  }
}

