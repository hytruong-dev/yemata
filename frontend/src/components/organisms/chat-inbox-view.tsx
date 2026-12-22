"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { tableCoverForVibe } from "@/lib/discover-format";
import { chatApi, swipesApi, type ConversationInboxItem } from "@/lib/api";
import type { VibeCategory } from "@/lib/api/types";

function conversationHref(item: ConversationInboxItem) {
  return item.roomType === "table"
    ? `/chat?tableId=${item.roomId}`
    : `/chat?matchId=${item.roomId}`;
}

function conversationPhoto(item: ConversationInboxItem) {
  if (item.roomType === "table") {
    return tableCoverForVibe((item.vibeCategory as VibeCategory) || null);
  }
  return item.avatarUrl || DEMO_MEDIA.avatars.minhAnh;
}

export function ChatInboxView() {
  const router = useRouter();
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");

  const conversationsQuery = useQuery({
    queryKey: ["conversations", "inbox"],
    queryFn: () => chatApi.listConversations(),
  });

  const incomingQuery = useQuery({
    queryKey: ["swipes", "incoming"],
    queryFn: () => swipesApi.incoming(),
  });

  const inviteCount =
    incomingQuery.data?.totalCount ?? incomingQuery.data?.invites.length ?? 0;
  const conversations = conversationsQuery.data ?? [];
  const needle = query.trim().toLowerCase();
  const visible = needle
    ? conversations.filter((item) => {
        const hay = `${item.title} ${item.lastMessagePreview ?? ""}`.toLowerCase();
        return hay.includes(needle);
      })
    : conversations;

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col px-5 pb-8 pt-7">
      <p className="text-[15px] font-medium tracking-wide text-white">YÊMATA</p>
      <div className="mt-6 flex items-center justify-between gap-3">
        <h1 className="text-[40px] font-extrabold leading-none tracking-tight text-white">
          Tin nhắn
        </h1>
        <button
          type="button"
          aria-label="Tìm cuộc trò chuyện"
          onClick={() => setSearchOpen((open) => !open)}
          className="flex size-11 items-center justify-center text-white"
        >
          <Search className="size-6" />
        </button>
      </div>

      {searchOpen ? (
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Tìm theo tên hoặc tin nhắn"
          className="mt-4 h-11 rounded-2xl border-white/10 bg-[#0B1628] text-sm text-white placeholder:text-[#64748B]"
        />
      ) : null}

      <Link
        href="/invites"
        className="mt-6 flex items-center justify-between py-2 text-white"
      >
        <span className="text-[18px] font-medium">
          Lời mời{" "}
          <span className="font-bold text-[#2DD4EE]">{inviteCount}</span>
        </span>
        <span className="text-[22px] leading-none text-[#94A3B8]">›</span>
      </Link>

      <div className="mt-4 flex flex-col gap-5">
        {conversationsQuery.isLoading ? (
          <p className="text-sm text-[#94A3B8]">Đang tải tin nhắn...</p>
        ) : null}
        {conversationsQuery.isError ? (
          <p className="text-sm text-[#94A3B8]">Không tải được hộp thư.</p>
        ) : null}
        {!conversationsQuery.isLoading && visible.length === 0 ? (
          <p className="text-sm text-[#94A3B8]">
            {needle ? "Không tìm thấy cuộc trò chuyện." : "Chưa có cuộc trò chuyện."}
          </p>
        ) : null}

        {visible.map((item) => (
          <button
            key={`${item.roomType}-${item.roomId}`}
            type="button"
            onClick={() => router.push(conversationHref(item))}
            className="flex items-center gap-3 text-left"
          >
            {item.roomType === "table" ? (
              <img
                src={conversationPhoto(item)}
                alt=""
                className="size-14 shrink-0 rounded-full object-cover"
              />
            ) : (
              <Avatar className="size-14">
                <AvatarImage
                  src={conversationPhoto(item)}
                  alt={item.title}
                  className="object-cover"
                />
                <AvatarFallback className="bg-[#13223D] text-xs font-bold">
                  {item.title.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[18px] font-bold text-white">
                {item.title}
              </span>
              <span className="mt-0.5 block truncate text-[14px] text-[#94A3B8]">
                {item.lastMessagePreview || "Chưa có tin nhắn"}
              </span>
            </span>
            {item.unreadCount > 0 ? (
              <span
                className="size-2.5 shrink-0 rounded-full bg-[#2DD4EE]"
                aria-label="Chưa đọc"
              />
            ) : (
              <span className="size-2.5 shrink-0" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
