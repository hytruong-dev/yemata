import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUE_NAMES } from '../../common/constants/queues';
import { LiveSessionController } from './live-session.controller';
import { LiveSessionProcessor } from './live-session.processor';
import { LiveSessionService } from './live-session.service';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUE_NAMES.LIVE_SESSION })],
  controllers: [LiveSessionController],
  providers: [LiveSessionService, LiveSessionProcessor],
  exports: [LiveSessionService],
})
export class LiveSessionModule {}

