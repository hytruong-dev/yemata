"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ChatBubble,
  ChatComposer,
  useHideChatNav,
} from "@/components/organisms/chat-chrome";
import { ConnectMatchView } from "@/components/organisms/connect-match-view";
import { MatchSafetyMenu } from "@/components/organisms/match-safety-menu";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { tableCoverForVibe } from "@/lib/discover-format";
import { formatMeetupWhen, mapsSearchUrl } from "@/lib/chat-format";
import {
  ApiError,
  chatApi,
  matchesApi,
  type ChatMessage,
  type MatchListItem,
} from "@/lib/api";
import type { VibeCategory } from "@/lib/api/types";
import { isFaceKycAbortError, isFaceKycGateError } from "@/lib/kyc-messages";
import { readMatchResult } from "@/lib/match-storage";
import { bindSocketEvents, joinRoom, sendChatViaSocket } from "@/lib/socket";
import { useAuth } from "@/providers/auth-provider";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";

function venuePhoto(match?: MatchListItem) {
  return tableCoverForVibe(
    (match?.venue?.vibeCategory as VibeCategory) || null,
  );
}

export function MatchChatView({ matchId }: { matchId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { ensureFaceKyc } = useFaceKycGate();
  const connected = searchParams.get("connected") === "1";
  const storedMatch = React.useMemo(() => readMatchResult(), []);
  const [draft, setDraft] = React.useState("");
  const [revealedImages, setRevealedImages] = React.useState<Record<string, boolean>>(
    {},
  );

  useHideChatNav();

  const matchesQuery = useQuery({
    queryKey: ["matches"],
    queryFn: () => matchesApi.list(),
  });

  const match = (matchesQuery.data ?? []).find((item) => item.id === matchId);

  const messagesQuery = useQuery({
    queryKey: ["messages", matchId],
    enabled: Boolean(matchId),
    retry: false,
    queryFn: () => chatApi.history(matchId, { roomType: "match", limit: 50 }),
  });

  React.useEffect(() => {
    if (!matchId) return;
    void chatApi
      .markRead(matchId, "match")
      .then(() => {
        void queryClient.invalidateQueries({
          queryKey: ["conversations"],
        });
        void queryClient.invalidateQueries({ queryKey: ["matches"] });
      })
      .catch(() => undefined);
  }, [matchId, queryClient]);

  React.useEffect(() => {
    if (!matchId) return;
    let cleanup = () => {};
    void (async () => {
      try {
        await joinRoom(matchId, "match");
        cleanup = bindSocketEvents({
          onChatMessage: (message) => {
            queryClient.setQueryData<ChatMessage[]>(
              ["messages", matchId],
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
  }, [matchId, queryClient]);

  const sendMutation = useMutation({
    mutationFn: async (content: string) => {
      const ok = await ensureFaceKyc();
      if (!ok) throw new Error("Cần xác thực khuôn mặt để chat");

      const sendOnce = async () => {
        try {
          const ack = await sendChatViaSocket({
            roomId: matchId,
            roomType: "match",
            msgType: "text",
            content,
          });
          if (ack.ok && ack.message) return ack.message;
        } catch {
          // fall through to REST
        }
        return chatApi.send(matchId, {
          roomType: "match",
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
        ["messages", matchId],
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

  const confirmMutation = useMutation({
    mutationFn: async () => {
      if (!match?.venue?.id) throw new Error("Chưa có quán để xác nhận");
      const ok = await ensureFaceKyc();
      if (!ok) throw new Error("Cần xác thực khuôn mặt để chốt quán");
      const payload = {
        venueId: match.venue.id,
        scheduledTime: match.scheduledTime || new Date().toISOString(),
      };
      try {
        return await matchesApi.confirmVenue(matchId, payload);
      } catch (error) {
        if (!isFaceKycGateError(error)) throw error;
        const retried = await ensureFaceKyc({
          force: true,
          message: error.message,
        });
        if (!retried) throw error;
        return matchesApi.confirmVenue(matchId, payload);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["matches"] });
      void queryClient.invalidateQueries({ queryKey: ["messages", matchId] });
      toast.success("Đã xác nhận quán");
    },
    onError: (error) => {
      if (isFaceKycAbortError(error)) return;
      toast.error(
        error instanceof ApiError ? error.message : "Không xác nhận được quán",
      );
    },
  });

  const messages = messagesQuery.data ?? [];
  const showConnect =
    connected ||
    (messagesQuery.isSuccess && messages.length === 0 && !match?.venue);

  if (showConnect) {
    return (
      <ConnectMatchView
        matchId={matchId}
        partnerName={
          match?.partner?.displayName || storedMatch?.partnerName || "Đối phương"
        }
        partnerAvatar={match?.partner?.avatarUrl}
        partnerId={match?.partner?.id}
        onSent={() => {
          router.replace(`/chat?matchId=${matchId}`);
        }}
      />
    );
  }

  const partnerName = match?.partner?.displayName || "Đối phương";
  const partnerAvatar =
    match?.partner?.avatarUrl || DEMO_MEDIA.avatars.minhAnh;
  const bothConfirmed = Boolean(match?.confirmedByA && match?.confirmedByB);
  const myConfirmed = Boolean(match?.myConfirmed);

  const sendMessage = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    sendMutation.mutate(trimmed);
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-[#050B18] px-5 pb-5 pt-5 text-white">
      {bothConfirmed ? (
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
      ) : (
        <p className="text-[15px] font-medium tracking-wide text-white">YÊMATA</p>
      )}
      <div className="mt-5 flex items-center gap-3">
        {bothConfirmed ? null : (
          <button
            type="button"
            aria-label="Quay lại"
            onClick={() => router.push("/chat")}
            className="flex size-10 items-center justify-center text-white"
          >
            <ArrowLeft className="size-6" />
          </button>
        )}
        <Avatar className="size-11">
          <AvatarImage src={partnerAvatar} alt={partnerName} className="object-cover" />
          <AvatarFallback className="bg-[#13223D] text-xs font-bold">
            {partnerName.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <p className="text-[22px] font-extrabold">{partnerName}</p>
        <MatchSafetyMenu
          matchId={matchId}
          partnerId={match?.partner?.id}
          partnerName={partnerName}
          canReview={bothConfirmed}
        />
      </div>

      <ScrollArea className="mt-6 flex-1">
        <div className="flex flex-col gap-3 pb-4">
          {matchesQuery.isError || messagesQuery.isError ? (
            <p className="text-center text-sm text-[#94A3B8]">
              {messagesQuery.error instanceof ApiError
                ? messagesQuery.error.message
                : "Không mở được cuộc trò chuyện."}
            </p>
          ) : null}
          {messages.map((msg) => (
            <MatchMessage
              key={msg.id}
              message={msg}
              mine={msg.senderId === user?.id}
              partnerAvatar={partnerAvatar}
              revealed={Boolean(revealedImages[msg.id])}
              onReveal={() =>
                setRevealedImages((prev) => ({ ...prev, [msg.id]: true }))
              }
              onOpenBill={() =>
                router.push(`/chat?matchId=${matchId}&panel=qr`)
              }
            />
          ))}

          {match?.venue ? (
            bothConfirmed ? (
              <div className="mt-3 rounded-[22px] bg-[#122033] p-3">
                <div className="flex items-center gap-3">
                  <img
                    src={venuePhoto(match)}
                    alt=""
                    className="size-[72px] shrink-0 rounded-2xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[18px] font-bold">
                      {match.venue.name}
                    </p>
                    <p className="mt-1 text-[14px] text-[#94A3B8]">
                      {formatMeetupWhen(match.scheduledTime)}
                    </p>
                    <p className="mt-2 flex items-center gap-1 text-[14px] font-medium text-[#2DD4EE]">
                      <Check className="size-4" />
                      Đã chốt
                    </p>
                  </div>
                  <Button
                    type="button"
                    onClick={() => {
                      const query =
                        match.venue?.address || match.venue?.name || "";
                      if (!query) return;
                      window.open(mapsSearchUrl(query), "_blank", "noopener,noreferrer");
                    }}
                    className="h-10 shrink-0 rounded-full bg-[#2DD4EE] px-4 text-[14px] font-bold text-black hover:bg-[#2DD4EE]/90"
                  >
                    Chỉ đường
                  </Button>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    router.push(`/chat?matchId=${matchId}&panel=split`)
                  }
                  className="mt-3 text-[14px] font-medium text-[#2DD4EE]"
                >
                  Chia tiền
                </button>
              </div>
            ) : (
              <div className="mt-3">
                <div className="flex gap-3">
                  <img
                    src={venuePhoto(match)}
                    alt=""
                    className="size-[88px] shrink-0 rounded-2xl object-cover"
                  />
                  <div className="min-w-0 flex-1 self-center">
                    <p className="truncate text-[22px] font-bold">
                      {match.venue.name}
                    </p>
                    <p className="mt-1 text-[14px] text-[#94A3B8]">
                      {formatMeetupWhen(match.scheduledTime)}
                    </p>
                  </div>
                </div>
                <div className="mt-5 flex flex-col items-center gap-3">
                  {myConfirmed ? (
                    <p className="text-sm text-[#94A3B8]">Đang chờ đối phương xác nhận</p>
                  ) : (
                    <Button
                      type="button"
                      disabled={confirmMutation.isPending}
                      onClick={() => confirmMutation.mutate()}
                      className="h-14 w-full rounded-2xl bg-[#2DD4EE] text-[17px] font-bold text-black hover:bg-[#2DD4EE]/90"
                    >
                      Xác nhận
                    </Button>
                  )}
                  <button
                    type="button"
                    onClick={() => router.push(`/match?matchId=${matchId}`)}
                    className="text-[15px] text-[#94A3B8]"
                  >
                    Đổi quán
                  </button>
                </div>
              </div>
            )
          ) : null}
        </div>
      </ScrollArea>

      <div className="mt-3">
        <ChatComposer
          draft={draft}
          onDraftChange={setDraft}
          onSend={sendMessage}
          disabled={!match || !messagesQuery.isSuccess}
          sending={sendMutation.isPending}
        />
      </div>
    </div>
  );
}

function MatchMessage({
  message,
  mine,
  partnerAvatar,
  revealed,
  onReveal,
  onOpenBill,
}: {
  message: ChatMessage;
  mine: boolean;
  partnerAvatar: string;
  revealed: boolean;
  onReveal: () => void;
  onOpenBill: () => void;
}) {
  if (message.msgType === "system") {
    return (
      <p className="px-4 text-center text-[13px] text-[#94A3B8]">{message.content}</p>
    );
  }

  if (message.msgType === "venue_proposal") {
    return null;
  }

  if (message.msgType === "bill_split") {
    const perPerson = Number(message.metadata?.perPersonVnd ?? 0);
    return (
      <button
        type="button"
        onClick={onOpenBill}
        className="w-full rounded-[20px] bg-[#122033] px-4 py-3 text-left"
      >
        <p className="text-[15px] font-bold text-white">VietQR chia tiền</p>
        <p className="mt-1 text-[13px] text-[#94A3B8]">
          {perPerson > 0
            ? `${perPerson.toLocaleString("vi-VN")} đ / người`
            : message.content}
        </p>
      </button>
    );
  }

  if (message.msgType === "image") {
    const blurred =
      Boolean(message.metadata?.blurredByDefault) && !mine && !revealed;
    return (
      <button
        type="button"
        onClick={onReveal}
        className={mine ? "self-end" : "self-start"}
      >
        <img
          src={message.content}
          alt=""
          className={`max-h-56 rounded-2xl object-cover ${blurred ? "blur-md" : ""}`}
        />
      </button>
    );
  }

  return (
    <ChatBubble
      mine={mine}
      content={message.content}
      avatarUrl={message.senderAvatar || partnerAvatar}
      senderName={message.senderName}
    />
  );
}
