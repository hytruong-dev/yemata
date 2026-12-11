"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  Camera,
  Check,
  ChevronRight,
  Loader2,
  Palmtree,
  Shield,
  Users,
  Utensils,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import {
  ClinkingBeersSvg,
  TrustScoreBadge,
} from "@/components/atoms";
import { LenDenHeroCard, TonightCheckInDialog } from "@/components/molecules";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { cn } from "@/lib/utils";
import { API_ERROR_CODES, ApiError, swipesApi } from "@/lib/api";
import {
  faceMismatchToastMessage,
  isFaceKycGateError,
} from "@/lib/kyc-messages";
import { useLiveSession } from "@/hooks/use-live-session";
import { useAuth } from "@/providers/auth-provider";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";
import type { VibeCategory } from "@/lib/api/types";

const MOODS: { id: string; label: string; vibe: VibeCategory }[] = [
  { id: "buddy", label: "Tìm bạn nhậu", vibe: "craft_beer" },
  { id: "table", label: "Ghép bàn", vibe: "seafood_street" },
  { id: "chill", label: "Chill nhẹ", vibe: "cocktail_bar" },
];

export function LenDenHomeView() {
  const { user, profile, requiresFaceKyc, refreshProfile } = useAuth();
  const { ensureFaceKyc } = useFaceKycGate();
  const live = useLiveSession();
  const [selectedMood, setSelectedMood] = React.useState("buddy");
  const [fuzzLocation, setFuzzLocation] = React.useState(true);
  const [checkingIn, setCheckingIn] = React.useState(false);
  const [checkInOpen, setCheckInOpen] = React.useState(false);
  const displayName = profile?.displayName || user?.displayName || "Yemata";

  async function handleToggleLive(next: boolean) {
    const mood = MOODS.find((m) => m.id === selectedMood);
    if (next && requiresFaceKyc) {
      const ok = await ensureFaceKyc();
      if (!ok) return;
    }
    await live.toggle(
      next,
      next && mood ? { vibeCategory: mood.vibe } : undefined,
    );
  }

  async function openTonightCheckIn() {
    if (checkingIn || live.upsert.isPending) return;
    if (requiresFaceKyc) {
      const ok = await ensureFaceKyc();
      if (!ok) return;
    }
    setCheckInOpen(true);
  }

  async function submitTonightCheckIn(tonightSelfieUrl: string) {
    if (checkingIn || live.upsert.isPending) return;
    setCheckingIn(true);
    try {
      const mood = MOODS.find((m) => m.id === selectedMood);
      const body = {
        vibeCategory: mood?.vibe,
        tonightSelfieUrl,
      };

      try {
        await live.upsert.mutateAsync(body);
        return;
      } catch (error) {
        if (
          error instanceof ApiError &&
          (error.code === API_ERROR_CODES.KYC_FACE_NOT_ENROLLED ||
            isFaceKycGateError(error))
        ) {
          const ok = await ensureFaceKyc({
            force: true,
            message: error.message,
          });
          if (!ok) return;
          await live.upsert.mutateAsync(body);
          return;
        }
        throw error;
      }
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code === API_ERROR_CODES.KYC_FACE_MISMATCH
      ) {
        toast.error(faceMismatchToastMessage(error));
        await refreshProfile().catch(() => undefined);
        return;
      }

      toast.error(
        error instanceof ApiError
          ? faceMismatchToastMessage(error)
          : error instanceof Error
            ? error.message
            : "Không chụp được check-in tối nay",
      );
    } finally {
      setCheckingIn(false);
    }
  }

  const incomingQuery = useQuery({
    queryKey: ["swipes", "incoming"],
    queryFn: () => swipesApi.incoming(),
    refetchInterval: 30_000,
  });
  const invites = incomingQuery.data?.invites ?? [];
  const inviteCount = incomingQuery.data?.totalCount ?? invites.length;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 py-5 lg:max-w-2xl">
      {/* Top User Bar matching 11-mobile-lenden-live.png */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Avatar className="size-12 border-2 border-[#38BDF8]/70">
              <AvatarImage
                src={profile?.avatarUrl || DEMO_MEDIA.avatars.quangHy}
                alt={displayName}
                className="object-cover"
              />
              <AvatarFallback className="bg-[#0F1D36] text-xs font-bold text-[#F8FAFC]">
                {displayName.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <span
              className={`absolute bottom-0 right-0 size-3 rounded-full border-2 border-[#050D1E] ${live.isActive ? "bg-emerald-400" : "bg-slate-500"}`}
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-base font-extrabold text-[#F8FAFC]">
              {displayName}
            </span>
            <TrustScoreBadge
              score={profile?.trustScore ?? user?.trustScore ?? 80}
              className="w-fit bg-[#0EA5E9]/25 text-[#38BDF8]"
            />
          </div>
        </div>

        <Button
          type="button"
          size="icon"
          variant="outline"
          aria-label="Thông báo"
          className="relative size-10 rounded-full border-[#1E3A6E] bg-[#0C1A36] text-[#F8FAFC]"
        >
          <Bell className="size-5" />
          <span className="absolute right-2 top-2 size-2 rounded-full bg-red-500" />
        </Button>
      </div>

      {/* Hero Lên Đèn Card — Hybrid: 1 chạm khi đã KYC */}
      <LenDenHeroCard
        active={live.isActive}
        busy={live.upsert.isPending || live.end.isPending || checkingIn}
        area={live.area}
        timeLeft={live.timeLeft}
        onActiveChange={(next) => {
          void handleToggleLive(next);
        }}
      />

      {live.session?.isVerifiedTonight ? (
        <Badge className="w-fit rounded-full border border-emerald-400/40 bg-emerald-950/40 px-3 py-1 text-xs font-semibold text-emerald-300">
          {live.session.liveBadgeLabel || "Vừa xác thực tối nay ✓"}
        </Badge>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row">
        {!live.isActive ? (
          <Button
            type="button"
            variant="outline"
            disabled={checkingIn || live.upsert.isPending}
            onClick={() => void openTonightCheckIn()}
            className="yemata-glass h-10 flex-1 rounded-full text-xs font-semibold text-[#F8FAFC]"
          >
            {checkingIn ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Camera className="size-4 text-[#38BDF8]" />
            )}
            <span>Chụp check-in tối nay (+Live Badge)</span>
          </Button>
        ) : null}

        {live.isActive ? (
          <Button
            type="button"
            variant="outline"
            disabled={live.extend.isPending}
            onClick={() => void live.extend.mutateAsync()}
            className="yemata-glass h-10 flex-1 rounded-full text-xs font-semibold text-[#F8FAFC]"
          >
            Gia hạn thêm +2 giờ
          </Button>
        ) : null}
      </div>

      <TonightCheckInDialog
        open={checkInOpen}
        onOpenChange={setCheckInOpen}
        onCaptured={(url) => {
          void submitTonightCheckIn(url);
        }}
      />

      {/* Mood Selector */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-[#F8FAFC]">
            🎯 Mục tiêu tối nay
          </h3>
          <ChevronRight className="size-4 text-[#94A3B8]" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          {MOODS.map((mood) => {
            const active = selectedMood === mood.id;
            return (
              <button
                key={mood.id}
                type="button"
                onClick={() => {
                  setSelectedMood(mood.id);
                  if (live.isActive) {
                    void live.upsert.mutateAsync({ vibeCategory: mood.vibe });
                  }
                }}
                className={cn(
                  "relative flex h-28 flex-col items-center justify-center gap-2 rounded-2xl p-3 text-xs font-bold transition-all",
                  active
                    ? "yemata-neon-card text-[#F8FAFC]"
                    : "yemata-glass text-[#CBD5E1] hover:border-[#38BDF8]/40",
                )}
              >
                {active && (
                  <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-[#38BDF8] text-[#050D1E]">
                    <Check className="size-3 stroke-[3]" />
                  </span>
                )}
                {mood.id === "buddy" ? (
                  <ClinkingBeersSvg className="size-12" />
                ) : mood.id === "table" ? (
                  <Utensils className="size-9 text-[#38BDF8]" />
                ) : (
                  <Palmtree className="size-9 text-[#38BDF8]" />
                )}
                <span>{mood.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Location Fuzzing Card */}
      <Card className="yemata-glass rounded-2xl border-0">
        <CardContent className="flex items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-[#2563EB]/25 text-[#38BDF8]">
              <Shield className="size-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold text-[#F8FAFC]">
                Bảo vệ vị trí ±300m
              </span>
              <span className="text-xs text-[#94A3B8]">
                Ẩn vị trí chính xác của bạn
              </span>
            </div>
          </div>
          <Switch
            checked={fuzzLocation}
            onCheckedChange={setFuzzLocation}
            aria-label="Bảo vệ vị trí"
          />
        </CardContent>
      </Card>

      {/* Pending Invites */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="inline-flex items-center gap-2 text-sm font-extrabold text-[#F8FAFC]">
            <Users className="size-4 text-[#38BDF8]" />
            <span>Lời mời đang chờ ({inviteCount})</span>
          </h3>
          <Link href="/discover" aria-label="Xem discover">
            <ChevronRight className="size-4 text-[#94A3B8]" />
          </Link>
        </div>
        {incomingQuery.isLoading ? (
          <p className="text-xs text-[#94A3B8]">Đang tải lời mời...</p>
        ) : null}
        {!incomingQuery.isLoading && invites.length === 0 ? (
          <p className="text-xs text-[#94A3B8]">
            Chưa có like / super invite trong 24h.
          </p>
        ) : null}
        {invites.map((invite) => (
          <Card key={invite.swipeId} className="yemata-glass rounded-2xl border-0">
            <CardContent className="flex items-center justify-between gap-3 p-3.5">
              <div className="flex items-center gap-3">
                <Avatar className="size-12 border border-[#38BDF8]/50">
                  <AvatarImage
                    src={invite.avatarUrl || DEMO_MEDIA.avatars.minhAnh}
                    alt={invite.displayName}
                    className="object-cover"
                  />
                  <AvatarFallback className="bg-[#13223D] text-xs font-bold text-[#F8FAFC]">
                    {invite.displayName.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-bold text-[#F8FAFC]">
                    {invite.displayName}{" "}
                    {invite.isKycVerified ? (
                      <span className="text-[#38BDF8]">✓</span>
                    ) : null}
                  </span>
                  <span className="text-xs text-[#94A3B8]">
                    <span className="text-emerald-400">●</span>{" "}
                    {invite.action === "super_invite" ? "Super invite" : "Like"}{" "}
                    • {invite.distanceLabel || "Gần bạn"}
                  </span>
                </div>
              </div>
              <Link
                href="/discover"
                className="yemata-cta inline-flex h-9 items-center rounded-full px-5 text-xs font-bold text-[#F8FAFC]"
              >
                Xem
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
