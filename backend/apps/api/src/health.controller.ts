import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { ZOMATE_CONSTANTS } from '@zomate/shared';
import { Public } from './common/decorators/public.decorator';
import { DatabaseService } from './infrastructure/database/database.service';
import { RedisService } from './infrastructure/redis/redis.service';

@ApiTags('Health & Readiness')
@SkipThrottle()
@Controller()
export class HealthController {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
  ) {}

  @Public()
  @Get('health')
  @ApiOperation({ summary: 'Liveness probe (nestjs-production: không chạm DB)' })
  liveness() {
    return {
      status: 'ok',
      service: 'zomate-api',
      adapter: 'fastify',
      timestamp: new Date().toISOString(),
    };
  }

  @Public()
  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe — kiểm tra PostgreSQL PostGIS & Redis' })
  async readiness() {
    const [postgresOk, redisOk] = await Promise.all([
      this.db.healthCheck(),
      this.redis.healthCheck(),
    ]);

    const payload = {
      status: postgresOk && redisOk ? 'ready' : 'degraded',
      service: 'zomate-api',
      adapter: 'fastify',
      dependencies: {
        postgresPostgis: postgresOk ? 'up' : 'down',
        redis: redisOk ? 'up' : 'down',
      },
      legalWarnings: ZOMATE_CONSTANTS.LEGAL_WARNINGS,
      timestamp: new Date().toISOString(),
    };

    if (!postgresOk || !redisOk) {
      throw new ServiceUnavailableException(payload);
    }

    return payload;
  }
}
