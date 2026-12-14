import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { SmsOtpService } from './sms-otp.service';

@Module({
  controllers: [AuthController],
  providers: [AuthService, SmsOtpService],
  exports: [AuthService, SmsOtpService],
})
export class AuthModule {}

