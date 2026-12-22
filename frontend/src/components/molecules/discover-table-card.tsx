"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DEMO_MEDIA } from "@/lib/demo-media";
import {
  formatBillPolicy,
  formatDiscoverDistance,
  formatTimeSlotLabel,
  tableCoverForVibe,
} from "@/lib/discover-format";
import type { GroupTableListItem, TimeSlot } from "@/lib/api";

export function DiscoverTableCard({
  table,
  timeSlot,
  busy,
  onSkip,
  onJoin,
}: {
  table: GroupTableListItem;
  timeSlot: TimeSlot | "all";
  busy?: boolean;
  onSkip: () => void;
  onJoin: () => void;
}) {
  const photo = tableCoverForVibe(table.vibeCategory);
  const distance =
    table.distanceLabel?.replace(".", ",") ||
    formatDiscoverDistance(table.distanceMeters);
  const hostAvatar = table.host.avatarUrl || DEMO_MEDIA.avatars.minhAnh;

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-hidden rounded-[22px]">
        <img
          src={photo}
          alt={table.title}
          className="h-[248px] w-full object-cover"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <h2 className="text-[28px] leading-8 font-extrabold tracking-tight text-white">
          {table.title}
        </h2>
        <p className="text-[15px] text-[#C5D0DE]">
          {formatTimeSlotLabel(timeSlot === "all" ? "tonight" : timeSlot)} ·{" "}
          {distance} · Còn {table.remainingSlots} chỗ
        </p>
      </div>
      <div className="flex items-center gap-2.5">
        <Avatar className="size-8">
          <AvatarImage src={hostAvatar} alt={table.host.displayName} />
          <AvatarFallback className="bg-[#13223D] text-[10px] font-bold">
            {table.host.displayName.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <p className="text-[15px] text-white">
          {table.host.displayName}{" "}
          <span className="text-[#94A3B8]">· {formatBillPolicy(table.billPolicy)}</span>
        </p>
      </div>
      <div className="mt-1 flex items-center gap-3">
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={onSkip}
          className="h-12 min-w-[88px] rounded-2xl px-4 text-[16px] font-semibold text-white hover:bg-white/5 hover:text-white"
        >
          Bỏ qua
        </Button>
        <Button
          type="button"
          disabled={busy}
          onClick={onJoin}
          className="h-12 flex-1 rounded-2xl bg-[#2DD4EE] text-[16px] font-extrabold text-black hover:bg-[#38BDF8]"
        >
          Xin vào bàn
        </Button>
      </div>
    </div>
  );
}
