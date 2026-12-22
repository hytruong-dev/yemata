"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DEMO_MEDIA } from "@/lib/demo-media";
import {
  formatBillPolicy,
  formatDiscoverDistance,
  formatTimeSlotLabel,
  pairCardTitle,
} from "@/lib/discover-format";
import type { DiscoveryCandidate } from "@/lib/api";

export function DiscoverPairCard({
  candidate,
  busy,
  onSkip,
  onInvite,
}: {
  candidate: DiscoveryCandidate;
  busy?: boolean;
  onSkip: () => void;
  onInvite: () => void;
}) {
  const photo =
    candidate.photos?.[0] ||
    candidate.avatarUrl ||
    DEMO_MEDIA.avatars.minhAnh;
  const title = pairCardTitle(candidate);
  const district = candidate.districtName || "Gần bạn";

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-hidden rounded-[22px]">
        <img
          src={photo}
          alt={candidate.displayName}
          className="h-[248px] w-full object-cover object-center"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <h2 className="text-[28px] leading-8 font-extrabold tracking-tight text-white">
          {title}
        </h2>
        <p className="text-[15px] text-[#C5D0DE]">
          {formatTimeSlotLabel(candidate.timeSlot)} ·{" "}
          {formatDiscoverDistance(candidate.distanceMeters)} · {district}
        </p>
      </div>
      <div className="flex items-center gap-2.5">
        <Avatar className="size-8">
          <AvatarImage
            src={candidate.avatarUrl || photo}
            alt={candidate.displayName}
          />
          <AvatarFallback className="bg-[#13223D] text-[10px] font-bold">
            {candidate.displayName.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <p className="text-[15px] text-white">
          {candidate.displayName}{" "}
          <span className="text-[#94A3B8]">
            · {formatBillPolicy(candidate.billPolicy)}
          </span>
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
          onClick={onInvite}
          className="h-12 flex-1 rounded-2xl bg-[#2DD4EE] text-[16px] font-extrabold text-black hover:bg-[#38BDF8]"
        >
          Gửi lời mời
        </Button>
      </div>
    </div>
  );
}
