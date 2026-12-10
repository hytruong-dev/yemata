import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  checkContentModeration,
  UpsertLiveSessionDto,
  YEMATA_CONSTANTS,
  YEMATA_ERROR_CODES,
} from '@yemata/shared';
import { Queue } from 'bullmq';
import { randomUUID } from 'crypto';
import { JOB_NAMES, QUEUE_NAMES } from '../../common/constants/queues';
import { REDIS_KEYS } from '../../common/constants/redis-keys';
import {
  Coordinates,
  fuzzCoordinatesForSession,
} from '../../common/utils/geo-fuzzing.util';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { RedisService } from '../../infrastructure/redis/redis.service';
import {
  FaceBiometricsService,
  FaceMatchResult,
} from '../face-biometrics/face-biometrics.service';

@Injectable()
export class LiveSessionService {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
    private readonly faceBiometrics: FaceBiometricsService,
    @InjectQueue(QUEUE_NAMES.LIVE_SESSION)
    private readonly liveSessionQueue: Queue,
  ) {}

  /**
   * Turns ON or updates the caller's "Lên Đèn" live session (FR-03):
   * - Filters statusQuote against phones/URLs/banned words
   * - Computes deterministic 200-400m fuzzed_location
   * - Computes TTL = min(now + 6h, next 03:00 AM UTC+7)
   * - Writes Hot Path to Redis GEO + Hash
   * - Schedules BullMQ delayed jobs: 30m pre-expiry reminder, 6h auto-expiry, +24h GPS purge
   */
  async upsertLiveSession(
    userId: string,
    subscriptionTier: string,
    dto: UpsertLiveSessionDto,
  ) {
    const moderation = checkContentModeration(dto.statusQuote ?? '');
    if (!moderation.safe) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.CONTENT_MODERATION_BLOCKED,
        message: moderation.reason,
        detail: 'Field statusQuote failed content moderation check.',
      });
    }

    const maxRadius =
      subscriptionTier === 'plus'
        ? YEMATA_CONSTANTS.PLUS_MAX_RADIUS_METERS
        : YEMATA_CONSTANTS.FREE_MAX_RADIUS_METERS;
    const clampedRadius = Math.min(dto.searchRadiusMeters, maxRadius);

    const sessionId = randomUUID();
    const exact: Coordinates = { lat: dto.lat, lng: dto.lng };
    const fuzzed = fuzzCoordinatesForSession(exact, sessionId);
    const expiresAt = this.computeSessionExpiry(new Date());
    const ttlMs = Math.max(60_000, expiresAt.getTime() - Date.now());
    const ttlSeconds = Math.ceil(ttlMs / 1000);

    let tonightFaceMatch: FaceMatchResult | null = null;
    if (dto.tonightSelfieUrl) {
      tonightFaceMatch = await this.faceBiometrics.verifyAgainstEnrollment({
        userId,
        selfieUrl: dto.tonightSelfieUrl,
        purpose: 'tonight_checkin',
        enrollIfMissing: false,
        throwOnMismatch: true,
      });
      if (tonightFaceMatch.status === 'not_enrolled') {
        throw new ForbiddenException({
          code: YEMATA_ERROR_CODES.KYC_FACE_NOT_ENROLLED,
          message:
            'Bạn cần hoàn tất quét khuôn mặt KYC 1 lần trước khi chụp check-in tối nay.',
          detail: 'User has no enrolled face biometric template.',
        });
      }
    }

    // Deactivate any previous active session for this user
    await this.db.query(
      `UPDATE live_sessions SET is_active = FALSE WHERE user_id = $1 AND is_active = TRUE`,
      [userId],
    );

    const tonightVerifiedAt = dto.tonightSelfieUrl ? new Date().toISOString() : null;

    const inserted = await this.db.query<{
      id: string;
      time_slot: string;
      vibe_category: string;
      bill_policy: string;
      status_quote: string | null;
      district_name: string | null;
      search_radius_meters: number;
      tonight_verified_at: string | null;
      expires_at: string;
      created_at: string;
    }>(
      `INSERT INTO live_sessions (
        id, user_id, time_slot, vibe_category, bill_policy, status_quote,
        exact_location, fuzzed_location, district_name, search_radius_meters,
        tonight_verified_at, tonight_selfie_url,
        is_active, expires_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        ST_SetSRID(ST_MakePoint($7, $8), 4326)::geography,
        ST_SetSRID(ST_MakePoint($9, $10), 4326)::geography,
        $11, $12, $13::timestamptz, $14, TRUE, $15
      )
      RETURNING id, time_slot, vibe_category, bill_policy, status_quote,
                district_name, search_radius_meters, tonight_verified_at::text,
                expires_at::text, created_at::text`,
      [
        sessionId,
        userId,
        dto.timeSlot,
        dto.vibeCategory,
        dto.billPolicy,
        dto.statusQuote || null,
        exact.lng,
        exact.lat,
        fuzzed.lng,
        fuzzed.lat,
        dto.districtName ?? null,
        clampedRadius,
        tonightVerifiedAt,
        dto.tonightSelfieUrl ?? null,
        expiresAt.toISOString(),
      ],
    );

    // Hot Path: write to Redis GEO + metadata hash
    await this.redis.client
      .pipeline()
      .geoadd(REDIS_KEYS.LIVE_SESSIONS_GEO, exact.lng, exact.lat, userId)
      .hset(REDIS_KEYS.liveSessionMeta(userId), {
        sessionId,
        timeSlot: dto.timeSlot,
        vibeCategory: dto.vibeCategory,
        billPolicy: dto.billPolicy,
        statusQuote: dto.statusQuote ?? '',
        fuzzedLat: String(fuzzed.lat),
        fuzzedLng: String(fuzzed.lng),
        exactLat: String(exact.lat),
        exactLng: String(exact.lng),
        districtName: dto.districtName ?? '',
        searchRadiusMeters: String(clampedRadius),
        tonightVerifiedAt: tonightVerifiedAt ?? '',
        expiresAt: expiresAt.toISOString(),
      })
      .expire(REDIS_KEYS.liveSessionMeta(userId), ttlSeconds)
      .exec();

    await this.scheduleSessionLifecycleJobs(sessionId, userId, ttlMs);

    const row = inserted.rows[0];
    const isVerifiedTonight = Boolean(row.tonight_verified_at);
    return {
      sessionId: row.id,
      isActive: true,
      timeSlot: row.time_slot,
      vibeCategory: row.vibe_category,
      billPolicy: row.bill_policy,
      statusQuote: row.status_quote,
      districtName: row.district_name,
      searchRadiusMeters: row.search_radius_meters,
      radarLocation: fuzzed,
      isVerifiedTonight,
      tonightVerifiedAt: row.tonight_verified_at,
      liveBadgeLabel: isVerifiedTonight ? YEMATA_CONSTANTS.TONIGHT_LIVE_BADGE_LABEL : null,
      ...(tonightFaceMatch ? { faceMatch: tonightFaceMatch } : {}),
      expiresAt: row.expires_at,
      createdAt: row.created_at,
    };
  }

  /**
   * Extends active "Lên Đèn" session by +2 hours (FR-03 BR-03.2).
   */
  async extendLiveSession(userId: string) {
    const res = await this.db.query<{ id: string; expires_at: string }>(
      `SELECT id, expires_at::text FROM live_sessions
       WHERE user_id = $1 AND is_active = TRUE AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 1`,
      [userId],
    );
    const current = res.rows[0];
    if (!current) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.LIVE_SESSION_NOT_ACTIVE,
        message: 'Bạn hiện không có phiên Lên Đèn nào đang bật.',
        detail: `No active non-expired live_session found for user ${userId}.`,
      });
    }

    const newExpiresAt = new Date(
      new Date(current.expires_at).getTime() +
        YEMATA_CONSTANTS.LIVE_SESSION_EXTEND_HOURS * 60 * 60 * 1000,
    );
    const ttlMs = Math.max(60_000, newExpiresAt.getTime() - Date.now());
    const ttlSeconds = Math.ceil(ttlMs / 1000);

    await this.db.query(`UPDATE live_sessions SET expires_at = $2 WHERE id = $1`, [
      current.id,
      newExpiresAt.toISOString(),
    ]);

    await this.redis.client
      .pipeline()
      .hset(REDIS_KEYS.liveSessionMeta(userId), 'expiresAt', newExpiresAt.toISOString())
      .expire(REDIS_KEYS.liveSessionMeta(userId), ttlSeconds)
      .exec();

    await this.scheduleSessionLifecycleJobs(current.id, userId, ttlMs);

    return {
      sessionId: current.id,
      extendedByHours: YEMATA_CONSTANTS.LIVE_SESSION_EXTEND_HOURS,
      expiresAt: newExpiresAt.toISOString(),
    };
  }

  /**
   * Manually turns OFF "Lên Đèn" (FR-03 Edge Case: existing Matches stay intact).
   */
  async deactivateLiveSession(userId: string) {
    const updated = await this.db.query<{ id: string }>(
      `UPDATE live_sessions SET is_active = FALSE
       WHERE user_id = $1 AND is_active = TRUE
       RETURNING id`,
      [userId],
    );

    await this.redis.client
      .pipeline()
      .zrem(REDIS_KEYS.LIVE_SESSIONS_GEO, userId)
      .del(REDIS_KEYS.liveSessionMeta(userId))
      .exec();

    // Schedule GPS purge 24h after manual deactivation as well (NFR 5.2)
    for (const row of updated.rows) {
      await this.liveSessionQueue.add(
        JOB_NAMES.PURGE_SESSION_GPS,
        { sessionId: row.id },
        {
          jobId: `purge-gps-${row.id}`,
          delay: YEMATA_CONSTANTS.LIVE_SESSION_GPS_PURGE_HOURS * 60 * 60 * 1000,
          removeOnComplete: true,
        },
      );
    }

    return {
      isActive: false,
      message: 'Đã tắt đèn. Các kèo Match trước đó vẫn được giữ nguyên trong khung Chat.',
    };
  }

  async getActiveSession(userId: string) {
    const res = await this.db.query<{
      id: string;
      time_slot: string;
      vibe_category: string;
      bill_policy: string;
      status_quote: string | null;
      district_name: string | null;
      search_radius_meters: number;
      fuzzed_lat: number;
      fuzzed_lng: number;
      tonight_verified_at: string | null;
      expires_at: string;
      created_at: string;
    }>(
      `SELECT id, time_slot, vibe_category, bill_policy, status_quote, district_name,
              search_radius_meters,
              ST_Y(fuzzed_location::geometry) AS fuzzed_lat,
              ST_X(fuzzed_location::geometry) AS fuzzed_lng,
              tonight_verified_at::text,
              expires_at::text, created_at::text
       FROM live_sessions
       WHERE user_id = $1 AND is_active = TRUE AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 1`,
      [userId],
    );

    const row = res.rows[0];
    if (!row) {
      return { isActive: false, session: null };
    }

    const isVerifiedTonight = Boolean(row.tonight_verified_at);
    return {
      isActive: true,
      session: {
        sessionId: row.id,
        timeSlot: row.time_slot,
        vibeCategory: row.vibe_category,
        billPolicy: row.bill_policy,
        statusQuote: row.status_quote,
        districtName: row.district_name,
        searchRadiusMeters: row.search_radius_meters,
        radarLocation: { lat: Number(row.fuzzed_lat), lng: Number(row.fuzzed_lng) },
        isVerifiedTonight,
        tonightVerifiedAt: row.tonight_verified_at,
        liveBadgeLabel: isVerifiedTonight ? YEMATA_CONSTANTS.TONIGHT_LIVE_BADGE_LABEL : null,
        expiresAt: row.expires_at,
        createdAt: row.created_at,
      },
    };
  }

  /**
   * Internal server-only helper for Discovery & Midpoint calculations.
   * NEVER expose the returned exact coordinates directly to any other user's HTTP response!
   */
  async getExactLocationInternal(userId: string): Promise<{
    sessionId: string;
    exact: Coordinates;
    fuzzed: Coordinates;
    vibeCategory: string;
    timeSlot: string;
  } | null> {
    const meta = await this.redis.client.hgetall(REDIS_KEYS.liveSessionMeta(userId));
    if (meta?.sessionId && meta.exactLat && meta.exactLng) {
      const exact = { lat: Number(meta.exactLat), lng: Number(meta.exactLng) };
      const fuzzed =
        meta.fuzzedLat && meta.fuzzedLng
          ? { lat: Number(meta.fuzzedLat), lng: Number(meta.fuzzedLng) }
          : fuzzCoordinatesForSession(exact, meta.sessionId);
      return {
        sessionId: meta.sessionId,
        exact,
        fuzzed,
        vibeCategory: meta.vibeCategory,
        timeSlot: meta.timeSlot,
      };
    }

    const res = await this.db.query<{
      id: string;
      vibe_category: string;
      time_slot: string;
      exact_lat: number | null;
      exact_lng: number | null;
      fuzzed_lat: number | null;
      fuzzed_lng: number | null;
    }>(
      `SELECT id, vibe_category, time_slot,
              ST_Y(exact_location::geometry) AS exact_lat,
              ST_X(exact_location::geometry) AS exact_lng,
              ST_Y(fuzzed_location::geometry) AS fuzzed_lat,
              ST_X(fuzzed_location::geometry) AS fuzzed_lng
       FROM live_sessions
       WHERE user_id = $1 AND is_active = TRUE AND expires_at > NOW() AND exact_location IS NOT NULL
       ORDER BY created_at DESC LIMIT 1`,
      [userId],
    );
    const row = res.rows[0];
    if (!row || row.exact_lat === null || row.exact_lng === null) {
      return null;
    }

    const exact = { lat: Number(row.exact_lat), lng: Number(row.exact_lng) };
    const fuzzed =
      row.fuzzed_lat !== null && row.fuzzed_lng !== null
        ? { lat: Number(row.fuzzed_lat), lng: Number(row.fuzzed_lng) }
        : fuzzCoordinatesForSession(exact, row.id);

    return {
      sessionId: row.id,
      exact,
      fuzzed,
      vibeCategory: row.vibe_category,
      timeSlot: row.time_slot,
    };
  }

  /**
   * FR-03 BR-03.2: Default TTL is 6 hours OR 03:00 AM Vietnam time (UTC+7), whichever comes first.
   */
  computeSessionExpiry(now: Date): Date {
    const sixHoursLater = new Date(
      now.getTime() + YEMATA_CONSTANTS.LIVE_SESSION_TTL_HOURS * 60 * 60 * 1000,
    );

    // Vietnam timezone is fixed UTC+7 (no DST)
    const vnOffsetMs = 7 * 60 * 60 * 1000;
    const vnNow = new Date(now.getTime() + vnOffsetMs);
    const vnCutoff = new Date(vnNow);

    if (vnNow.getUTCHours() >= YEMATA_CONSTANTS.LIVE_SESSION_CUTOFF_HOUR_LOCAL) {
      // Cutoff is 03:00 AM tomorrow (Vietnam time)
      vnCutoff.setUTCDate(vnCutoff.getUTCDate() + 1);
    }
    vnCutoff.setUTCHours(YEMATA_CONSTANTS.LIVE_SESSION_CUTOFF_HOUR_LOCAL, 0, 0, 0);
    const cutoffUtc = new Date(vnCutoff.getTime() - vnOffsetMs);

    return sixHoursLater.getTime() <= cutoffUtc.getTime() ? sixHoursLater : cutoffUtc;
  }

  private async scheduleSessionLifecycleJobs(
    sessionId: string,
    userId: string,
    ttlMs: number,
  ) {
    const reminderOffsetMs =
      YEMATA_CONSTANTS.LIVE_SESSION_EXPIRY_REMINDER_MINUTES * 60 * 1000;
    const reminderDelayMs = ttlMs - reminderOffsetMs;

    const remindJobId = `remind-exp-${sessionId}`;
    const expireJobId = `expire-live-${sessionId}`;
    const purgeJobId = `purge-gps-${sessionId}`;

    // Remove previous delayed jobs for this session (e.g. when extending +2h) before scheduling new ones
    await Promise.allSettled([
      this.liveSessionQueue.remove(remindJobId),
      this.liveSessionQueue.remove(expireJobId),
      this.liveSessionQueue.remove(purgeJobId),
    ]);

    if (reminderDelayMs > 5_000) {
      await this.liveSessionQueue.add(
        JOB_NAMES.REMIND_LIVE_SESSION_EXPIRY,
        { sessionId, userId },
        {
          jobId: remindJobId,
          delay: reminderDelayMs,
          removeOnComplete: true,
        },
      );
    }

    await this.liveSessionQueue.add(
      JOB_NAMES.EXPIRE_LIVE_SESSION,
      { sessionId, userId },
      {
        jobId: expireJobId,
        delay: ttlMs,
        removeOnComplete: true,
      },
    );

    await this.liveSessionQueue.add(
      JOB_NAMES.PURGE_SESSION_GPS,
      { sessionId },
      {
        jobId: purgeJobId,
        delay: ttlMs + YEMATA_CONSTANTS.LIVE_SESSION_GPS_PURGE_HOURS * 60 * 60 * 1000,
        removeOnComplete: true,
      },
    );
  }
}

