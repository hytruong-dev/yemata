"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Receipt, Shield } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ChatBubble,
  ChatComposer,
  useHideChatNav,
} from "@/components/organisms/chat-chrome";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { formatTableMeetTime } from "@/lib/tables-format";
import { ApiError, chatApi, tablesApi, type ChatMessage } from "@/lib/api";
import { isFaceKycAbortError, isFaceKycGateError } from "@/lib/kyc-messages";
import { bindSocketEvents, joinRoom, sendChatViaSocket } from "@/lib/socket";
import { useAuth } from "@/providers/auth-provider";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";

export function TableGroupChatView({ tableId }: { tableId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { ensureFaceKyc } = useFaceKycGate();
  const [draft, setDraft] = React.useState("");
  const [revealedImages, setRevealedImages] = React.useState<Record<string, boolean>>(
    {},
  );

  useHideChatNav();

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
        void queryClient.invalidateQueries({ queryKey: ["conversations"] });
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
            void queryClient.invalidateQueries({ queryKey: ["conversations"] });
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
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
    onError: (error) => {
      if (isFaceKycAbortError(error)) return;
      toast.error(
        error instanceof ApiError ? error.message : "Gửi tin nhắn thất bại",
      );
    },
  });

  const sendMessage = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    sendMutation.mutate(trimmed);
  };

  const table = tableQuery.data;
  const title = table?.title || "Chat nhóm";
  const members = table?.members ?? [];
  const messages = messagesQuery.data ?? [];
  const meetLabel = `${formatTableMeetTime(table?.meetAt)} · ${table?.venueName || "Quán"}`;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-[#050B18] px-5 pb-5 pt-5 text-white">
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Quay lại"
          onClick={() => router.push("/chat")}
          className="flex size-10 items-center justify-center text-white"
        >
          <ArrowLeft className="size-6" />
        </button>
        <p className="text-[15px] font-medium tracking-wide text-white">YÊMATA</p>
      </div>

      <h1 className="mt-5 text-[32px] font-extrabold leading-tight tracking-tight">
        {title}
      </h1>

      <div className="mt-4 flex items-center gap-2">
        {members.slice(0, 6).map((member) => (
          <Avatar key={member.id} className="size-11">
            <AvatarImage
              src={member.avatarUrl || DEMO_MEDIA.avatars.minhAnh}
              alt={member.displayName}
              className="object-cover"
            />
            <AvatarFallback className="bg-[#13223D] text-[10px] font-bold">
              {member.displayName.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between rounded-2xl bg-[#122033] px-4 py-3">
        <p className="text-[14px] font-medium text-white">✦ {meetLabel}</p>
        <p className="flex items-center gap-1 text-[14px] font-medium text-[#2DD4EE]">
          <Check className="size-4" />
          Đã chốt
        </p>
      </div>

      <ScrollArea className="mt-5 flex-1">
        <div className="flex flex-col gap-3 pb-4">
          {messagesQuery.isError ? (
            <p className="text-center text-sm text-[#94A3B8]">
              Không mở được chat nhóm. Cần được duyệt vào bàn.
            </p>
          ) : null}
          {messages.map((msg) => {
            const mine = msg.senderId === user?.id;
            if (msg.msgType === "system") {
              return (
                <p
                  key={msg.id}
                  className="px-4 text-center text-[13px] text-[#94A3B8]"
                >
                  {msg.content}
                </p>
              );
            }
            if (msg.msgType === "bill_split") {
              const perPerson = Number(msg.metadata?.perPersonVnd ?? 0);
              return (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() =>
                    router.push(`/chat?tableId=${tableId}&panel=qr`)
                  }
                  className="w-full rounded-[20px] bg-[#122033] px-4 py-3 text-left"
                >
                  <p className="text-[15px] font-bold">VietQR chia tiền</p>
                  <p className="mt-1 text-[13px] text-[#94A3B8]">
                    {perPerson > 0
                      ? `${perPerson.toLocaleString("vi-VN")} đ / người`
                      : msg.content}
                  </p>
                </button>
              );
            }
            if (msg.msgType === "image") {
              const blurred =
                Boolean(msg.metadata?.blurredByDefault) &&
                !mine &&
                !revealedImages[msg.id];
              return (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() =>
                    setRevealedImages((prev) => ({ ...prev, [msg.id]: true }))
                  }
                  className={mine ? "self-end" : "self-start"}
                >
                  <img
                    src={msg.content}
                    alt=""
                    className={`max-h-56 rounded-2xl object-cover ${blurred ? "blur-md" : ""}`}
                  />
                </button>
              );
            }
            return (
              <ChatBubble
                key={msg.id}
                mine={mine}
                content={msg.content}
                avatarUrl={msg.senderAvatar}
                senderName={msg.senderName}
              />
            );
          })}
        </div>
      </ScrollArea>

      <div className="mt-3 flex gap-2">
        <Button
          type="button"
          onClick={() => router.push(`/chat?tableId=${tableId}&panel=split`)}
          className="h-11 flex-1 rounded-full bg-[#122033] text-[14px] font-semibold text-white hover:bg-[#1B2A40]"
        >
          <Receipt className="size-4" />
          Chia tiền
        </Button>
        <Button
          type="button"
          onClick={() => router.push(`/safety?tableId=${tableId}`)}
          className="h-11 flex-1 rounded-full bg-[#122033] text-[14px] font-semibold text-white hover:bg-[#1B2A40]"
        >
          <Shield className="size-4" />
          An toàn
        </Button>
      </div>

      <div className="mt-3">
        <ChatComposer
          draft={draft}
          onDraftChange={setDraft}
          onSend={sendMessage}
          disabled={messagesQuery.isError}
          sending={sendMutation.isPending}
        />
      </div>
    </div>
  );
}
