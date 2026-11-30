import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { JOB_NAMES, QUEUE_NAMES } from '../../common/constants/queues';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { NotificationService } from '../../infrastructure/notification/notification.service';

@Processor(QUEUE_NAMES.MEETUP_LIFECYCLE)
export class MeetupLifecycleProcessor extends WorkerHost {
  private readonly logger = new Logger(MeetupLifecycleProcessor.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly notificationService: NotificationService,
  ) {
    super();
  }

  async process(job: Job<{ matchId: string; venueName?: string }>): Promise<void> {
    const { matchId, venueName } = job.data;

    switch (job.name) {
      case JOB_NAMES.EXPIRE_UNCONFIRMED_MEETUP: {
        const res = await this.db.query(
          `UPDATE matches SET meetup_status = 'expired', updated_at = NOW()
           WHERE id = $1 AND meetup_status = 'proposed'
           RETURNING id`,
          [matchId],
        );
        if (res.rows.length > 0) {
          this.logger.log(`Auto-expired unconfirmed match ${matchId} after 6h.`);
        }
        break;
      }

      case JOB_NAMES.REMIND_MEETUP_SOON: {
        const res = await this.db.query<{ user_a_id: string; user_b_id: string }>(
          `SELECT user_a_id, user_b_id FROM matches
           WHERE id = $1 AND meetup_status = 'confirmed'`,
          [matchId],
        );
        const match = res.rows[0];
        if (!match) return;

        const body = `⏰ Còn 30 phút nữa tới giờ hẹn tại ${venueName ?? 'quán đã chốt'}. Đừng quên đặt xe an toàn nhé!`;
        await Promise.all([
          this.notificationService.emitToUser({
            eventCode: 'EVT_MEETUP_REMIND',
            userId: match.user_a_id,
            title: 'Sắp tới giờ hẹn rồi! 🍻',
            body,
            data: { matchId },
          }),
          this.notificationService.emitToUser({
            eventCode: 'EVT_MEETUP_REMIND',
            userId: match.user_b_id,
            title: 'Sắp tới giờ hẹn rồi! 🍻',
            body,
            data: { matchId },
          }),
        ]);
        break;
      }

      case JOB_NAMES.PROMPT_MEETUP_REVIEW: {
        const res = await this.db.query<{ user_a_id: string; user_b_id: string }>(
          `SELECT user_a_id, user_b_id FROM matches
           WHERE id = $1 AND meetup_status IN ('confirmed', 'checked_in', 'completed')`,
          [matchId],
        );
        const match = res.rows[0];
        if (!match) return;

        const body = '🏅 Cuộc nhậu tối qua thế nào? Tặng huy hiệu văn minh cho bạn nhậu nhé!';
        await Promise.all([
          this.notificationService.emitToUser({
            eventCode: 'EVT_REVIEW_PROMPT',
            userId: match.user_a_id,
            title: 'Đánh giá bạn nhậu văn minh 🏅',
            body,
            data: { matchId },
          }),
          this.notificationService.emitToUser({
            eventCode: 'EVT_REVIEW_PROMPT',
            userId: match.user_b_id,
            title: 'Đánh giá bạn nhậu văn minh 🏅',
            body,
            data: { matchId },
          }),
        ]);
        break;
      }
    }
  }
}

