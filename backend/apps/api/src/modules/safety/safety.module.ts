import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUE_NAMES } from '../../common/constants/queues';
import { ProfileModule } from '../profile/profile.module';
import { VenueModule } from '../venue/venue.module';
import { MeetupLifecycleProcessor } from './meetup-lifecycle.processor';
import { SafetyController } from './safety.controller';
import { SafetyService } from './safety.service';

@Module({
  imports: [
    BullModule.registerQueue({ name: QUEUE_NAMES.MEETUP_LIFECYCLE }),
    ProfileModule,
    VenueModule,
  ],
  controllers: [SafetyController],
  providers: [SafetyService, MeetupLifecycleProcessor],
  exports: [SafetyService],
})
export class SafetyModule {}

