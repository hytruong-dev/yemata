import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUE_NAMES } from '../../common/constants/queues';
import { GroupTableController } from './group-table.controller';
import { GroupTableProcessor } from './group-table.processor';
import { GroupTableService } from './group-table.service';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUE_NAMES.GROUP_TABLE })],
  controllers: [GroupTableController],
  providers: [GroupTableService, GroupTableProcessor],
  exports: [GroupTableService],
})
export class GroupTableModule {}

