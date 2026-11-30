import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { JOB_NAMES, QUEUE_NAMES } from '../../common/constants/queues';
import { DatabaseService } from '../../infrastructure/database/database.service';

interface PersistSwipePayload {
  swiperId: string;
  targetId: string;
  sessionId: string | null;
  action: 'pass' | 'like' | 'super_invite';
  inviteNote: string | null;
}

@Processor(QUEUE_NAMES.SWIPE_PERSIST)
export class SwipePersistProcessor extends WorkerHost {
  private readonly logger = new Logger(SwipePersistProcessor.name);

  constructor(private readonly db: DatabaseService) {
    super();
  }

  async process(job: Job<PersistSwipePayload>): Promise<void> {
    if (job.name !== JOB_NAMES.PERSIST_SWIPE) return;
    const { swiperId, targetId, sessionId, action, inviteNote } = job.data;

    try {
      await this.db.query(
        `INSERT INTO swipes (swiper_id, target_id, session_id, action, invite_note)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (swiper_id, target_id, session_id) DO NOTHING`,
        [swiperId, targetId, sessionId, action, inviteNote],
      );
    } catch (error) {
      this.logger.error(`Failed to persist swipe: ${(error as Error).message}`);
      throw error;
    }
  }
}

