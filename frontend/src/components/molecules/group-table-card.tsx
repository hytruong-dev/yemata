import { Clock, MapPin, Users, Wine } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { KycBadge } from "@/components/atoms";
import { cn } from "@/lib/utils";

export interface GroupTableItem {
  id: string;
  venueName: string;
  openSlotsLabel: string;
  hostName: string;
  hostTrust: number;
  timeLabel: string;
  splitRule: string;
  drinkTag: string;
  memberInitials: string[];
  extraCount?: number;
  bannerTitle: string;
  bannerImage?: string;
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
        "cursor-pointer overflow-hidden rounded-2xl transition-all",
        selected
          ? "border-[#38BDF8]/70 bg-[#0F1D36] shadow-[0_0_30px_rgba(56,189,248,0.28)]"
          : "border-[#1E3A5F] bg-[#0F1D36]/90 shadow-[0_0_20px_rgba(37,99,235,0.18)] hover:border-[#38BDF8]/50",
      )}
    >
      {/* Real Venue Night Photo Banner */}
      <div className="relative flex h-28 items-end justify-between overflow-hidden p-3.5">
        <img
          src={table.bannerImage ?? "/assets/venues/venue-biacraft.png"}
          alt={table.venueName}
          className="absolute inset-0 size-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#071124]/90 via-[#071124]/40 to-transparent" />
        <div className="relative z-10 text-lg font-extrabold tracking-wide text-[#F8FAFC] drop-shadow">
          {table.bannerTitle}
        </div>
        <Badge className="relative z-10 border border-[#38BDF8]/50 bg-[#071124]/90 text-xs font-semibold text-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.35)]">
          <Users className="size-3.5" />
          <span>{table.openSlotsLabel}</span>
        </Badge>
      </div>

      <CardContent className="flex flex-col gap-3 p-4">
        <h3 className="text-base font-bold text-[#F8FAFC]">{table.venueName}</h3>

        <div className="flex flex-wrap items-center gap-2 text-xs text-[#CBD5E1]">
          <Avatar className="size-6 border border-[#38BDF8]/40">
            <AvatarImage src="/assets/avatars/user-minh-anh.png" alt={table.hostName} className="object-cover" />
            <AvatarFallback className="bg-[#1E3A5F] text-[10px] font-bold text-[#F8FAFC]">
              {table.memberInitials[0]}
            </AvatarFallback>
          </Avatar>
          <span>Host: {table.hostName}</span>
          <KycBadge label="KYC ✓" />
          <span className="font-semibold text-[#F8FAFC]">
            • {table.hostTrust.toFixed(1)}★
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[#94A3B8]">
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5 text-[#38BDF8]" />
            {table.timeLabel}
          </span>
          <span>|</span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5 text-[#38BDF8]" />
            {table.splitRule}
          </span>
          <span>|</span>
          <span className="inline-flex items-center gap-1">
            <Wine className="size-3.5 text-[#38BDF8]" />
            {table.drinkTag}
          </span>
        </div>

        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center -space-x-2">
            {table.memberInitials.map((initials, idx) => (
              <Avatar key={idx} className="size-8 border-2 border-[#0F1D36]">
                <AvatarImage
                  src={idx % 2 === 0 ? "/assets/avatars/user-minh-anh.png" : "/assets/avatars/user-thao-vy.png"}
                  alt={initials}
                  className="object-cover"
                />
                <AvatarFallback className="bg-[#1E3A5F] text-xs font-semibold text-[#F8FAFC]">
                  {initials}
                </AvatarFallback>
              </Avatar>
            ))}
            {table.extraCount ? (
              <span className="flex size-8 items-center justify-center rounded-full border-2 border-[#0F1D36] bg-[#13223D] text-xs font-bold text-[#F8FAFC]">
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
              className="h-9 rounded-full border border-[#38BDF8]/50 bg-gradient-to-r from-[#2563EB] to-[#38BDF8] px-4 text-xs font-semibold text-[#F8FAFC] shadow-[0_0_20px_rgba(56,189,248,0.4)]"
            >
              <Users className="size-3.5" />
              <span>Xin nhập bàn</span>
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9 rounded-full border-[#1E3A5F] bg-[#071124] px-4 text-xs text-[#94A3B8]"
            >
              <Clock className="size-3.5" />
              <span>Chờ duyệt</span>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
