"use client";

import * as React from "react";
import { Bell, Check, Lock } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { KycBadge, TrustScoreBadge } from "@/components/atoms";
import { LenDenHeroCard } from "@/components/molecules";
import { cn } from "@/lib/utils";

const MOODS = [
  { id: "buddy", label: "Tìm bạn nhậu", iconSrc: "/assets/icons/beer-cheers.png" },
  { id: "table", label: "Ghép bàn", iconSrc: "/assets/icons/table-pair.png" },
  { id: "chill", label: "Chill nhẹ", iconSrc: "/assets/icons/chill-palm.png" },
];

export function LenDenHomeView() {
  const [selectedMood, setSelectedMood] = React.useState("buddy");
  const [fuzzLocation, setFuzzLocation] = React.useState(true);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6">
      {/* Top User Bar */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Avatar className="size-11 border-2 border-[#38BDF8]/60">
            <AvatarImage src="/assets/avatars/user-minh-anh.png" alt="Quang Hy" className="object-cover" />
            <AvatarFallback className="bg-[#0F1D36] text-xs font-bold text-[#F8FAFC]">
              QH
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col gap-1">
            <span className="text-sm font-bold text-[#F8FAFC]">Quang Hy</span>
            <TrustScoreBadge score={4.9} />
          </div>
        </div>
        <Button
          type="button"
          size="icon"
          variant="outline"
          aria-label="Thông báo"
          className="rounded-full border-[#1E3A5F] bg-[#0F1D36] text-[#F8FAFC]"
        >
          <Bell className="size-5" />
        </Button>
      </div>

      {/* Hero Lên Đèn Card */}
      <LenDenHeroCard />

      {/* Mood Selector with 3D Neon Icons */}
      <div className="flex flex-col gap-3">
        <h3 className="text-sm font-bold text-[#F8FAFC]">Mục tiêu tối nay</h3>
        <div className="grid grid-cols-3 gap-3">
          {MOODS.map((mood) => {
            const active = selectedMood === mood.id;
            return (
              <button
                key={mood.id}
                type="button"
                onClick={() => setSelectedMood(mood.id)}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-2 rounded-2xl border p-3.5 text-xs font-semibold transition-all",
                  active
                    ? "border-[#38BDF8] bg-gradient-to-b from-[#173A7A] to-[#0F1D36] text-[#F8FAFC] shadow-[0_0_22px_rgba(56,189,248,0.45)]"
                    : "border-[#1E3A5F] bg-[#0F1D36] text-[#CBD5E1] hover:border-[#38BDF8]/40",
                )}
              >
                {active && (
                  <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-[#38BDF8] text-[#071124]">
                    <Check className="size-3 stroke-[3]" />
                  </span>
                )}
                <img
                  src={mood.iconSrc}
                  alt={mood.label}
                  className="size-12 object-contain"
                />
                <span>{mood.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Location Fuzzing Card */}
      <Card className="border-[#1E3A5F] bg-[#0F1D36]">
        <CardContent className="flex items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <Lock className="size-5 text-[#38BDF8]" />
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-[#F8FAFC]">
                Bảo vệ vị trí ±300m
              </span>
              <span className="text-xs text-[#94A3B8]">
                {fuzzLocation
                  ? "Ẩn vị trí chính xác của bạn"
                  : "Đã tắt"}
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
        <h3 className="text-sm font-bold text-[#F8FAFC]">
          Lời mời đang chờ <span className="text-[#94A3B8]">(2)</span>
        </h3>
        <Card className="border-[#1E3A5F] bg-[#0F1D36]">
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <Avatar className="size-11 border border-[#38BDF8]/40">
                <AvatarImage src="/assets/avatars/user-thao-vy.png" alt="Minh Anh" className="object-cover" />
                <AvatarFallback className="bg-[#13223D] text-xs font-bold text-[#F8FAFC]">
                  MA
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#F8FAFC]">
                    Minh Anh
                  </span>
                  <KycBadge label="KYC ✓" />
                </div>
                <span className="text-xs text-[#94A3B8]">450m</span>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              className="rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-[#F8FAFC]"
            >
              Xem
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
