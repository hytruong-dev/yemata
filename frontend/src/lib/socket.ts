"use client";

import { io, type Socket } from "socket.io-client";
import { env } from "@/lib/env";
import { authStorage } from "@/lib/api/auth-storage";
import type { ChatMessage, RoomType } from "@/lib/api/types";

let socket: Socket | null = null;

export function getSocket(): Socket | null {
  return socket;
}

export function connectSocket(): Socket {
  const token = authStorage.getAccessToken();
  if (!token) {
    throw new Error("Missing access token for realtime connection");
  }

  if (socket?.connected) return socket;

  if (socket) {
    socket.auth = { token };
    socket.connect();
    return socket;
  }

  socket = io(env.wsUrl, {
    transports: ["websocket"],
    autoConnect: true,
    auth: { token },
  });

  return socket;
}

export function disconnectSocket() {
  if (!socket) return;
  socket.disconnect();
  socket = null;
}

export function joinRoom(roomId: string, roomType: RoomType = "match") {
  const s = connectSocket();
  return new Promise<{ ok: boolean; room?: string; message?: string }>(
    (resolve) => {
      s.emit("room:join", { roomId, roomType }, (ack: {
        ok: boolean;
        room?: string;
        message?: string;
      }) => resolve(ack));
    },
  );
}

export function sendChatViaSocket(payload: {
  roomId: string;
  roomType?: RoomType;
  msgType?: string;
  content: string;
  metadata?: Record<string, unknown>;
}) {
  const s = connectSocket();
  return new Promise<{ ok: boolean; message?: ChatMessage; code?: string }>(
    (resolve) => {
      s.emit("chat:send", payload, (ack: {
        ok: boolean;
        message?: ChatMessage;
        code?: string;
      }) => resolve(ack));
    },
  );
}

export type SocketEventHandlers = {
  onChatMessage?: (message: ChatMessage) => void;
  onNotification?: (payload: unknown) => void;
  onMatchCreated?: (payload: unknown) => void;
  onTableJoinRequest?: (payload: unknown) => void;
};

export function bindSocketEvents(handlers: SocketEventHandlers) {
  const s = connectSocket();
  if (handlers.onChatMessage) s.on("chat:message", handlers.onChatMessage);
  if (handlers.onNotification) s.on("notification", handlers.onNotification);
  if (handlers.onMatchCreated) s.on("match:created", handlers.onMatchCreated);
  if (handlers.onTableJoinRequest) {
    s.on("table:join_request", handlers.onTableJoinRequest);
  }
  return () => {
    if (handlers.onChatMessage) s.off("chat:message", handlers.onChatMessage);
    if (handlers.onNotification) s.off("notification", handlers.onNotification);
    if (handlers.onMatchCreated) s.off("match:created", handlers.onMatchCreated);
    if (handlers.onTableJoinRequest) {
      s.off("table:join_request", handlers.onTableJoinRequest);
    }
  };
}
