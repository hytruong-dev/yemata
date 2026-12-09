import { Clock, MapPin, Users, Wine } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface GroupTableItem {
  id: string;
  venueName: string;
  openSlotsLabel: string;
  hostName: string;
  hostAvatar: string;
  hostTrust: number;
  timeLabel: string;
  splitRule: string;
  drinkTag: string;
  memberAvatars: string[];
  memberInitials: string[];
  extraCount?: number;
  bannerTitle: string;
  bannerImage: string;
  status: "open" | "pending";
}

export function GroupTableCard({
  table,
  selected = false,
  onSelect,
  onJoin,
}: {
  table: GroupTableItem;
  selected?: boolean;
  onSelect?: () => void;
  onJoin?: () => void;
}) {
  return (
    <Card
      onClick={onSelect}
      className={cn(
        "cursor-pointer overflow-hidden rounded-2xl border-0 transition-all",
        selected ? "yemata-neon-card" : "yemata-glass",
      )}
    >
      {/* Real Venue Banner matching 04-mobile-group-tables.png */}
      <div className="relative h-28 w-full overflow-hidden">
        <img
          src={table.bannerImage}
          alt={table.venueName}
          className="size-full object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C1A36] via-[#071124]/30 to-transparent" />
        <div className="absolute bottom-2 left-3.5 text-lg font-black tracking-wide text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
          {table.bannerTitle}
        </div>
        <Badge className="absolute right-3 top-3 rounded-full border border-[#38BDF8]/50 bg-[#0EA5E9]/90 px-3 py-1 text-xs font-bold text-[#050D1E] shadow-[0_0_14px_rgba(56,189,248,0.5)]">
          <Users className="size-3.5" />
          <span>{table.openSlotsLabel}</span>
        </Badge>
      </div>

      <CardContent className="flex flex-col gap-3 p-4">
        <h3 className="text-lg font-extrabold text-[#F8FAFC]">
          {table.venueName}
        </h3>

        <div className="flex flex-wrap items-center gap-2 text-xs text-[#E2E8F0]">
          <Avatar className="size-7 border border-[#38BDF8]/40">
            <AvatarImage src={table.hostAvatar} alt={table.hostName} className="object-cover" />
            <AvatarFallback className="bg-[#1E3A5F] text-[10px] font-bold">
              {table.memberInitials[0]}
            </AvatarFallback>
          </Avatar>
          <span>Host: {table.hostName}</span>
          <span>• KYC</span>
          <span className="inline-flex size-4 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-bold text-white">
            ✓
          </span>
          <span className="font-bold text-[#F8FAFC]">
            • {table.hostTrust.toFixed(1)}
            <span className="text-amber-400">★</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#CBD5E1]">
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5 text-[#38BDF8]" />
            {table.timeLabel}
          </span>
          <span className="text-[#1E3A6E]">|</span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5 text-[#38BDF8]" />
            {table.splitRule}
          </span>
          <span className="text-[#1E3A6E]">|</span>
          <span className="inline-flex items-center gap-1">
            <Wine className="size-3.5 text-[#38BDF8]" />
            {table.drinkTag}
          </span>
        </div>

        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center -space-x-2">
            {table.memberAvatars.map((src, idx) => (
              <Avatar key={idx} className="size-9 border-2 border-[#0C1A36]">
                <AvatarImage src={src} alt="Member" className="object-cover" />
                <AvatarFallback className="bg-[#1E3A5F] text-xs font-semibold text-[#F8FAFC]">
                  {table.memberInitials[idx]}
                </AvatarFallback>
              </Avatar>
            ))}
            {table.extraCount ? (
              <span className="flex size-9 items-center justify-center rounded-full border-2 border-[#0C1A36] bg-[#13284D] text-xs font-extrabold text-[#F8FAFC]">
                +{table.extraCount}
              </span>
            ) : null}
          </div>

          {table.status === "open" ? (
            <Button
              type="button"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onJoin?.();
              }}
              className="yemata-cta h-10 rounded-full px-5 text-xs font-bold text-[#F8FAFC]"
            >
              <Users className="size-4" />
              <span>Xin nhập bàn</span>
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="yemata-glass h-10 rounded-full px-5 text-xs font-semibold text-[#CBD5E1]"
            >
              <Clock className="size-4 text-[#38BDF8]" />
              <span>Chờ duyệt</span>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
