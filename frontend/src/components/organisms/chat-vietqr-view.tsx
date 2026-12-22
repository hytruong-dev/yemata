"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Heart, Phone, Plus, Send, Smile, Video } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KycBadge } from "@/components/atoms";
import {
  ChotKeoActionCard,
  VietQrPaymentCard,
} from "@/components/molecules";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { cn } from "@/lib/utils";
import {
  ApiError,
  chatApi,
  matchesApi,
  swipesApi,
  type ChatMessage,
  type MatchListItem,
} from "@/lib/api";
import { isFaceKycGateError } from "@/lib/kyc-messages";
import { readMatchResult } from "@/lib/match-storage";
import { ConnectMatchView } from "@/components/organisms/connect-match-view";
import { TableGroupChatView } from "@/components/organisms/table-group-chat-view";
import {
  bindSocketEvents,
  joinRoom,
  sendChatViaSocket,
} from "@/lib/socket";
import { useAuth } from "@/providers/auth-provider";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";

const QUICK_REPLIES = ["🚀 Tới liền!", "🚗 Đang kẹt xe", "🍕 Gọi món trước đi"];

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

export function ChatVietQrView() {
  const searchParams = useSearchParams();
  const tableId = searchParams.get("tableId") || "";
  if (tableId) {
    return <TableGroupChatView tableId={tableId} />;
  }
  return <MatchChatVietQrView />;
}

function MatchChatVietQrView() {
  const { ensureFaceKyc } = useFaceKycGate();
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const connected = searchParams.get("connected") === "1";
  const queryMatchId = searchParams.get("matchId") || "";
  const storedMatch = React.useMemo(() => readMatchResult(), []);
  const [selectedMatchId, setSelectedMatchId] = React.useState(
    queryMatchId,
  );
  const [draft, setDraft] = React.useState("");
  const [billQrUrl, setBillQrUrl] = React.useState<string | null>(null);
  const [billTotal, setBillTotal] = React.useState("—");
  const [billPerPerson, setBillPerPerson] = React.useState("—");
  const [myPaid, setMyPaid] = React.useState(false);

  const matchesQuery = useQuery({
    queryKey: ["matches"],
    queryFn: () => matchesApi.list(),
  });

  const incomingQuery = useQuery({
    queryKey: ["swipes", "incoming"],
    queryFn: () => swipesApi.incoming(),
  });

  const matches = matchesQuery.data ?? [];
  const activeMatch: MatchListItem | undefined =
    matches.find((m) => m.id === selectedMatchId) || matches[0];

  React.useEffect(() => {
    if (!selectedMatchId && matches[0]?.id) {
      setSelectedMatchId(matches[0].id);
    }
  }, [matches, selectedMatchId]);

  const messagesQuery = useQuery({
    queryKey: ["messages", activeMatch?.id],
    enabled: Boolean(activeMatch?.id),
    queryFn: () =>
      chatApi.history(activeMatch!.id, { roomType: "match", limit: 50 }),
  });

  React.useEffect(() => {
    if (!activeMatch?.id) return;
    void chatApi
      .markRead(activeMatch.id, "match")
      .then(() => {
        void queryClient.invalidateQueries({
          queryKey: ["conversations", "unread-summary"],
        });
        void queryClient.invalidateQueries({ queryKey: ["matches"] });
      })
      .catch(() => undefined);
  }, [activeMatch?.id, queryClient]);

  React.useEffect(() => {
    if (!activeMatch?.id) return;
    let cleanup = () => {};
    void (async () => {
      try {
        await joinRoom(activeMatch.id, "match");
        cleanup = bindSocketEvents({
          onChatMessage: (message) => {
            queryClient.setQueryData<ChatMessage[]>(
              ["messages", activeMatch.id],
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
  }, [activeMatch?.id, queryClient]);

  const sendMutation = useMutation({
    mutationFn: async (content: string) => {
      if (!activeMatch?.id) throw new Error("No match");
      const ok = await ensureFaceKyc();
      if (!ok) throw new Error("Cần xác thực khuôn mặt để chat");

      const sendOnce = async () => {
        try {
          const ack = await sendChatViaSocket({
            roomId: activeMatch.id,
            roomType: "match",
            msgType: "text",
            content,
          });
          if (ack.ok && ack.message) return ack.message;
        } catch {
          // fall through to REST
        }
        return chatApi.send(activeMatch.id, {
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
        ["messages", activeMatch?.id],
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

  const billMutation = useMutation({
    mutationFn: () => {
      if (!activeMatch?.id) throw new Error("No match");
      return chatApi.billSplit(activeMatch.id, {
        roomType: "match",
        totalAmountVnd: 1600000,
        participantCount: 2,
        bankId: "MB",
        accountNumber: "0901234567",
        accountName: user?.displayName || "ZOMATE",
        description: `ZOMATE ${activeMatch.id.slice(0, 6)}`,
      });
    },
    onSuccess: (result) => {
      setBillQrUrl(result.vietQrUrl);
      setBillTotal(`${result.totalAmountVnd.toLocaleString("vi-VN")} VNĐ`);
      setBillPerPerson(
        `${result.perPersonVnd.toLocaleString("vi-VN")} VNĐ (${result.participantCount} người)`,
      );
      queryClient.setQueryData<ChatMessage[]>(
        ["messages", activeMatch?.id],
        (prev = []) => [...prev, result.message],
      );
      toast.success("Đã tạo thẻ chia bill VietQR");
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Không tạo được VietQR",
      );
    },
  });

  const sendMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    sendMutation.mutate(trimmed);
  };

  const partnerName = activeMatch?.partner?.displayName || "Đối phương";
  const partnerAvatar =
    activeMatch?.partner?.avatarUrl || DEMO_MEDIA.avatars.minhAnh;
  const venueLabel = activeMatch?.venue?.name
    ? `${activeMatch.venue.name}${activeMatch.scheduledTime ? ` • ${formatTime(activeMatch.scheduledTime)}` : ""}`
    : "Chưa chốt quán";

  const messages = messagesQuery.data ?? [];
  const inviteCount = incomingQuery.data?.totalCount ?? incomingQuery.data?.invites.length ?? 0;
  const showConnect =
    Boolean(queryMatchId || selectedMatchId) &&
    (connected ||
      (Boolean(queryMatchId) &&
        messagesQuery.isSuccess &&
        messages.length === 0 &&
        !activeMatch?.venue));

  if (showConnect) {
    const connectId = queryMatchId || selectedMatchId || storedMatch?.matchId || "";
    return (
      <ConnectMatchView
        matchId={connectId}
        partnerName={
          activeMatch?.partner?.displayName ||
          storedMatch?.partnerName ||
          "Đối phương"
        }
        partnerAvatar={activeMatch?.partner?.avatarUrl}
        onSent={() => {
          if (connectId) router.replace(`/chat?matchId=${connectId}`);
        }}
      />
    );
  }

  const invitesRow = (
    <Link
      href="/invites"
      className="mx-auto mb-3 flex w-full max-w-[430px] items-center justify-between rounded-2xl border border-white/10 bg-[#0B1628] px-4 py-3 text-white lg:max-w-none"
    >
      <span className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-[#2DD4EE]/15 text-[#2DD4EE]">
          <Heart className="size-5" />
        </span>
        <span>
          <span className="block text-[15px] font-bold">Lời mời</span>
          <span className="block text-[12px] text-[#94A3B8]">
            {inviteCount > 0 ? `${inviteCount} lời mời đang chờ` : "Xem lời mời đã nhận"}
          </span>
        </span>
      </span>
      {inviteCount > 0 ? (
        <span className="min-w-5 rounded-full bg-[#2DD4EE] px-1.5 text-center text-[10px] font-bold text-black">
          {inviteCount > 99 ? "99+" : inviteCount}
        </span>
      ) : null}
    </Link>
  );

  const billPanel = (
    <div className="flex flex-col gap-4">
      <VietQrPaymentCard
        totalBill={billTotal}
        perPerson={billPerPerson}
        bankInfo="MB Bank • 0901234567"
        transferNote={`ND: ZOMATE ${(activeMatch?.id || "").slice(0, 6)}`}
        qrImageUrl={billQrUrl || undefined}
        onCreateBill={() => billMutation.mutate()}
        creating={billMutation.isPending}
      />
      <div className="yemata-glass flex flex-col gap-2 rounded-2xl p-4">
        <span className="text-sm font-extrabold text-[#F8FAFC]">
          👥 Trạng thái ({myPaid ? "2/2" : "1/2"})
        </span>
        <div className="flex items-center justify-between gap-2 py-1.5 text-xs">
          <div className="flex items-center gap-2.5">
            <Avatar className="size-9 border border-[#38BDF8]/40">
              <AvatarImage
                src={partnerAvatar}
                alt={partnerName}
                className="object-cover"
              />
              <AvatarFallback className="bg-[#13223D] text-[10px] font-bold">
                {partnerName.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <span className="font-semibold text-[#F8FAFC]">{partnerName}</span>
          </div>
          <Badge className="rounded-full bg-amber-500/20 px-3 py-1 text-[11px] font-bold text-amber-300">
            🕒 Chờ chuyển
          </Badge>
        </div>
        <div className="flex items-center justify-between gap-2 py-1.5 text-xs">
          <div className="flex items-center gap-2.5">
            <Avatar className="size-9 border border-[#38BDF8]/40">
              <AvatarImage
                src={DEMO_MEDIA.avatars.quangHy}
                alt="Bạn"
                className="object-cover"
              />
              <AvatarFallback className="bg-[#13223D] text-[10px] font-bold">
                YOU
              </AvatarFallback>
            </Avatar>
            <span className="font-semibold text-[#F8FAFC]">Bạn</span>
          </div>
          {!myPaid ? (
            <Button
              type="button"
              size="sm"
              onClick={() => setMyPaid(true)}
              className="h-7 rounded-full bg-[#2563EB] px-3 text-[11px] font-bold text-[#F8FAFC]"
            >
              ✓ Tôi đã chuyển
            </Button>
          ) : (
            <Badge className="rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] font-bold text-emerald-300">
              ✓ Đã chuyển
            </Badge>
          )}
        </div>
      </div>
    </div>
  );

  const chatPanel = (
    <div className="yemata-glass flex h-[calc(100vh-11rem)] flex-col rounded-2xl lg:h-[calc(100vh-4rem)]">
      <div className="flex items-center justify-between border-b border-[#1E3A6E] px-3 py-3">
        <div className="flex items-center gap-2.5">
          <Link
            href="/discover"
            aria-label="Quay lại"
            className="text-[#F8FAFC] lg:hidden"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <Avatar className="size-10 border-2 border-[#38BDF8]/60">
            <AvatarImage
              src={partnerAvatar}
              alt={partnerName}
              className="object-cover"
            />
            <AvatarFallback className="bg-[#13223D] text-xs font-bold">
              {partnerName.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-[#F8FAFC]">
                {partnerName}
              </span>
              {activeMatch?.partner?.isKycVerified ? (
                <KycBadge label="KYC ✓" />
              ) : null}
            </div>
            <span className="text-[11px] font-medium text-emerald-400">
              ● {activeMatch?.meetupStatus || "matched"}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label="Gọi thoại"
            className="size-9 rounded-full border-[#1E3A6E] bg-[#071124] text-[#CBD5E1]"
          >
            <Phone className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label="Gọi video"
            className="size-9 rounded-full border-[#1E3A6E] bg-[#071124] text-[#CBD5E1]"
          >
            <Video className="size-4" />
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 p-4">
        <div className="flex flex-col gap-3">
          {!activeMatch ? (
            <p className="text-center text-xs text-[#94A3B8]">
              Chưa có match nào. Hãy swipe Like trên Discover.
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
                    <Avatar className="size-7 border border-[#38BDF8]/40">
                      <AvatarImage
                        src={msg.senderAvatar || partnerAvatar}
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
                      "max-w-[80%] rounded-2xl px-4 py-2.5 text-xs font-medium leading-relaxed",
                      mine
                        ? "yemata-cta text-[#F8FAFC]"
                        : "border border-[#1E3A6E] bg-[#0C1A36] text-[#F8FAFC]",
                    )}
                  >
                    {msg.msgType === "bill_split"
                      ? `💳 ${msg.content}`
                      : msg.content}
                  </div>
                </div>
                {mine ? (
                  <span className="text-[10px] text-[#38BDF8]">
                    {formatTime(msg.createdAt)}
                  </span>
                ) : null}
              </div>
            );
          })}

          <div className="my-2">
            <ChotKeoActionCard
              venueName={venueLabel}
              confirmedCount={
                activeMatch
                  ? `${Number(activeMatch.confirmedByA) + Number(activeMatch.confirmedByB)}/2 người đã xác nhận`
                  : "0/2"
              }
              confirmed={Boolean(
                activeMatch?.confirmedByA && activeMatch?.confirmedByB,
              )}
              onConfirm={() => toast.message("Đã chốt trên match venue")}
            />
          </div>
        </div>
      </ScrollArea>

      <div className="flex flex-col gap-2.5 border-t border-[#1E3A6E] p-3">
        <div className="flex flex-wrap gap-2">
          {QUICK_REPLIES.map((qr) => (
            <Button
              key={qr}
              type="button"
              size="sm"
              variant="outline"
              disabled={!activeMatch}
              onClick={() => sendMessage(qr)}
              className="yemata-glass h-8 rounded-full px-3 text-[11px] font-medium text-[#E2E8F0] hover:border-[#38BDF8]"
            >
              {qr}
            </Button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(draft);
          }}
          className="flex items-center gap-2"
        >
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label="Tạo VietQR"
            onClick={() => billMutation.mutate()}
            className="yemata-glass shrink-0 rounded-full text-[#F8FAFC]"
          >
            <Plus className="size-4" />
          </Button>
          <div className="relative flex-1">
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Nhắn tin..."
              disabled={!activeMatch}
              className="h-10 rounded-full border-[#1E3A6E] bg-[#071124] pr-9 text-xs text-[#F8FAFC] placeholder:text-[#64748B]"
            />
            <Smile className="absolute right-3 top-2.5 size-4 text-[#94A3B8]" />
          </div>
          <Button
            type="submit"
            size="icon"
            aria-label="Gửi tin nhắn"
            disabled={!activeMatch || sendMutation.isPending}
            className="yemata-cta shrink-0 rounded-full text-[#F8FAFC]"
          >
            <Send className="size-4" />
          </Button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-4 lg:px-6 lg:py-6">
      {invitesRow}
      <Tabs defaultValue="chat" className="lg:hidden">
        <TabsList className="mb-3 grid w-full grid-cols-2 border border-[#1E3A6E] bg-[#0C1A36]">
          <TabsTrigger value="chat">Chat & Chốt Kèo</TabsTrigger>
          <TabsTrigger value="bill">Chia tiền VietQR</TabsTrigger>
        </TabsList>
        <TabsContent value="chat">{chatPanel}</TabsContent>
        <TabsContent value="bill">{billPanel}</TabsContent>
      </Tabs>

      <div className="hidden lg:grid lg:grid-cols-12 lg:gap-5">
        <div className="yemata-glass flex flex-col gap-3 rounded-2xl p-4 lg:col-span-3">
          <Input
            placeholder="Tìm cuộc trò chuyện..."
            className="h-9 border-[#1E3A6E] bg-[#071124] text-xs"
          />
          <div className="flex flex-col gap-2">
            {matches.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">Chưa có cuộc chat</p>
            ) : null}
            {matches.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedMatchId(item.id)}
                className={cn(
                  "rounded-xl border p-3 text-left text-xs",
                  item.id === activeMatch?.id
                    ? "border-[#38BDF8]/50 bg-[#2563EB]/25 text-[#F8FAFC]"
                    : "border-[#1E3A6E] bg-[#071124]/60 text-[#94A3B8]",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold text-[#F8FAFC]">
                    {item.partner.displayName}
                  </div>
                  {(item.unreadCount ?? 0) > 0 ? (
                    <span className="min-w-4 rounded-full bg-[#38BDF8] px-1 text-center text-[10px] font-bold text-[#050D1E]">
                      {item.unreadCount}
                    </span>
                  ) : null}
                </div>
                <div className="mt-0.5 line-clamp-1 text-[11px]">
                  {item.lastMessage?.content ||
                    item.venue?.name ||
                    item.meetupStatus}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5">{chatPanel}</div>
        <div className="lg:col-span-4">{billPanel}</div>
      </div>
    </div>
  );
}
