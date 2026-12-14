import 'reflect-metadata';
import fastifyCookie from '@fastify/cookie';
import fastifyCors from '@fastify/cors';
import fastifyHelmet from '@fastify/helmet';
import fastifyMultipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import { ConsoleLogger, INestApplicationContext, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { createAdapter } from '@socket.io/redis-adapter';
import { mkdirSync } from 'fs';
import * as path from 'path';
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
  const logger = new Logger('YemataBootstrap');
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
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });
  await app.register(fastifyCookie);
  await app.register(fastifyCors, {
    origin: corsOrigin.split(',').map((o) => o.trim()),
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Accept',
      'X-Requested-With',
      'X-Device-Id',
      'Origin',
      'Cache-Control',
    ],
    credentials: true,
  });
  await app.register(fastifyMultipart, {
    limits: {
      fileSize: 5 * 1024 * 1024, // 5 MB max upload
      files: 1,
    },
  });
  const uploadsRoot = path.resolve(process.cwd(), 'uploads');
  mkdirSync(uploadsRoot, { recursive: true });
  await app.register(fastifyStatic, {
    root: uploadsRoot,
    prefix: '/uploads/',
    decorateReply: false,
    setHeaders: (res) => {
      res.header('Cross-Origin-Resource-Policy', 'cross-origin');
      res.header('Cache-Control', 'public, max-age=31536000, immutable');
    },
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
    .setTitle('YÊMATA Backend API')
    .setDescription(
      [
        'Real-time Location-based Social Drinking & Group Table Platform (NestJS + Fastify + Redis GEO + BullMQ + PostGIS).',
        '',
        '### Xác thực (Authentication)',
        '- Hỗ trợ **Bearer JWT** (`Authorization: Bearer <accessToken>`) hoặc **HttpOnly Cookie** (`access_token`).',
        '- Hầu hết các API yêu cầu đã xác nhận đủ 18 tuổi (`POST /api/auth/verify-age-kyc`).',
        '',
        '### Định dạng lỗi chuẩn (`ApiErrorResponse`)',
        '- Mọi lỗi 4xx/5xx đều trả về JSON thống nhất gồm: `statusCode`, `code` (VD: `VALIDATION_FAILED`, `AUTH_TOKEN_MISSING`, `AUTH_AGE_VERIFICATION_REQUIRED`), `error`, `message` (tiếng Việt), `detail`, `errors` (nếu lỗi validation từng field), `requestId`, `timestamp`, `path`.',
        '',
        '### WebSocket Realtime (`/realtime`)',
        '- Kết nối Socket.IO tới namespace `/realtime` với `auth: { token: accessToken }`.',
        '- Client emit: `room:join` (`{ roomId, roomType }`), `chat:send` (`{ roomId, roomType, msgType, content, metadata }`).',
        '- Server emit: `chat:message`, `notification`, `match:created`, `table:join_request`.',
      ].join('\n'),
    )
    .setVersion('1.3.0')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      description: 'Nhập Access Token nhận được từ /api/auth/otp/verify hoặc /api/auth/google',
    })
    .addCookieAuth('access_token', {
      type: 'apiKey',
      in: 'cookie',
      name: 'access_token',
      description: 'HttpOnly Cookie `access_token` được tự động đính kèm bởi trình duyệt',
    })
    .addTag('Health & Readiness', 'Kiểm tra trạng thái hoạt động của API, PostgreSQL PostGIS và Redis')
    .addTag('Auth & 18+ KYC', 'Đăng nhập OTP / Google, Refresh Token, Cổng kiểm duyệt 18+ và Selfie KYC / QR Handoff')
    .addTag('Media & KYC Upload', 'Upload ảnh Selfie KYC, Avatar & Ảnh phòng chat (multipart/form-data)')
    .addTag('Profile (Hồ sơ Thần Cồn)', 'Đọc, cập nhật Hồ sơ Thần Cồn, Huy hiệu văn minh & Xóa tài khoản Nghị định 13')
    .addTag('Live Session (Chế độ Lên Đèn)', 'Bật/Tắt trạng thái Lên Đèn tìm kèo nhậu, làm mờ tọa độ GPS 200-400m & gia hạn TTL')
    .addTag('Discovery & Geo-Radar', 'Danh sách thẻ quẹt xếp hạng độ hợp cạ & Tọa độ Pin trên bản đồ Geo-Radar')
    .addTag('Swipe & Match Engine', 'Quẹt Trái (Pass), Quẹt Phải (Rủ Nhậu), Mời 1 Ly (Super Invite) & Hoàn tác (Rewind)')
    .addTag('Venues (Quán Nhậu Uy Tín & Điểm Giữa)', 'Tìm quán nhậu uy tín quanh đây & Gợi ý Top 3 quán điểm giữa (PostGIS ST_Centroid)')
    .addTag('Group Tables (Ghép Bàn Nhóm)', 'Mở bàn ghép nhóm tại quán, Xin nhập hội & Duyệt thành viên với Redis Atomic Lock')
    .addTag('Matches, Realtime Chat & VietQR Bill Split', 'Quản lý kèo Match 1-1, Chốt quán điểm giữa, Chat phòng & Chia bill VietQR Campuchia')
    .addTag('Safety, Check-in & Double-Blind Review', 'Báo tin người thân (12h TTL), Đặt xe Grab/XanhSM/Be, Đánh giá ẩn danh 2 chiều & Báo cáo khẩn cấp')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    customSiteTitle: 'YÊMATA API Docs — OpenAPI 3.0',
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'list',
      filter: true,
      displayRequestDuration: true,
      tryItOutEnabled: true,
    },
  });

  // Graceful shutdown & Load Balancer keep-alive tuning (nestjs-production)
  app.enableShutdownHooks();
  const httpServer = app.getHttpServer();
  if (httpServer) {
    httpServer.keepAliveTimeout = 65_000;
    httpServer.headersTimeout = 66_000;
  }

  await app.listen(port, '0.0.0.0');
  logger.log(`🍻 YÊMATA Fastify API running on http://localhost:${port}/api`);
  logger.log(`📘 Swagger API Docs available at http://localhost:${port}/api/docs`);
  logger.log(`🩺 Health/Ready probes at /health and /ready`);
}

bootstrap().catch((err) => {
  console.error('Failed to start YÊMATA API:', err);
  process.exit(1);
});
