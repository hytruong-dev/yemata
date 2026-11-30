"use client";

import * as React from "react";
import {
  Bell,
  Check,
  ChevronRight,
  Palmtree,
  Shield,
  Users,
  Utensils,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import {
  ClinkingBeersSvg,
  TrustScoreBadge,
} from "@/components/atoms";
import { LenDenHeroCard } from "@/components/molecules";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { cn } from "@/lib/utils";

const MOODS = [
  { id: "buddy", label: "Tìm bạn nhậu" },
  { id: "table", label: "Ghép bàn" },
  { id: "chill", label: "Chill nhẹ" },
];

export function LenDenHomeView() {
  const [selectedMood, setSelectedMood] = React.useState("buddy");
  const [fuzzLocation, setFuzzLocation] = React.useState(true);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 py-5 lg:max-w-2xl">
      {/* Top User Bar matching 11-mobile-lenden-live.png */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Avatar className="size-12 border-2 border-[#38BDF8]/70">
              <AvatarImage src={DEMO_MEDIA.avatars.quangHy} alt="Quang Hy" className="object-cover" />
              <AvatarFallback className="bg-[#0F1D36] text-xs font-bold text-[#F8FAFC]">
                QH
              </AvatarFallback>
            </Avatar>
            <span className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-[#050D1E] bg-emerald-400" />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-base font-extrabold text-[#F8FAFC]">
              Quang Hy
            </span>
            <TrustScoreBadge score={4.9} className="w-fit bg-[#0EA5E9]/25 text-[#38BDF8]" />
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

      {/* Hero Lên Đèn Card */}
      <LenDenHeroCard />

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
                onClick={() => setSelectedMood(mood.id)}
                className={cn(
                  "relative flex h-28 flex-col items-center justify-center gap-2 rounded-2xl p-3 text-xs font-bold transition-all",
                  active
                    ? "zomate-neon-card text-[#F8FAFC]"
                    : "zomate-glass text-[#CBD5E1] hover:border-[#38BDF8]/40",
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
      <Card className="zomate-glass rounded-2xl border-0">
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
            <span>Lời mời đang chờ (2)</span>
          </h3>
          <ChevronRight className="size-4 text-[#94A3B8]" />
        </div>
        <Card className="zomate-glass rounded-2xl border-0">
          <CardContent className="flex items-center justify-between gap-3 p-3.5">
            <div className="flex items-center gap-3">
              <Avatar className="size-12 border border-[#38BDF8]/50">
                <AvatarImage src={DEMO_MEDIA.avatars.minhAnh} alt="Minh Anh" className="object-cover" />
                <AvatarFallback className="bg-[#13223D] text-xs font-bold text-[#F8FAFC]">
                  MA
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-bold text-[#F8FAFC]">
                  Minh Anh <span className="text-[#38BDF8]">✓</span>
                </span>
                <span className="text-xs text-[#94A3B8]">
                  <span className="text-emerald-400">●</span> KYC ✓ • 450m
                </span>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              className="zomate-cta h-9 rounded-full px-5 text-xs font-bold text-[#F8FAFC]"
            >
              Xem
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
