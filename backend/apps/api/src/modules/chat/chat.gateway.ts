import { Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { SendMessageSchema, YEMATA_ERROR_CODES } from '@yemata/shared';
import Redis from 'ioredis';
import { Server, Socket } from 'socket.io';
import { REDIS_KEYS } from '../../common/constants/redis-keys';
import { AuthUserPayload } from '../../common/decorators/current-user.decorator';
import { NotificationPayload } from '../../infrastructure/notification/notification.service';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { ChatService } from './chat.service';

interface AuthenticatedSocket extends Socket {
  data: {
    user?: AuthUserPayload;
  };
}

@WebSocketGateway({
  namespace: '/realtime',
  cors: { origin: true, credentials: true },
})
export class ChatGateway
  implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(ChatGateway.name);
  private pubSubSubscriber?: Redis;

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
    private readonly chatService: ChatService,
  ) {}

  async onModuleInit() {
    this.pubSubSubscriber = this.redisService.createDuplicateConnection();
    await this.pubSubSubscriber.subscribe(REDIS_KEYS.REALTIME_EVENTS_CHANNEL);

    this.pubSubSubscriber.on('message', (_channel, rawMessage) => {
      try {
        const payload = JSON.parse(rawMessage) as NotificationPayload;
        if (!this.server) return;

        if (payload.userId.startsWith('room:')) {
          const roomName = payload.userId.slice(5);
          this.server.to(roomName).emit('chat:message', payload.data?.message ?? payload);
        } else {
          this.server.to(`user:${payload.userId}`).emit('notification', payload);
          if (payload.eventCode === 'EVT_MATCH') {
            this.server.to(`user:${payload.userId}`).emit('match:created', payload.data);
          } else if (payload.eventCode === 'EVT_TABLE_REQ') {
            this.server.to(`user:${payload.userId}`).emit('table:join_request', payload.data);
          } else if (payload.data?.kind === 'kyc_handoff_completed') {
            this.server.to(`user:${payload.userId}`).emit('kyc:handoff_completed', payload.data);
          }
        }
      } catch (error) {
        this.logger.warn(`Malformed pub/sub payload: ${(error as Error).message}`);
      }
    });
  }

  async onModuleDestroy() {
    if (this.pubSubSubscriber) {
      await this.pubSubSubscriber.quit();
    }
  }

  async handleConnection(client: AuthenticatedSocket) {
    try {
      const token =
        (client.handshake.auth?.token as string | undefined) ??
        client.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');

      if (!token) {
        client.disconnect(true);
        return;
      }

      const secret = this.configService.get<string>('JWT_ACCESS_SECRET') ?? 'dev-access-secret';
      const user = await this.jwtService.verifyAsync<AuthUserPayload>(token, { secret });
      if (user.accountStatus === 'banned' || !user.isAdultVerified) {
        client.disconnect(true);
        return;
      }

      client.data.user = user;
      await client.join(`user:${user.sub}`);
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(_client: AuthenticatedSocket) {
    // Rooms are automatically cleaned up by Socket.io
  }

  @SubscribeMessage('room:join')
  async handleJoinRoom(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { roomId: string; roomType: 'match' | 'table' },
  ) {
    const user = client.data.user;
    if (!user) {
      return {
        ok: false,
        code: YEMATA_ERROR_CODES.AUTH_TOKEN_MISSING,
        message: 'Phiên kết nối WebSocket chưa được xác thực.',
      };
    }

    try {
      await this.chatService.assertRoomMembership(payload.roomId, payload.roomType, user.sub);
      const roomKey = `${payload.roomType}:${payload.roomId}`;
      await client.join(roomKey);
      return { ok: true, room: roomKey };
    } catch (error: any) {
      const res = typeof error?.getResponse === 'function' ? error.getResponse() : {};
      const code = res?.code ?? YEMATA_ERROR_CODES.CHAT_ROOM_FORBIDDEN;
      const message = res?.message ?? error?.message ?? 'Không thể tham gia phòng chat.';
      this.logger.warn(
        JSON.stringify({ wsEvent: 'room:join', userId: user.sub, roomId: payload.roomId, code, message }),
      );
      return { ok: false, code, message, detail: res?.detail };
    }
  }

  @SubscribeMessage('chat:send')
  async handleSendMessage(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    payload: {
      roomId: string;
      roomType?: 'match' | 'table';
      msgType?: string;
      content: string;
      metadata?: Record<string, unknown>;
    },
  ) {
    const user = client.data.user;
    if (!user) {
      return {
        ok: false,
        code: YEMATA_ERROR_CODES.AUTH_TOKEN_MISSING,
        message: 'Phiên kết nối WebSocket chưa được xác thực.',
      };
    }

    const parsed = SendMessageSchema.safeParse({
      roomType: payload.roomType ?? 'match',
      msgType: payload.msgType ?? 'text',
      content: payload.content,
      metadata: payload.metadata,
    });
    if (!parsed.success) {
      const errors = parsed.error.issues.map((i) => ({
        path: i.path.join('.'),
        code: i.code,
        message: i.message,
      }));
      return {
        ok: false,
        code: YEMATA_ERROR_CODES.VALIDATION_FAILED,
        message: `Tin nhắn không hợp lệ (${errors.map((e) => `${e.path}: ${e.message}`).join('; ')})`,
        errors,
      };
    }

    try {
      const saved = await this.chatService.sendMessage(payload.roomId, user.sub, parsed.data);
      return { ok: true, message: saved };
    } catch (error: any) {
      const res = typeof error?.getResponse === 'function' ? error.getResponse() : {};
      const code = res?.code ?? YEMATA_ERROR_CODES.INTERNAL_SERVER_ERROR;
      const message = res?.message ?? error?.message ?? 'Gửi tin nhắn thất bại.';
      this.logger.error(
        JSON.stringify({ wsEvent: 'chat:send', userId: user.sub, roomId: payload.roomId, code, message }),
        error?.stack,
      );
      return { ok: false, code, message, detail: res?.detail };
    }
  }
}

