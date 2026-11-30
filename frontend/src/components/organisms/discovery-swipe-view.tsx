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
import { DEMO_MEDIA } from "@/lib/demo-media";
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
    photo: DEMO_MEDIA.avatars.minhAnh,
  },
  {
    name: "Thảo Vy, 25",
    distance: "620m",
    compatibility: "88% Hợp Gu",
    trust: 4.8,
    drink: "Cocktail",
    tolerance: "Đô: 1-2 ly",
    bio: "Tìm kèo chill nhẹ khu Thảo Điền tối nay",
    photo: DEMO_MEDIA.avatars.thaoVy,
  },
];

export function DiscoverySwipeView() {
  const router = useRouter();
  const [index, setIndex] = React.useState(0);
  const current = DECK[index % DECK.length];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-5 lg:px-8">
      {/* Top Bar matching 02-mobile-discovery-swipe.png */}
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
            className="zomate-glass rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#F8FAFC]"
          >
            <MapPin className="size-3.5 text-[#38BDF8]" />
            <span>Quận 1 • 3km ▾</span>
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

      {/* Responsive Grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="mx-auto flex w-full max-w-sm flex-col gap-5 lg:col-span-5 lg:max-w-none">
          {/* Stacked Card Illusion with Real Full-Bleed Portrait */}
          <div className="relative">
            <div className="absolute -inset-x-1.5 -top-2 bottom-2 rotate-[1.8deg] rounded-[28px] border border-[#38BDF8]/35 bg-[#0C1A36]/55" />
            <Card className="relative overflow-hidden rounded-[28px] border border-[#38BDF8]/60 bg-[#0C1A36] shadow-[0_24px_60px_rgba(2,8,23,0.85),0_0_24px_rgba(37,99,235,0.3)]">
              <CardContent className="relative h-[470px] p-0">
                {/* Full-Bleed Photo */}
                <img
                  src={current.photo}
                  alt={current.name}
                  className="size-full object-cover object-center"
                />
                {/* Top & Bottom Dark Blue Gradient Scrims */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#050D1E]/55 via-transparent to-[#050D1E]/95" />

                {/* Top Floating Badges */}
                <div className="absolute inset-x-4 top-4 flex items-center justify-between">
                  <KycBadge label="KYC ✓" className="px-3 py-1 text-xs" />
                  <Badge className="rounded-full bg-gradient-to-r from-[#3B82F6] to-[#6366F1] px-3 py-1 text-xs font-bold text-white shadow-[0_0_16px_rgba(99,102,241,0.55)]">
                    <Sparkles className="size-3 text-amber-300" />
                    <span>{current.compatibility}</span>
                  </Badge>
                </div>

                {/* Bottom Frosted Info Panel */}
                <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2.5 bg-gradient-to-t from-[#050D1E] via-[#0A1733]/92 to-transparent p-4 pt-10 backdrop-blur-[2px]">
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-extrabold tracking-tight text-[#F8FAFC]">
                      {current.name} • {current.distance}
                    </h2>
                    <span className="size-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <TrustScoreBadge score={current.trust} className="bg-[#0F1D36]/90" />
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
          <Card className="zomate-glass rounded-2xl border-0">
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
