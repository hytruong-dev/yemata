import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './common/config/env.validation';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { Adult18Guard } from './common/guards/adult-18.guard';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { HealthController } from './health.controller';
import { DatabaseModule } from './infrastructure/database/database.module';
import { NotificationModule } from './infrastructure/notification/notification.module';
import { RedisModule } from './infrastructure/redis/redis.module';
import { AuthModule } from './modules/auth/auth.module';
import { ChatModule } from './modules/chat/chat.module';
import { DiscoveryModule } from './modules/discovery/discovery.module';
import { FaceBiometricsModule } from './modules/face-biometrics/face-biometrics.module';
import { GroupTableModule } from './modules/group-table/group-table.module';
import { LiveSessionModule } from './modules/live-session/live-session.module';
import { MediaModule } from './modules/media/media.module';
import { ProfileModule } from './modules/profile/profile.module';
import { SafetyModule } from './modules/safety/safety.module';
import { SwipeModule } from './modules/swipe/swipe.module';
import { VenueModule } from './modules/venue/venue.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
      validate: validateEnv,
    }),
    JwtModule.register({ global: true }),
    // Unnamed default throttler sends standard Retry-After header (nestjs-production)
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.get<string>('REDIS_HOST') ?? 'localhost',
          port: config.get<number>('REDIS_PORT') ?? 6379,
          password: config.get<string>('REDIS_PASSWORD') || undefined,
        },
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: 200,
          removeOnFail: 100,
        },
      }),
    }),
    DatabaseModule,
    RedisModule,
    NotificationModule,
    AuthModule,
    MediaModule,
    FaceBiometricsModule,
    ProfileModule,
    LiveSessionModule,
    VenueModule,
    DiscoveryModule,
    SwipeModule,
    GroupTableModule,
    ChatModule,
    SafetyModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: Adult18Guard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
