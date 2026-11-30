"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Phone, Plus, Send, Smile, Video } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { cn } from "@/lib/utils";

const QUICK_REPLIES = ["🚀 Tới liền!", "🚗 Đang kẹt xe", "🍕 Gọi món trước đi"];

const PAYMENT_MEMBERS = [
  { name: "Tuấn Anh (Chủ kèo)", initials: "TA", status: "👑 Chủ bàn", tone: "blue" },
  { name: "Minh Anh", initials: "MA", status: "✓ Đã chuyển", tone: "emerald" },
  { name: "Quang Hy (Bạn)", initials: "QH", status: "Tôi đã chuyển", tone: "action" },
  { name: "Linh Chi", initials: "LC", status: "🕒 Chờ chuyển", tone: "amber" },
];

export function ChatVietQrView() {
  const [messages, setMessages] = React.useState([
    {
      id: "1",
      sender: "Minh Anh",
      text: "Tối nay 21:30 ghé BiaCraft nha!",
      mine: false,
      time: "21:10",
    },
    {
      id: "2",
      sender: "Bạn",
      text: "Ok luôn, mình qua liền!",
      mine: true,
      time: "21:11 ✓✓",
    },
  ]);
  const [draft, setDraft] = React.useState("");
  const [chotKeoConfirmed, setChotKeoConfirmed] = React.useState(true);
  const [myPaid, setMyPaid] = React.useState(false);

  const sendMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setMessages((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        sender: "Bạn",
        text: trimmed,
        mine: true,
        time: "Vừa xong ✓",
      },
    ]);
    setDraft("");
  };

  const billPanel = (
    <div className="flex flex-col gap-4">
      <VietQrPaymentCard />
      <div className="flex flex-col gap-2 rounded-2xl border border-[#1E3A5F] bg-[#0F1D36] p-4">
        <span className="text-xs font-bold text-[#F8FAFC]">
          👥 Trạng thái ({myPaid ? "3/4" : "2/4"})
        </span>
        {PAYMENT_MEMBERS.map((member) => {
          const isMe = member.tone === "action";
          return (
            <div
              key={member.name}
              className="flex items-center justify-between gap-2 py-1.5 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <Avatar className="size-8">
                  <AvatarFallback className="bg-[#13223D] text-[10px] font-bold text-[#F8FAFC]">
                    {member.initials}
                  </AvatarFallback>
                </Avatar>
                <span className="font-medium text-[#F8FAFC]">{member.name}</span>
              </div>

              {isMe && !myPaid ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setMyPaid(true)}
                  className="h-7 rounded-full bg-[#2563EB] px-3 text-[11px] text-[#F8FAFC]"
                >
                  Tôi đã chuyển
                </Button>
              ) : (
                <Badge
                  className={cn(
                    "rounded-full text-[11px]",
                    member.tone === "emerald" || (isMe && myPaid)
                      ? "bg-emerald-500/20 text-emerald-300"
                      : member.tone === "amber"
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-[#2563EB]/30 text-[#38BDF8]",
                  )}
                >
                  {isMe && myPaid ? "✓ Đã chuyển" : member.status}
                </Badge>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  const chatPanel = (
    <div className="flex h-[calc(100vh-11rem)] flex-col rounded-2xl border border-[#1E3A5F] bg-[#0F1D36]/40 lg:h-[calc(100vh-4rem)]">
      {/* Chat Header matching 05-mobile-chat-chot-keo.png */}
      <div className="flex items-center justify-between border-b border-[#1E3A5F] px-3 py-3">
        <div className="flex items-center gap-2.5">
          <Link
            href="/discover"
            aria-label="Quay lại"
            className="text-[#F8FAFC] lg:hidden"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <Avatar className="size-9 border border-[#38BDF8]/50">
            <AvatarFallback className="bg-[#13223D] text-xs font-bold text-[#F8FAFC]">
              MA
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[#F8FAFC]">Minh Anh</span>
              <KycBadge label="KYC ✓" />
            </div>
            <span className="text-[11px] text-emerald-400">
              ● Đang Lên Đèn • Trực tuyến
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Gọi thoại"
            className="size-8 rounded-full text-[#CBD5E1]"
          >
            <Phone className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Gọi video"
            className="size-8 rounded-full text-[#CBD5E1]"
          >
            <Video className="size-4" />
          </Button>
        </div>
      </div>

      {/* Messages + Chốt Kèo Card */}
      <ScrollArea className="flex-1 p-4">
        <div className="flex flex-col gap-3">
          <div className="mx-auto rounded-full bg-[#0F1D36] px-3 py-0.5 text-[10px] text-[#94A3B8]">
            21:10
          </div>
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex flex-col gap-1",
                msg.mine ? "items-end" : "items-start",
              )}
            >
              <div
                className={cn(
                  "max-w-[80%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed",
                  msg.mine
                    ? "bg-gradient-to-r from-[#2563EB] to-[#3B82F6] text-[#F8FAFC]"
                    : "border border-[#1E3A5F] bg-[#0F1D36] text-[#F8FAFC]",
                )}
              >
                {msg.text}
              </div>
              {msg.mine && (
                <span className="text-[10px] text-[#38BDF8]">{msg.time}</span>
              )}
            </div>
          ))}

          <div className="my-2">
            <ChotKeoActionCard
              confirmed={chotKeoConfirmed}
              onConfirm={() => setChotKeoConfirmed(true)}
            />
          </div>
        </div>
      </ScrollArea>

      {/* Quick Replies + Input */}
      <div className="flex flex-col gap-2.5 border-t border-[#1E3A5F] p-3">
        <div className="flex flex-wrap gap-2">
          {QUICK_REPLIES.map((qr) => (
            <Button
              key={qr}
              type="button"
              size="sm"
              variant="outline"
              onClick={() => sendMessage(qr)}
              className="h-7 rounded-full border-[#1E3A5F] bg-[#071124] px-3 text-[11px] text-[#CBD5E1] hover:border-[#38BDF8]"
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
            aria-label="Mở tiện ích"
            className="shrink-0 rounded-full border-[#1E3A5F] bg-[#071124] text-[#F8FAFC]"
          >
            <Plus className="size-4" />
          </Button>
          <div className="relative flex-1">
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Nhắn tin..."
              className="h-10 rounded-full border-[#1E3A5F] bg-[#071124] pr-9 text-xs text-[#F8FAFC] placeholder:text-[#64748B]"
            />
            <Smile className="absolute right-3 top-2.5 size-4 text-[#94A3B8]" />
          </div>
          <Button
            type="submit"
            size="icon"
            aria-label="Gửi tin nhắn"
            className="shrink-0 rounded-full bg-[#2563EB] text-[#F8FAFC]"
          >
            <Send className="size-4" />
          </Button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-4 lg:px-6 lg:py-6">
      <Tabs defaultValue="chat" className="lg:hidden">
        <TabsList className="mb-3 grid w-full grid-cols-2 border border-[#1E3A5F] bg-[#0F1D36]">
          <TabsTrigger value="chat">Chat & Chốt Kèo</TabsTrigger>
          <TabsTrigger value="bill">Chia tiền VietQR</TabsTrigger>
        </TabsList>
        <TabsContent value="chat">{chatPanel}</TabsContent>
        <TabsContent value="bill">{billPanel}</TabsContent>
      </Tabs>

      <div className="hidden lg:grid lg:grid-cols-12 lg:gap-5">
        <div className="flex flex-col gap-3 rounded-2xl border border-[#1E3A5F] bg-[#0F1D36]/60 p-4 lg:col-span-3">
          <Input
            placeholder="Tìm cuộc trò chuyện..."
            className="h-9 border-[#1E3A5F] bg-[#071124] text-xs"
          />
          <div className="flex flex-col gap-2">
            {[
              { name: "Nhóm BiaCraft Thảo Điền", sub: "4 người • Chốt kèo ✓", active: true },
              { name: "Minh Anh • KYC ✓", sub: "Đang Lên Đèn", active: false },
              { name: "Tuấn Anh", sub: "Đang trên đường tới", active: false },
            ].map((item) => (
              <div
                key={item.name}
                className={cn(
                  "rounded-xl border p-3 text-xs",
                  item.active
                    ? "border-[#38BDF8]/50 bg-[#2563EB]/25 text-[#F8FAFC]"
                    : "border-[#1E3A5F] bg-[#071124]/60 text-[#94A3B8]",
                )}
              >
                <div className="font-bold text-[#F8FAFC]">{item.name}</div>
                <div className="mt-0.5 text-[11px]">{item.sub}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5">{chatPanel}</div>
        <div className="lg:col-span-4">{billPanel}</div>
      </div>
    </div>
  );
}
