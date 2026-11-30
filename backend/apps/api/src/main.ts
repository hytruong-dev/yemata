import 'reflect-metadata';
import fastifyCookie from '@fastify/cookie';
import fastifyCors from '@fastify/cors';
import fastifyHelmet from '@fastify/helmet';
import { ConsoleLogger, INestApplicationContext, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { createAdapter } from '@socket.io/redis-adapter';
import { ServerOptions } from 'socket.io';
import { AppModule } from './app.module';
import { RedisService } from './infrastructure/redis/redis.service';

class RedisIoAdapter extends IoAdapter {
  private adapterConstructor?: ReturnType<typeof createAdapter>;

  constructor(
    app: INestApplicationContext,
    private readonly redisService: RedisService,
  ) {
    super(app);
  }

  connectToRedis(): void {
    const pubClient = this.redisService.createDuplicateConnection();
    const subClient = this.redisService.createDuplicateConnection();
    this.adapterConstructor = createAdapter(pubClient, subClient);
  }

  override createIOServer(port: number, options?: ServerOptions) {
    const server = super.createIOServer(port, options);
    if (this.adapterConstructor) {
      server.adapter(this.adapterConstructor);
    }
    return server;
  }
}

async function bootstrap() {
  const logger = new Logger('ZoMateBootstrap');
  const isProd = process.env.NODE_ENV === 'production';

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      logger: !isProd,
      trustProxy: true,
    }),
    {
      forceCloseConnections: true,
      logger: new ConsoleLogger({
        json: isProd,
        logLevels: isProd
          ? ['log', 'warn', 'error', 'fatal']
          : ['log', 'warn', 'error', 'fatal', 'debug'],
      }),
    },
  );

  const configService = app.get(ConfigService);
  const port = configService.get<number>('PORT') ?? 4000;
  const corsOrigin = configService.get<string>('CORS_ORIGIN') ?? 'http://localhost:3000';

  // Security headers, HttpOnly JWT Cookies, strict CORS origins
  await app.register(fastifyHelmet, {
    contentSecurityPolicy: false,
  });
  await app.register(fastifyCookie);
  await app.register(fastifyCors, {
    origin: corsOrigin.split(',').map((o) => o.trim()),
    credentials: true,
  });

  // Global /api prefix (PRD Section 7.4) with root liveness/readiness probes (nestjs-production)
  app.setGlobalPrefix('api', {
    exclude: ['health', 'ready'],
  });

  // Socket.io + Redis Pub/Sub Adapter for horizontal scaling (PRD Section 7.1)
  const redisService = app.get(RedisService);
  const redisIoAdapter = new RedisIoAdapter(app, redisService);
  redisIoAdapter.connectToRedis();
  app.useWebSocketAdapter(redisIoAdapter);

  // OpenAPI / Swagger Documentation at /api/docs
  const swaggerConfig = new DocumentBuilder()
    .setTitle('ZÔMATE Backend API')
    .setDescription(
      'Real-time Location-based Social Drinking & Group Table Platform (NestJS + Fastify + Redis GEO + BullMQ + PostGIS)',
    )
    .setVersion('1.3.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  // Graceful shutdown & Load Balancer keep-alive tuning (nestjs-production)
  app.enableShutdownHooks();
  const httpServer = app.getHttpServer();
  if (httpServer) {
    httpServer.keepAliveTimeout = 65_000;
    httpServer.headersTimeout = 66_000;
  }

  await app.listen(port, '0.0.0.0');
  logger.log(`🍻 ZÔMATE Fastify API running on http://localhost:${port}/api`);
  logger.log(`📘 Swagger API Docs available at http://localhost:${port}/api/docs`);
  logger.log(`🩺 Health/Ready probes at /health and /ready`);
}

bootstrap().catch((err) => {
  console.error('Failed to start ZÔMATE API:', err);
  process.exit(1);
});
