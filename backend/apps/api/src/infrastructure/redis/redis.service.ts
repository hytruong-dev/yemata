import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import Redis from 'ioredis';

const RELEASE_LOCK_LUA = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  public readonly client: Redis;

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.get<string>('REDIS_HOST') ?? 'localhost';
    const port = Number(this.configService.get<string>('REDIS_PORT') ?? 6379);
    const password = this.configService.get<string>('REDIS_PASSWORD') || undefined;

    this.client = new Redis({
      host,
      port,
      password,
      maxRetriesPerRequest: 3,
      lazyConnect: false,
    });

    this.client.on('error', (err) => {
      this.logger.error(`Redis connection error: ${err.message}`);
    });
  }

  createDuplicateConnection(): Redis {
    return this.client.duplicate();
  }

  /**
   * Acquires an atomic Redis distributed lock (SET NX PX) for critical sections
   * such as Group Table last-seat approval (Sprint 2 requirement).
   */
  async acquireLock(lockKey: string, ttlMs = 5000): Promise<string | null> {
    const token = randomUUID();
    const res = await this.client.set(lockKey, token, 'PX', ttlMs, 'NX');
    return res === 'OK' ? token : null;
  }

  async releaseLock(lockKey: string, token: string): Promise<void> {
    await this.client.eval(RELEASE_LOCK_LUA, 1, lockKey, token);
  }

  async withLock<T>(
    lockKey: string,
    ttlMs: number,
    fn: () => Promise<T>,
  ): Promise<T | null> {
    const token = await this.acquireLock(lockKey, ttlMs);
    if (!token) {
      return null;
    }
    try {
      return await fn();
    } finally {
      await this.releaseLock(lockKey, token);
    }
  }

  async healthCheck(): Promise<boolean> {
    try {
      const pong = await this.client.ping();
      return pong === 'PONG';
    } catch {
      return false;
    }
  }

  async onModuleDestroy() {
    await this.client.quit();
  }
}

