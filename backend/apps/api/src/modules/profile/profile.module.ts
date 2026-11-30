import { Module } from '@nestjs/common';
import { ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';
import { TrustScoreService } from './trust-score.service';

@Module({
  controllers: [ProfileController],
  providers: [ProfileService, TrustScoreService],
  exports: [ProfileService, TrustScoreService],
})
export class ProfileModule {}

