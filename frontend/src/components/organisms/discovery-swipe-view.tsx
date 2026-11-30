"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MapPin, SlidersHorizontal, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  KycBadge,
  TrustScoreBadge,
  ZomateLogo,
} from "@/components/atoms";
import { SwipeActionControls } from "@/components/molecules";
import { GeoRadarPanel } from "./geo-radar-panel";

const DECK = [
  {
    name: "Minh Anh, 24",
    distance: "450m",
    compatibility: "92% Hợp Gu",
    trust: 4.9,
    drink: "Craft Beer",
    tolerance: "Đô: 3-5 ly",
    bio: "Thích craft beer & deep talk cuối tuần",
    photoUrl: "/assets/avatars/user-minh-anh.png",
  },
  {
    name: "Thảo Vy, 25",
    distance: "620m",
    compatibility: "88% Hợp Gu",
    trust: 4.8,
    drink: "Cocktail",
    tolerance: "Đô: 1-2 ly",
    bio: "Tìm kèo chill nhẹ khu Thảo Điền tối nay",
    photoUrl: "/assets/avatars/user-thao-vy.png",
  },
];

export function DiscoverySwipeView() {
  const router = useRouter();
  const [index, setIndex] = React.useState(0);
  const current = DECK[index % DECK.length];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-5 lg:px-8">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <div className="lg:hidden">
          <ZomateLogo size="sm" showIcon />
        </div>
        <h1 className="hidden text-2xl font-bold text-[#F8FAFC] lg:block">
          Khám phá
        </h1>
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="rounded-full border-[#1E3A5F] bg-[#0F1D36] px-3.5 py-1.5 text-xs text-[#F8FAFC] shadow-[0_0_16px_rgba(37,99,235,0.25)]"
          >
            <MapPin className="size-3.5 text-[#38BDF8]" />
            <span>Quận 1 • 3km ▾</span>
          </Badge>
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label="Bộ lọc"
            className="hidden border-[#1E3A5F] bg-[#0F1D36] text-[#F8FAFC] lg:inline-flex"
          >
            <SlidersHorizontal className="size-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="mx-auto flex w-full max-w-sm flex-col gap-5 lg:col-span-5 lg:max-w-none">
          {/* Stacked Card with Neon Glow matching 02-mobile-discovery-swipe.png */}
          <div className="relative">
            <div className="absolute -inset-x-2 -top-2 bottom-2 rotate-1 rounded-3xl border border-[#38BDF8]/30 bg-[#0F1D36]/50" />
            <Card className="relative overflow-hidden rounded-3xl border-[#38BDF8]/65 bg-[#0F1D36] shadow-[0_0_36px_rgba(56,189,248,0.28)]">
              <CardContent className="relative h-[460px] p-0">
                <img
                  src={current.photoUrl}
                  alt={current.name}
                  className="size-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#071124] via-[#071124]/60 via-35% to-[#071124]/25" />

                {/* Top Badges */}
                <div className="absolute inset-x-4 top-4 flex items-center justify-between">
                  <KycBadge label="KYC ✓" />
                  <Badge className="rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3 py-1 text-xs font-semibold text-white shadow-[0_0_18px_rgba(99,102,241,0.55)]">
                    <Sparkles className="size-3" />
                    <span>{current.compatibility}</span>
                  </Badge>
                </div>

                {/* Seamless Bottom Overlay (no boxed sub-card) */}
                <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2.5 p-5">
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-extrabold tracking-tight text-[#F8FAFC] drop-shadow">
                      {current.name} • {current.distance}
                    </h2>
                    <span className="size-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34D399]" />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <TrustScoreBadge score={current.trust} />
                    <Badge
                      variant="outline"
                      className="border-[#38BDF8]/35 bg-[#0F1D36]/85 text-xs text-[#F8FAFC] backdrop-blur-md"
                    >
                      🍺 {current.drink}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="border-[#38BDF8]/35 bg-[#0F1D36]/85 text-xs text-[#F8FAFC] backdrop-blur-md"
                    >
                      {current.tolerance}
                    </Badge>
                  </div>
                  <p className="text-xs text-[#E2E8F0]">💬 {current.bio}</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <SwipeActionControls
            onRewind={() => setIndex((i) => Math.max(0, i - 1))}
            onPass={() => setIndex((i) => i + 1)}
            onSuperInvite={() => router.push("/match")}
            onLike={() => router.push("/match")}
          />
        </div>

        {/* Desktop Right Column */}
        <div className="hidden lg:col-span-7 lg:flex lg:flex-col lg:gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#F8FAFC]">
              Geo-Radar Map
            </h2>
            <span className="text-xs text-[#94A3B8]">Làm mờ vị trí 300m</span>
          </div>
          <GeoRadarPanel compact />
          <Card className="border-[#1E3A5F] bg-[#0F1D36]">
            <CardContent className="flex items-center justify-between gap-4 p-4 text-xs">
              <span className="font-semibold text-[#F8FAFC]">
                Top 3 Quán Trung Tâm:
              </span>
              <span className="text-[#38BDF8]">
                BiaCraft (420m) • The Gin House (650m) • Pasteur Street (780m)
              </span>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
