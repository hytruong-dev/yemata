"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { tableCoverForVibe, tonightAt1900Iso } from "@/lib/discover-format";
import { readMatchResult } from "@/lib/match-storage";
import {
  ApiError,
  matchesApi,
  venuesApi,
  type VenueRecommendation,
} from "@/lib/api";
import { getCurrentPosition } from "@/lib/geo";
import { isFaceKycGateError } from "@/lib/kyc-messages";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";

export function ChooseVenueView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { ensureFaceKyc } = useFaceKycGate();
  const stored = React.useMemo(() => readMatchResult(), []);
  const matchId = searchParams.get("matchId") || stored?.matchId || "";
  const storedVenues = stored?.venues ?? [];

  const nearbyQuery = useQuery({
    queryKey: ["venues", "nearby", "choose-venue"],
    enabled: storedVenues.length === 0,
    queryFn: async () => {
      const geo = await getCurrentPosition();
      return venuesApi.nearby({ lat: geo.lat, lng: geo.lng, radius: 3000 });
    },
  });

  const venues: VenueRecommendation[] =
    storedVenues.length > 0 ? storedVenues : nearbyQuery.data?.venues ?? [];

  const [selectedId, setSelectedId] = React.useState("");
  const [confirming, setConfirming] = React.useState(false);

  React.useEffect(() => {
    if (!selectedId && venues[0]?.id) setSelectedId(venues[0].id);
  }, [selectedId, venues]);

  async function handleConfirm() {
    if (!matchId || !selectedId) {
      toast.error("Chưa có match hoặc quán hợp lệ");
      return;
    }
    setConfirming(true);
    try {
      const ok = await ensureFaceKyc();
      if (!ok) return;
      const payload = {
        venueId: selectedId,
        scheduledTime: tonightAt1900Iso(),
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
      toast.success("Đã gửi đề xuất quán");
      router.push(`/chat?matchId=${matchId}`);
    } catch (error) {
      if (isFaceKycGateError(error)) return;
      toast.error(
        error instanceof ApiError ? error.message : "Không gửi được đề xuất",
      );
    } finally {
      setConfirming(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-[#050B18] px-5 pt-5 text-white">
      <button
        type="button"
        aria-label="Quay lại"
        onClick={() =>
          router.push(matchId ? `/chat?matchId=${matchId}&connected=1` : "/chat")
        }
        className="flex size-11 items-center justify-start text-white"
      >
        <ArrowLeft className="size-6" />
      </button>
      <p className="mt-1 text-[28px] font-black tracking-tight">YÊMATA</p>
      <h1 className="mt-4 text-[34px] font-black tracking-tight">Chọn quán</h1>

      <RadioGroup
        value={selectedId}
        onValueChange={setSelectedId}
        className="mt-6 gap-5"
      >
        {venues.length === 0 ? (
          <p className="text-sm text-[#94A3B8]">
            {nearbyQuery.isLoading ? "Đang tìm quán gần bạn..." : "Chưa có gợi ý quán"}
          </p>
        ) : null}
        {venues.map((venue) => (
          <label
            key={venue.id}
            className="flex cursor-pointer items-center gap-3"
          >
            <img
              src={tableCoverForVibe(venue.vibeCategory) || DEMO_MEDIA.venues.biaCraft}
              alt=""
              className="size-16 rounded-xl object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[18px] font-bold">{venue.name}</p>
              <p className="mt-1 flex items-center gap-1 text-[14px] text-[#C5D0DE]">
                <Star className="size-3.5 fill-[#2DD4EE] text-[#2DD4EE]" />
                {(venue.rating || 4.5).toFixed(1).replace(".", ",")}
              </p>
            </div>
            <RadioGroupItem
              value={venue.id}
              className="size-5 border-[#2DD4EE] data-checked:border-[#2DD4EE] data-checked:bg-transparent"
            />
          </label>
        ))}
      </RadioGroup>

      <div className="mt-8 flex items-center justify-between text-[18px] font-semibold">
        <span>Hôm nay</span>
        <span>19:00</span>
      </div>

      <Button
        type="button"
        disabled={confirming || !selectedId}
        onClick={() => void handleConfirm()}
        className="mt-6 mb-8 h-12 w-full rounded-2xl bg-[#2DD4EE] text-[16px] font-extrabold text-black hover:bg-[#38BDF8]"
      >
        {confirming ? "Đang gửi..." : "Gửi đề xuất"}
      </Button>
    </div>
  );
}
