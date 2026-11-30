import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { JOB_NAMES, QUEUE_NAMES } from '../../common/constants/queues';
import { DatabaseService } from '../../infrastructure/database/database.service';

@Processor(QUEUE_NAMES.GROUP_TABLE)
export class GroupTableProcessor extends WorkerHost {
  private readonly logger = new Logger(GroupTableProcessor.name);

  constructor(private readonly db: DatabaseService) {
    super();
  }

  async process(job: Job<{ tableId: string }>): Promise<void> {
    if (job.name !== JOB_NAMES.AUTO_CLOSE_TABLE) return;
    const { tableId } = job.data;

    const res = await this.db.query(
      `UPDATE group_tables SET status = 'closed'
       WHERE id = $1 AND status = 'open' AND expires_at <= NOW()
       RETURNING id`,
      [tableId],
    );
    if (res.rows.length > 0) {
      this.logger.log(`Auto-closed expired group table ${tableId} (4h TTL).`);
    }
  }
}

