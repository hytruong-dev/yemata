"use client";

import * as React from "react";
import { ChevronRight, Crosshair, Layers, MapPin, Radar, Send } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PrimaryGradientButton } from "@/components/atoms";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { cn } from "@/lib/utils";
import type { DiscoveryCandidate, RadarTablePin } from "@/lib/api/types";

const FILTERS = [
  { label: "Tất cả", icon: "👥" },
  { label: "Lên Đèn", icon: "⚡" },
  { label: "Ghép bàn", icon: "🥂" },
  { label: "Quán đối tác", icon: "🏪" },
];

const PIN_POSITIONS = [
  "top-12 left-1/2 -translate-x-1/2",
  "left-9 top-36",
  "right-8 top-36",
  "left-16 bottom-28",
  "right-14 bottom-20",
];

export function GeoRadarPanel({
  compact = false,
  candidates,
  tables,
}: {
  compact?: boolean;
  candidates?: DiscoveryCandidate[];
  tables?: RadarTablePin[];
}) {
  const [filter, setFilter] = React.useState("Tất cả");
  const pins = (candidates ?? []).slice(0, 5);
  const tablePin = tables?.[0];

  return (
    <div className="flex flex-col gap-3.5">
      {!compact && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-full border border-[#38BDF8]/50 bg-[#0C1A36] text-[#38BDF8] shadow-[0_0_16px_rgba(56,189,248,0.4)]">
              <Radar className="size-5" />
            </div>
            <h1 className="text-lg font-extrabold text-[#F8FAFC]">
              Radar Quanh Đây
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="yemata-glass rounded-full px-3 py-1.5 text-xs font-semibold text-[#F8FAFC]"
            >
              3 km ▾
            </Badge>
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label="Định vị GPS"
              className="yemata-glass size-9 rounded-full text-[#38BDF8]"
            >
              <Crosshair className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {!compact && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {FILTERS.map((item) => (
            <Button
              key={item.label}
              type="button"
              size="sm"
              variant={filter === item.label ? "default" : "outline"}
              onClick={() => setFilter(item.label)}
              className={cn(
                "shrink-0 rounded-full px-3.5 text-xs font-semibold",
                filter === item.label
                  ? "yemata-cta border-0 text-[#F8FAFC]"
                  : "yemata-glass text-[#CBD5E1]",
              )}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </Button>
          ))}
        </div>
      )}

      {/* Saigon Night Radar Map matching 03-mobile-geo-radar.png */}
      <div className="relative flex h-[390px] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#1E3A6E] bg-[#071530] lg:h-[400px]">
        {/* Detailed SVG Saigon Road Grid & River */}
        <svg
          viewBox="0 0 360 390"
          className="absolute inset-0 size-full opacity-55"
          fill="none"
          preserveAspectRatio="none"
        >
          {/* Saigon River */}
          <path
            d="M320 0C305 70 345 120 315 190C285 260 220 290 250 390"
            stroke="#1E40AF"
            strokeWidth="28"
            strokeOpacity="0.45"
          />
          {/* Street Lines */}
          <path
            d="M0 70L360 120M0 150L360 195M0 240L360 275M0 320L360 355M70 0L30 390M155 0L125 390M240 0L210 390"
            stroke="#1E3A6E"
            strokeWidth="1.5"
          />
        </svg>

        {/* District Labels */}
        <span className="absolute left-6 top-16 text-xs font-semibold text-[#94A3B8]">
          Quận 3
        </span>
        <span className="absolute right-8 top-10 text-xs font-semibold text-[#94A3B8]">
          Quận Phú Nhuận
        </span>
        <span className="absolute left-6 bottom-12 text-xs font-semibold text-[#94A3B8]">
          Quận 5
        </span>
        <span className="absolute right-4 bottom-24 -rotate-45 text-xs font-semibold text-[#38BDF8]/65">
          Sông Sài Gòn
        </span>

        {/* Glowing Concentric Radar Rings */}
        <div className="absolute size-72 rounded-full border border-[#38BDF8]/50 bg-[#2563EB]/12 shadow-[0_0_40px_rgba(37,99,235,0.28)]" />
        <div className="absolute size-48 rounded-full border border-[#38BDF8]/55" />
        <div className="absolute size-24 rounded-full border border-[#38BDF8]/80 bg-[#38BDF8]/12" />

        {/* Surrounding Avatar Pins from discovery feed */}
        {(pins.length > 0
          ? pins
          : [
              {
                userId: "demo-1",
                displayName: "Tuấn Anh",
                avatarUrl: DEMO_MEDIA.avatars.tuanAnh,
              },
              {
                userId: "demo-2",
                displayName: "Linh Chi",
                avatarUrl: DEMO_MEDIA.avatars.linhChi,
              },
              {
                userId: "demo-3",
                displayName: "Minh Anh",
                avatarUrl: DEMO_MEDIA.avatars.minhAnh,
              },
            ]
        ).map((pin, i) => (
          <div
            key={pin.userId}
            className={`absolute flex flex-col items-center ${PIN_POSITIONS[i] || PIN_POSITIONS[0]}`}
          >
            <Avatar className="size-10 border-2 border-[#38BDF8] shadow-[0_0_18px_rgba(56,189,248,0.8)]">
              <AvatarImage
                src={
                  ("avatarUrl" in pin && pin.avatarUrl) ||
                  DEMO_MEDIA.avatars.minhAnh
                }
                alt={pin.displayName}
                className="object-cover"
              />
              <AvatarFallback className="bg-[#13223D] text-xs font-bold">
                {pin.displayName.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            {"isVerifiedTonight" in pin && pin.isVerifiedTonight ? (
              <span className="mt-0.5 max-w-20 truncate rounded-full bg-emerald-950/80 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                {("liveBadgeLabel" in pin && pin.liveBadgeLabel) ||
                  "Tối nay ✓"}
              </span>
            ) : i === 0 ? (
              <span className="mt-0.5 size-2 rounded-full bg-[#38BDF8]" />
            ) : null}
          </div>
        ))}

        {/* Center User Pin */}
        <div className="relative z-10 flex flex-col items-center">
          <div className="flex size-12 items-center justify-center rounded-full border-2 border-white bg-[#2563EB] text-[#F8FAFC] shadow-[0_0_26px_rgba(56,189,248,0.9)]">
            <MapPin className="size-6" />
          </div>
          <span className="mt-1 text-xs font-bold text-[#F8FAFC]">Quận 1</span>
        </div>

        {tablePin ? (
          <div className="yemata-neon-card absolute right-10 bottom-28 z-10 flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-[#F8FAFC]">
            <span>🍸</span>
            <span>
              {tablePin.title.slice(0, 18)}
              {tablePin.remainingSlots
                ? ` • còn ${tablePin.remainingSlots}`
                : ""}
            </span>
          </div>
        ) : (
          <div className="yemata-neon-card absolute right-10 bottom-28 z-10 flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-[#F8FAFC]">
            <span>🍸</span>
            <span>Bàn gần đây</span>
          </div>
        )}

        {/* Floating Map Controls */}
        <div className="absolute bottom-3 right-3 flex flex-col gap-2">
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label="Về vị trí hiện tại"
            className="yemata-glass size-9 rounded-full text-[#F8FAFC]"
          >
            <Crosshair className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label="Lớp bản đồ"
            className="yemata-glass size-9 rounded-full text-[#F8FAFC]"
          >
            <Layers className="size-4" />
          </Button>
        </div>
      </div>

      {/* Bottom Sheet Pin Preview matching 03-mobile-geo-radar.png */}
      {!compact && (
        <Card className="yemata-glass rounded-2xl border-0">
          <CardContent className="flex flex-col gap-3 p-4">
            <div className="mx-auto h-1 w-10 rounded-full bg-[#38BDF8]/40" />
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Avatar className="size-13 border-2 border-[#38BDF8] shadow-[0_0_16px_rgba(56,189,248,0.45)]">
                    <AvatarImage src={DEMO_MEDIA.avatars.tuanAnh} alt="Tuấn Anh" className="object-cover" />
                    <AvatarFallback className="bg-[#13223D] text-xs font-bold text-[#F8FAFC]">
                      TA
                    </AvatarFallback>
                  </Avatar>
                  <span className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-[#0C1A36] bg-emerald-400" />
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#F8FAFC]">
                    <span>Tuấn Anh</span>
                    <span className="text-[#38BDF8]">✓</span>
                    <span className="text-[#1E3A6E]">|</span>
                    <span className="text-xs font-semibold text-emerald-400">
                      ● KYC ✓
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-[#38BDF8]">
                    ⚡ Đang Lên Đèn • ~400m
                  </span>
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <Badge
                      variant="outline"
                      className="border-[#1E3A6E] bg-[#071124] px-2.5 py-0.5 text-[11px] text-[#E2E8F0]"
                    >
                      🍸 Whisky
                    </Badge>
                    <Badge
                      variant="outline"
                      className="border-[#1E3A6E] bg-[#071124] px-2.5 py-0.5 text-[11px] text-[#E2E8F0]"
                    >
                      😊 Chill nhẹ
                    </Badge>
                  </div>
                </div>
              </div>
              <ChevronRight className="size-5 text-[#94A3B8]" />
            </div>
            <PrimaryGradientButton
              type="button"
              className="yemata-cta h-11 w-full rounded-full text-sm font-bold"
            >
              <Send className="size-4" />
              <span>Gửi lời mời</span>
            </PrimaryGradientButton>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
