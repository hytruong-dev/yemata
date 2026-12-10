"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, SlidersHorizontal, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  KycBadge,
  TrustScoreBadge,
  YemataLogo,
} from "@/components/atoms";
import { SwipeActionControls } from "@/components/molecules";
import { DEMO_MEDIA } from "@/lib/demo-media";
import {
  API_ERROR_CODES,
  ApiError,
  discoveryApi,
  swipesApi,
  type DiscoveryCandidate,
  type SwipeAction,
  type VenueRecommendation,
} from "@/lib/api";
import { isFaceKycGateError } from "@/lib/kyc-messages";
import { useLiveSession } from "@/hooks/use-live-session";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";
import { GeoRadarPanel } from "./geo-radar-panel";

const MATCH_STORAGE_KEY = "yemata.lastMatch";

export function persistMatchResult(payload: {
  matchId: string;
  venues: VenueRecommendation[];
  partnerName?: string;
}) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(MATCH_STORAGE_KEY, JSON.stringify(payload));
}

export function readMatchResult() {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(MATCH_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as {
      matchId: string;
      venues: VenueRecommendation[];
      partnerName?: string;
    };
  } catch {
    return null;
  }
}

function toCard(candidate: DiscoveryCandidate) {
  return {
    userId: candidate.userId,
    name: `${candidate.displayName}, ${candidate.age}`,
    distance:
      candidate.distanceMeters >= 1000
        ? `${(candidate.distanceMeters / 1000).toFixed(1)}km`
        : `${Math.round(candidate.distanceMeters)}m`,
    compatibility: `${Math.min(99, Math.max(70, candidate.trustScore))}% Hợp Gu`,
    trust: candidate.trustScore,
    drink: candidate.favDrinks?.[0] || candidate.vibeCategory,
    tolerance: candidate.drinkingCapacity || "moderate",
    bio: candidate.statusQuote || candidate.jobTitle || "Đang Lên Đèn gần bạn",
    photo:
      candidate.avatarUrl ||
      candidate.photos?.[0] ||
      DEMO_MEDIA.avatars.minhAnh,
    isKycVerified: candidate.isKycVerified,
    districtName: candidate.districtName,
    isVerifiedTonight: Boolean(candidate.isVerifiedTonight),
    liveBadgeLabel:
      candidate.liveBadgeLabel ||
      (candidate.isVerifiedTonight ? "Vừa xác thực tối nay ✓" : null),
  };
}

export function DiscoverySwipeView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const live = useLiveSession();
  const { ensureFaceKyc } = useFaceKycGate();
  const [index, setIndex] = React.useState(0);
  const [canRewind, setCanRewind] = React.useState(false);

  const liveReady = !live.query.isLoading;
  const needsLenDen = liveReady && !live.isActive;

  const feedQuery = useQuery({
    queryKey: ["discovery", "feed"],
    queryFn: () => discoveryApi.feed({ limit: 20 }),
    enabled: liveReady && live.isActive,
    retry: false,
  });

  const candidates = feedQuery.data?.candidates ?? [];
  const currentCandidate = candidates[index];
  const current = currentCandidate ? toCard(currentCandidate) : null;

  const swipeMutation = useMutation({
    mutationFn: async (input: { targetId: string; action: SwipeAction }) => {
      try {
        return await swipesApi.create(input);
      } catch (error) {
        if (!isFaceKycGateError(error)) throw error;
        const ok = await ensureFaceKyc({
          force: true,
          message: error.message,
        });
        if (!ok) throw error;
        return swipesApi.create(input);
      }
    },
    onSuccess: (result, vars) => {
      if (result.isMatch && result.matchId) {
        persistMatchResult({
          matchId: result.matchId,
          venues: result.midpointVenues || [],
          partnerName: current?.name,
        });
        toast.success("Match rồi! Chọn quán trung tâm nào.");
        router.push(`/match?matchId=${result.matchId}`);
        return;
      }
      if (vars.action === "pass") {
        setCanRewind(true);
        toast.message("Đã bỏ qua");
      } else {
        toast.message("Đã thích — chờ đối phương phản hồi");
      }
      setIndex((i) => i + 1);
      void queryClient.invalidateQueries({ queryKey: ["discovery", "feed"] });
    },
    onError: (error) => {
      if (isFaceKycGateError(error)) return;
      if (
        error instanceof ApiError &&
        error.code === API_ERROR_CODES.LIVE_SESSION_REQUIRED_FOR_DISCOVERY
      ) {
        toast.error("Hãy bật Lên Đèn trước khi khám phá");
        router.push("/lenden");
        return;
      }
      toast.error(
        error instanceof ApiError ? error.message : "Swipe thất bại",
      );
    },
  });

  const rewindMutation = useMutation({
    mutationFn: async () => {
      try {
        return await swipesApi.rewind();
      } catch (error) {
        if (!isFaceKycGateError(error)) throw error;
        const ok = await ensureFaceKyc({
          force: true,
          message: error.message,
        });
        if (!ok) throw error;
        return swipesApi.rewind();
      }
    },
    onSuccess: () => {
      toast.success("Đã rewind lượt pass gần nhất");
      setCanRewind(false);
      setIndex(0);
      void queryClient.invalidateQueries({ queryKey: ["discovery", "feed"] });
    },
    onError: (error) => {
      if (isFaceKycGateError(error)) return;
      toast.error(
        error instanceof ApiError ? error.message : "Không rewind được",
      );
    },
  });

  const actionsBusy = swipeMutation.isPending || rewindMutation.isPending;

  function act(action: SwipeAction) {
    if (!currentCandidate || actionsBusy) return;
    if (!live.isActive) {
      toast.error("Hãy bật Lên Đèn trước khi khám phá");
      router.push("/lenden");
      return;
    }
    swipeMutation.mutate({
      targetId: currentCandidate.userId,
      action,
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-5 lg:px-8">
      <div className="flex items-center justify-between gap-3">
        <div className="lg:hidden">
          <YemataLogo size="sm" showIcon />
        </div>
        <h1 className="hidden text-2xl font-bold text-[#F8FAFC] lg:block">
          Khám phá
        </h1>
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="yemata-glass rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#F8FAFC]"
          >
            <MapPin className="size-3.5 text-[#38BDF8]" />
            <span>
              {feedQuery.data?.myRadarCenter
                ? `${Math.round((feedQuery.data.radiusMeters || 3000) / 1000)}km`
                : "Radar"}
            </span>
          </Badge>
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label="Bộ lọc"
            className="hidden border-[#1E3A6E] bg-[#0C1A36] text-[#F8FAFC] lg:inline-flex"
          >
            <SlidersHorizontal className="size-4" />
          </Button>
        </div>
      </div>

      {!liveReady || (live.isActive && feedQuery.isLoading) ? (
        <Card className="yemata-glass mx-auto w-full max-w-sm rounded-2xl border-0">
          <CardContent className="p-6 text-sm text-[#94A3B8]">
            Đang tải feed khám phá...
          </CardContent>
        </Card>
      ) : null}

      {needsLenDen ? (
        <Card className="yemata-glass mx-auto w-full max-w-sm rounded-2xl border-0">
          <CardContent className="flex flex-col gap-3 p-6 text-sm text-[#CBD5E1]">
            <p>Bạn cần bật Lên Đèn để xuất hiện trên Radar và xem người gần đây.</p>
            <Link
              href="/lenden"
              className="yemata-cta inline-flex h-10 items-center justify-center rounded-full px-4 text-sm font-bold text-[#F8FAFC]"
            >
              Đến Lên Đèn
            </Link>
          </CardContent>
        </Card>
      ) : null}

      {live.isActive &&
      !feedQuery.isLoading &&
      !feedQuery.error &&
      candidates.length === 0 ? (
        <Card className="yemata-glass mx-auto w-full max-w-sm rounded-2xl border-0">
          <CardContent className="p-6 text-sm text-[#94A3B8]">
            Chưa có ai Lên Đèn gần bạn. Thử mở rộng bán kính hoặc quay lại sau.
          </CardContent>
        </Card>
      ) : null}

      {current ? (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="mx-auto flex w-full max-w-sm flex-col gap-5 lg:col-span-5 lg:max-w-none">
            <div className="relative">
              <div className="absolute -inset-x-1.5 -top-2 bottom-2 rotate-[1.8deg] rounded-[28px] border border-[#38BDF8]/35 bg-[#0C1A36]/55" />
              <Card className="relative overflow-hidden rounded-[28px] border border-[#38BDF8]/60 bg-[#0C1A36] shadow-[0_24px_60px_rgba(2,8,23,0.85),0_0_24px_rgba(37,99,235,0.3)]">
                <CardContent className="relative h-[470px] p-0">
                  <img
                    src={current.photo}
                    alt={current.name}
                    className="size-full object-cover object-center"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#050D1E]/55 via-transparent to-[#050D1E]/95" />

                  <div className="absolute inset-x-4 top-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {current.isKycVerified ? (
                        <KycBadge label="KYC ✓" className="px-3 py-1 text-xs" />
                      ) : null}
                      {current.isVerifiedTonight ? (
                        <Badge className="rounded-full border border-emerald-400/45 bg-emerald-950/55 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
                          {current.liveBadgeLabel}
                        </Badge>
                      ) : null}
                    </div>
                    <Badge className="rounded-full bg-gradient-to-r from-[#3B82F6] to-[#6366F1] px-3 py-1 text-xs font-bold text-white shadow-[0_0_16px_rgba(99,102,241,0.55)]">
                      <Sparkles className="size-3 text-amber-300" />
                      <span>{current.compatibility}</span>
                    </Badge>
                  </div>

                  <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2.5 bg-gradient-to-t from-[#050D1E] via-[#0A1733]/92 to-transparent p-4 pt-10 backdrop-blur-[2px]">
                    <div className="flex items-center gap-2">
                      <h2 className="text-2xl font-extrabold tracking-tight text-[#F8FAFC]">
                        {current.name} • {current.distance}
                      </h2>
                      <span className="size-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <TrustScoreBadge
                        score={current.trust}
                        className="bg-[#0F1D36]/90"
                      />
                      <Badge
                        variant="outline"
                        className="border-[#1E3A6E] bg-[#0F1D36]/90 text-xs text-[#F8FAFC]"
                      >
                        🍺 {current.drink}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="border-[#1E3A6E] bg-[#0F1D36]/90 text-xs text-[#F8FAFC]"
                      >
                        👥 {current.tolerance}
                      </Badge>
                    </div>
                    <p className="border-t border-[#1E3A6E]/70 pt-2 text-xs text-[#E2E8F0]">
                      💬 {current.bio}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

            <SwipeActionControls
              onRewind={() => rewindMutation.mutate()}
              onPass={() => act("pass")}
              onSuperInvite={() => act("super_invite")}
              onLike={() => act("like")}
              rewindDisabled={!canRewind || actionsBusy}
              actionsDisabled={actionsBusy}
            />
          </div>

          <div className="hidden lg:col-span-7 lg:flex lg:flex-col lg:gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#F8FAFC]">
                Geo-Radar Map
              </h2>
              <span className="text-xs text-[#94A3B8]">Làm mờ vị trí 300m</span>
            </div>
            <GeoRadarPanel
              compact
              candidates={candidates}
              tables={feedQuery.data?.nearbyGroupTables}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
