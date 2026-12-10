"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Bell, Heart, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  PrimaryGradientButton,
  YemataLogo,
} from "@/components/atoms";
import {
  MidpointVenueCard,
  type MidpointVenueItem,
} from "@/components/molecules";
import { DEMO_MEDIA } from "@/lib/demo-media";
import {
  ApiError,
  matchesApi,
  venuesApi,
  type VenueRecommendation,
} from "@/lib/api";
import { getCurrentPosition } from "@/lib/geo";
import { isFaceKycGateError } from "@/lib/kyc-messages";
import { readMatchResult } from "@/components/organisms/discovery-swipe-view";
import { useAuth } from "@/providers/auth-provider";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";

function mapVenueItems(list: VenueRecommendation[]): MidpointVenueItem[] {
  return list.map((v, i) => ({
    id: v.id,
    rank: i + 1,
    name: v.name,
    distanceLabel:
      typeof v.distanceMeters === "number"
        ? `${Math.round(v.distanceMeters)}m`
        : v.district || "Gần đây",
    rating: v.rating || 4.5,
    category: v.vibeCategory || "Quán gần bạn",
    image:
      i === 0
        ? DEMO_MEDIA.venues.biaCraft
        : i === 1
          ? DEMO_MEDIA.venues.ginHouse
          : DEMO_MEDIA.venues.pasteur,
  }));
}

export function MatchMidpointView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { ensureFaceKyc } = useFaceKycGate();
  const stored = React.useMemo(() => readMatchResult(), []);
  const matchId = searchParams.get("matchId") || stored?.matchId || "";
  const partnerName = stored?.partnerName || "đối phương";
  const storedVenues = stored?.venues ?? [];

  const nearbyQuery = useQuery({
    queryKey: ["venues", "nearby", "match-fallback"],
    enabled: storedVenues.length === 0,
    queryFn: async () => {
      const geo = await getCurrentPosition();
      return venuesApi.nearby({ lat: geo.lat, lng: geo.lng, radius: 3000 });
    },
  });

  const venues: MidpointVenueItem[] = React.useMemo(() => {
    if (storedVenues.length > 0) return mapVenueItems(storedVenues);
    const nearby = nearbyQuery.data?.venues ?? [];
    if (nearby.length > 0) return mapVenueItems(nearby);
    return [
      {
        id: "fallback",
        rank: 1,
        name: nearbyQuery.isLoading
          ? "Đang tìm quán gần bạn..."
          : "Chưa có gợi ý quán",
        distanceLabel: "-",
        rating: 0,
        category: "Hãy swipe lại để match",
        image: DEMO_MEDIA.venues.biaCraft,
      },
    ];
  }, [storedVenues, nearbyQuery.data, nearbyQuery.isLoading]);

  const [selectedId, setSelectedId] = React.useState("");
  const [confirming, setConfirming] = React.useState(false);

  React.useEffect(() => {
    if (!selectedId && venues[0]?.id) setSelectedId(venues[0].id);
  }, [venues, selectedId]);

  async function handleConfirm() {
    if (!matchId || !selectedId || selectedId === "fallback") {
      toast.error("Chưa có match/venue hợp lệ");
      return;
    }
    setConfirming(true);
    try {
      const ok = await ensureFaceKyc();
      if (!ok) return;

      const scheduledTime = new Date(
        Date.now() + 2 * 60 * 60 * 1000,
      ).toISOString();
      const payload = {
        venueId: selectedId,
        scheduledTime,
      };

      try {
        await matchesApi.confirmVenue(matchId, payload);
      } catch (error) {
        if (!isFaceKycGateError(error)) throw error;
        const retried = await ensureFaceKyc({
          force: true,
          message: error.message,
        });
        if (!retried) return;
        await matchesApi.confirmVenue(matchId, payload);
      }

      toast.success("Đã đề xuất quán & giờ hẹn");
      router.push(`/chat?matchId=${matchId}`);
    } catch (error) {
      if (isFaceKycGateError(error)) return;
      toast.error(
        error instanceof ApiError ? error.message : "Không chốt quán được",
      );
    } finally {
      setConfirming(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-5 px-4 py-5 lg:max-w-lg">
      <div className="flex w-full items-center justify-between lg:hidden">
        <YemataLogo size="sm" showIcon />
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label="Thông báo"
          className="relative text-[#F8FAFC]"
        >
          <Bell className="size-5" />
        </Button>
      </div>

      <div className="flex flex-col items-center gap-1.5 text-center">
        <h1 className="text-3xl font-black italic tracking-tight text-[#F8FAFC] drop-shadow-[0_0_20px_rgba(56,189,248,0.6)]">
          Kèo Khớp Rồi! 🍻
        </h1>
        <p className="text-sm text-[#CBD5E1]">
          Bạn và <strong className="text-[#F8FAFC]">{partnerName}</strong> đã
          match — chọn quán trung tâm nhé!
        </p>
      </div>

      <div className="relative flex w-full items-center justify-center py-3">
        <div className="pointer-events-none absolute h-28 w-72 rounded-full border border-[#38BDF8]/40 shadow-[0_0_32px_rgba(56,189,248,0.28)]" />
        <div className="relative z-10 flex items-center justify-center gap-4">
          <div className="flex flex-col items-center gap-2">
            <Avatar className="size-24 border-2 border-[#38BDF8] shadow-[0_0_28px_rgba(56,189,248,0.65)]">
              <AvatarImage
                src={DEMO_MEDIA.avatars.minhAnhFemale}
                alt={partnerName}
                className="object-cover"
              />
              <AvatarFallback className="bg-[#0F1D36] text-xl font-bold">
                {partnerName.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <span className="yemata-glass rounded-full px-4 py-0.5 text-xs font-bold text-[#F8FAFC]">
              {partnerName.split(",")[0]}
            </span>
          </div>

          <div className="flex size-10 items-center justify-center rounded-full bg-[#38BDF8]/25 text-[#38BDF8] shadow-[0_0_24px_rgba(56,189,248,0.85)]">
            <Heart className="size-5 fill-[#7DD3FC]" />
          </div>

          <div className="flex flex-col items-center gap-2">
            <Avatar className="size-24 border-2 border-[#38BDF8] shadow-[0_0_28px_rgba(37,99,235,0.65)]">
              <AvatarImage
                src={DEMO_MEDIA.avatars.quangHy}
                alt="Bạn"
                className="object-cover"
              />
              <AvatarFallback className="bg-[#0F1D36] text-xl font-bold">
                {(user?.displayName || "Bạn").slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <span className="yemata-glass rounded-full px-5 py-0.5 text-xs font-bold text-[#F8FAFC]">
              Bạn
            </span>
          </div>
        </div>
      </div>

      <div className="yemata-glass flex w-full flex-col gap-3 rounded-2xl p-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-sm font-extrabold text-[#F8FAFC]">
            📍 Top 3 Quán Trung Tâm
          </h2>
          <p className="text-[11px] text-[#94A3B8]">
            Gần nhau nhất, chill nhất, hợp nhất cho buổi hẹn của bạn!
          </p>
        </div>
        {venues.map((venue) => (
          <MidpointVenueCard
            key={venue.id}
            venue={venue}
            selected={selectedId === venue.id}
            onSelect={() => setSelectedId(venue.id)}
          />
        ))}
      </div>

      <div className="flex w-full flex-col items-center gap-3">
        <PrimaryGradientButton
          type="button"
          disabled={confirming}
          onClick={() => void handleConfirm()}
          className="yemata-cta h-12 w-full rounded-full text-sm font-bold"
        >
          <MessageCircle className="size-4" />
          <span>
            {confirming ? "Đang chốt quán..." : "Nhắn tin & Chốt kèo ngay"}
          </span>
        </PrimaryGradientButton>
        <button
          type="button"
          onClick={() => router.push("/discover")}
          className="text-xs font-semibold text-[#38BDF8] underline"
        >
          Tiếp tục khám phá &gt;
        </button>
      </div>
    </div>
  );
}
