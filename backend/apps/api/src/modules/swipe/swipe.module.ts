import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUE_NAMES } from '../../common/constants/queues';
import { LiveSessionModule } from '../live-session/live-session.module';
import { VenueModule } from '../venue/venue.module';
import { SwipeController } from './swipe.controller';
import { SwipePersistProcessor } from './swipe.processor';
import { SwipeService } from './swipe.service';

@Module({
  imports: [
    BullModule.registerQueue(
      { name: QUEUE_NAMES.SWIPE_PERSIST },
      { name: QUEUE_NAMES.MEETUP_LIFECYCLE },
    ),
    LiveSessionModule,
    VenueModule,
  ],
  controllers: [SwipeController],
  providers: [SwipeService, SwipePersistProcessor],
  exports: [SwipeService],
})
export class SwipeModule {}

