"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Send } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { cn } from "@/lib/utils";
import { ApiError, chatApi, tablesApi, type ChatMessage } from "@/lib/api";
import { isFaceKycGateError } from "@/lib/kyc-messages";
import { bindSocketEvents, joinRoom, sendChatViaSocket } from "@/lib/socket";
import { useAuth } from "@/providers/auth-provider";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function TableGroupChatView({ tableId }: { tableId: string }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { ensureFaceKyc } = useFaceKycGate();
  const [draft, setDraft] = React.useState("");

  const tableQuery = useQuery({
    queryKey: ["tables", tableId],
    queryFn: () => tablesApi.getById(tableId),
  });

  const messagesQuery = useQuery({
    queryKey: ["messages", "table", tableId],
    queryFn: () => chatApi.history(tableId, { roomType: "table", limit: 50 }),
  });

  React.useEffect(() => {
    void chatApi
      .markRead(tableId, "table")
      .then(() => {
        void queryClient.invalidateQueries({
          queryKey: ["conversations", "unread-summary"],
        });
      })
      .catch(() => undefined);
  }, [tableId, queryClient]);

  React.useEffect(() => {
    let cleanup = () => {};
    void (async () => {
      try {
        await joinRoom(tableId, "table");
        cleanup = bindSocketEvents({
          onChatMessage: (message) => {
            queryClient.setQueryData<ChatMessage[]>(
              ["messages", "table", tableId],
              (prev = []) => {
                if (prev.some((m) => m.id === message.id)) return prev;
                return [...prev, message];
              },
            );
            void queryClient.invalidateQueries({
              queryKey: ["conversations", "unread-summary"],
            });
          },
        });
      } catch {
        // REST fallback still works
      }
    })();
    return () => cleanup();
  }, [tableId, queryClient]);

  const sendMutation = useMutation({
    mutationFn: async (content: string) => {
      const ok = await ensureFaceKyc();
      if (!ok) throw new Error("Cần xác thực khuôn mặt để chat");

      const sendOnce = async () => {
        try {
          const ack = await sendChatViaSocket({
            roomId: tableId,
            roomType: "table",
            msgType: "text",
            content,
          });
          if (ack.ok && ack.message) return ack.message;
        } catch {
          // fall through to REST
        }
        return chatApi.send(tableId, {
          roomType: "table",
          msgType: "text",
          content,
        });
      };

      try {
        return await sendOnce();
      } catch (error) {
        if (!isFaceKycGateError(error)) throw error;
        const retried = await ensureFaceKyc({
          force: true,
          message: error.message,
        });
        if (!retried) throw error;
        return sendOnce();
      }
    },
    onSuccess: (message) => {
      queryClient.setQueryData<ChatMessage[]>(
        ["messages", "table", tableId],
        (prev = []) => {
          if (prev.some((m) => m.id === message.id)) return prev;
          return [...prev, message];
        },
      );
      setDraft("");
    },
    onError: (error) => {
      if (isFaceKycGateError(error)) return;
      toast.error(
        error instanceof ApiError ? error.message : "Gửi tin nhắn thất bại",
      );
    },
  });

  const sendMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    sendMutation.mutate(trimmed);
  };

  const title = tableQuery.data?.title || "Chat nhóm";
  const messages = messagesQuery.data ?? [];

  return (
    <div className="mx-auto flex min-h-[calc(100vh-6rem)] w-full max-w-md flex-col px-4 py-4">
      <div className="flex h-[calc(100vh-8rem)] flex-col rounded-2xl border border-white/10 bg-[#0B1628]">
        <div className="flex items-center gap-2.5 border-b border-white/10 px-3 py-3">
          <Link href="/tables" aria-label="Quay lại" className="text-white">
            <ArrowLeft className="size-5" />
          </Link>
          <div className="flex flex-col">
            <span className="text-sm font-extrabold text-white">{title}</span>
            <span className="text-[11px] text-[#94A3B8]">Chat nhóm bàn</span>
          </div>
        </div>

        <ScrollArea className="flex-1 p-4">
          <div className="flex flex-col gap-3">
            {messagesQuery.isError ? (
              <p className="text-center text-xs text-[#94A3B8]">
                Không mở được chat nhóm. Cần được duyệt vào bàn.
              </p>
            ) : null}
            {messages.map((msg) => {
              const mine = msg.senderId === user?.id;
              return (
                <div
                  key={msg.id}
                  className={cn(
                    "flex flex-col gap-1",
                    mine ? "items-end" : "items-start",
                  )}
                >
                  <div className="flex items-end gap-2">
                    {!mine ? (
                      <Avatar className="size-7">
                        <AvatarImage
                          src={msg.senderAvatar || DEMO_MEDIA.avatars.minhAnh}
                          alt={msg.senderName}
                          className="object-cover"
                        />
                        <AvatarFallback className="text-[10px]">
                          {msg.senderName.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    ) : null}
                    <div
                      className={cn(
                        "max-w-[80%] rounded-2xl px-4 py-2.5 text-xs font-medium leading-relaxed text-white",
                        mine ? "bg-[#2DD4EE] text-black" : "bg-[#152033]",
                      )}
                    >
                      {msg.content}
                    </div>
                  </div>
                  <span className="text-[10px] text-[#94A3B8]">
                    {formatTime(msg.createdAt)}
                  </span>
                </div>
              );
            })}
          </div>
        </ScrollArea>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            sendMessage(draft);
          }}
          className="flex items-center gap-2 border-t border-white/10 p-3"
        >
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Nhắn tin..."
            className="h-10 rounded-full border-white/10 bg-[#050B18] text-xs text-white"
          />
          <Button
            type="submit"
            size="icon"
            aria-label="Gửi tin nhắn"
            disabled={sendMutation.isPending}
            className="size-10 rounded-full bg-[#2DD4EE] text-black hover:bg-[#2DD4EE]/90"
          >
            <Send className="size-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}
