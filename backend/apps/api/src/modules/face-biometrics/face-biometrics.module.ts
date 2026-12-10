import { Global, Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module';
import { FaceBiometricsService } from './face-biometrics.service';

@Global()
@Module({
  imports: [MediaModule],
  providers: [FaceBiometricsService],
  exports: [FaceBiometricsService],
})
export class FaceBiometricsModule {}

