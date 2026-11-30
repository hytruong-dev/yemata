import { Injectable, Logger } from '@nestjs/common';
import { NotificationEventCode } from '@zomate/shared';
import { REDIS_KEYS } from '../../common/constants/redis-keys';
import { RedisService } from '../redis/redis.service';

export interface NotificationPayload {
  eventCode: NotificationEventCode;
  userId: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  createdAt: string;
}

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(private readonly redisService: RedisService) {}

  async emitToUser(params: {
    eventCode: NotificationEventCode;
    userId: string;
    title: string;
    body: string;
    data?: Record<string, unknown>;
  }): Promise<void> {
    const payload: NotificationPayload = {
      ...params,
      createdAt: new Date().toISOString(),
    };

    try {
      await this.redisService.client.publish(
        REDIS_KEYS.REALTIME_EVENTS_CHANNEL,
        JSON.stringify(payload),
      );
    } catch (error) {
      this.logger.warn(
        `Failed to publish notification ${params.eventCode} for user ${params.userId}: ${(error as Error).message}`,
      );
    }
  }
}

