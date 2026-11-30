import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { JOB_NAMES, QUEUE_NAMES } from '../../common/constants/queues';
import { REDIS_KEYS } from '../../common/constants/redis-keys';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { NotificationService } from '../../infrastructure/notification/notification.service';
import { RedisService } from '../../infrastructure/redis/redis.service';

@Processor(QUEUE_NAMES.LIVE_SESSION)
export class LiveSessionProcessor extends WorkerHost {
  private readonly logger = new Logger(LiveSessionProcessor.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
    private readonly notificationService: NotificationService,
  ) {
    super();
  }

  async process(job: Job<{ sessionId: string; userId?: string }>): Promise<void> {
    const { sessionId, userId } = job.data;

    switch (job.name) {
      case JOB_NAMES.REMIND_LIVE_SESSION_EXPIRY: {
        if (!userId) return;
        const active = await this.db.query<{ id: string }>(
          `SELECT id FROM live_sessions
           WHERE id = $1
             AND is_active = TRUE
             AND expires_at > NOW()
             AND expires_at <= NOW() + INTERVAL '35 minutes'`,
          [sessionId],
        );
        if (active.rows.length > 0) {
          await this.notificationService.emitToUser({
            eventCode: 'EVT_LENDEN_EXP',
            userId,
            title: 'Đèn của bạn sắp tắt!',
            body: '🏮 Đèn của bạn sắp tắt sau 30 phút nữa. Bấm để gia hạn thêm 2 tiếng!',
            data: { sessionId },
          });
        }
        break;
      }

      case JOB_NAMES.EXPIRE_LIVE_SESSION: {
        const res = await this.db.query<{ user_id: string }>(
          `UPDATE live_sessions SET is_active = FALSE
           WHERE id = $1 AND is_active = TRUE AND expires_at <= NOW()
           RETURNING user_id`,
          [sessionId],
        );
        const targetUserId = res.rows[0]?.user_id ?? userId;
        if (targetUserId && res.rows.length > 0) {
          await this.redis.client
            .pipeline()
            .zrem(REDIS_KEYS.LIVE_SESSIONS_GEO, targetUserId)
            .del(REDIS_KEYS.liveSessionMeta(targetUserId))
            .exec();
          this.logger.log(`Auto-expired live session ${sessionId} for user ${targetUserId}`);
        }
        break;
      }

      case JOB_NAMES.PURGE_SESSION_GPS: {
        await this.db.query(
          `UPDATE live_sessions
           SET exact_location = NULL, gps_purged_at = NOW()
           WHERE id = $1 AND exact_location IS NOT NULL`,
          [sessionId],
        );
        this.logger.log(`Purged exact GPS location for expired session ${sessionId} (NFR 5.2).`);
        break;
      }
    }
  }
}

