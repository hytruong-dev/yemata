import { Injectable, Logger } from '@nestjs/common';
import { PositiveBadge, ZOMATE_CONSTANTS } from '@zomate/shared';
import { REDIS_KEYS } from '../../common/constants/redis-keys';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { RedisService } from '../../infrastructure/redis/redis.service';

@Injectable()
export class TrustScoreService {
  private readonly logger = new Logger(TrustScoreService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
  ) {}

  async applyDelta(userId: string, delta: number): Promise<{
    trustScore: number;
    accountStatus: string;
  }> {
    const res = await this.db.query<{ trust_score: number; account_status: string }>(
      `SELECT trust_score, account_status FROM users WHERE id = $1`,
      [userId],
    );
    const current = res.rows[0];
    if (!current) {
      return { trustScore: 0, accountStatus: 'banned' };
    }

    const nextScore = Math.max(
      ZOMATE_CONSTANTS.MIN_TRUST_SCORE,
      Math.min(ZOMATE_CONSTANTS.MAX_TRUST_SCORE, current.trust_score + delta),
    );

    let nextStatus = current.account_status;
    let shadowbanUntil: string | null = null;

    if (
      current.account_status !== 'banned' &&
      nextScore < ZOMATE_CONSTANTS.SHADOWBAN_THRESHOLD
    ) {
      nextStatus = 'shadowbanned';
      shadowbanUntil = new Date(
        Date.now() + ZOMATE_CONSTANTS.SHADOWBAN_DAYS * 24 * 60 * 60 * 1000,
      ).toISOString();
    }

    await this.db.query(
      `UPDATE users
       SET trust_score = $2,
           account_status = $3,
           shadowbanned_until = COALESCE($4::timestamptz, shadowbanned_until),
           updated_at = NOW()
       WHERE id = $1`,
      [userId, nextScore, nextStatus, shadowbanUntil],
    );

    if (nextStatus !== 'active') {
      await this.redis.client.zrem(REDIS_KEYS.LIVE_SESSIONS_GEO, userId);
    }

    return { trustScore: nextScore, accountStatus: nextStatus };
  }

  async awardBadges(userId: string, badges: PositiveBadge[]): Promise<void> {
    if (!badges.length) return;
    const res = await this.db.query<{ earned_badges: Record<string, number> | null }>(
      `SELECT earned_badges FROM users WHERE id = $1`,
      [userId],
    );
    const current = res.rows[0]?.earned_badges ?? {};
    for (const badge of badges) {
      current[badge] = (current[badge] ?? 0) + 1;
    }
    await this.db.query(
      `UPDATE users SET earned_badges = $2::jsonb, updated_at = NOW() WHERE id = $1`,
      [userId, JSON.stringify(current)],
    );
  }

  /**
   * FR-09 BR-09.3: >= 2 independent reports for booking_bar_scam / harassment / forced_drinking
   * permanently bans the user and removes them from live discovery immediately.
   */
  async evaluateSevereReportsAndBan(userId: string): Promise<boolean> {
    const res = await this.db.query<{ distinct_reporters: string }>(
      `SELECT COUNT(DISTINCT reporter_id)::text AS distinct_reporters
       FROM reports
       WHERE reported_user_id = $1
         AND reason = ANY($2::text[])`,
      [userId, [...ZOMATE_CONSTANTS.SEVERE_REPORT_REASONS]],
    );

    const count = Number(res.rows[0]?.distinct_reporters ?? 0);
    if (count >= ZOMATE_CONSTANTS.SEVERE_REPORT_BAN_COUNT) {
      await this.db.query(
        `UPDATE users SET account_status = 'banned', trust_score = 0, updated_at = NOW() WHERE id = $1`,
        [userId],
      );
      await this.db.query(`UPDATE live_sessions SET is_active = FALSE WHERE user_id = $1`, [
        userId,
      ]);
      await this.redis.client
        .pipeline()
        .zrem(REDIS_KEYS.LIVE_SESSIONS_GEO, userId)
        .del(REDIS_KEYS.liveSessionMeta(userId))
        .set(REDIS_KEYS.bannedUserFlag(userId), '1', 'EX', 86_400)
        .exec();
      this.logger.warn(`User ${userId} permanently banned after ${count} independent severe reports.`);
      return true;
    }
    return false;
  }
}

