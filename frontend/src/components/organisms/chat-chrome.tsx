"use client";

import { Send } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { cn } from "@/lib/utils";
import { useHideTableNav } from "@/components/organisms/tables-chrome";

export { useHideTableNav as useHideChatNav };

export function ChatComposer({
  draft,
  onDraftChange,
  onSend,
  disabled,
  sending,
}: {
  draft: string;
  onDraftChange: (value: string) => void;
  onSend: () => void;
  disabled?: boolean;
  sending?: boolean;
}) {
  return (
    <form
      className="flex items-center gap-2 rounded-[22px] bg-[#122033] px-4 py-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSend();
      }}
    >
      <Input
        value={draft}
        onChange={(event) => onDraftChange(event.target.value)}
        placeholder="Nhắn tin"
        disabled={disabled}
        className="h-11 border-0 bg-transparent px-0 text-[15px] text-white shadow-none placeholder:text-[#94A3B8] focus-visible:ring-0"
      />
      <Button
        type="submit"
        size="icon"
        aria-label="Gửi tin nhắn"
        disabled={disabled || sending}
        className="size-10 shrink-0 rounded-xl bg-[#2DD4EE] text-black hover:bg-[#2DD4EE]/90"
      >
        <Send className="size-4" />
      </Button>
    </form>
  );
}

export function ChatBubble({
  mine,
  content,
  avatarUrl,
  senderName,
}: {
  mine: boolean;
  content: string;
  avatarUrl?: string | null;
  senderName?: string;
}) {
  return (
    <div className={cn("flex items-end gap-2", mine ? "justify-end" : "justify-start")}>
      {!mine ? (
        <Avatar className="size-8">
          <AvatarImage
            src={avatarUrl || DEMO_MEDIA.avatars.minhAnh}
            alt={senderName || ""}
            className="object-cover"
          />
          <AvatarFallback className="bg-[#13223D] text-[10px] font-bold">
            {(senderName || "?").slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
      ) : null}
      <div
        className={cn(
          "max-w-[78%] rounded-[20px] px-4 py-2.5 text-[15px] font-medium leading-snug",
          mine ? "bg-[#2DD4EE] text-black" : "bg-[#152033] text-white",
        )}
      >
        {content}
      </div>
    </div>
  );
}
