"use client";

import * as React from "react";
import { Crosshair, Layers, MapPin, Radar, Send } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  KycBadge,
  PrimaryGradientButton,
} from "@/components/atoms";
import { cn } from "@/lib/utils";

const FILTERS = ["Tất cả", "Lên Đèn", "Ghép bàn", "Quán đối tác"];

export function GeoRadarPanel({ compact = false }: { compact?: boolean }) {
  const [filter, setFilter] = React.useState("Tất cả");

  return (
    <div className="flex flex-col gap-4">
      {!compact && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-full bg-[#2563EB]/20 text-[#38BDF8]">
              <Radar className="size-5" />
            </div>
            <h1 className="text-lg font-extrabold text-[#F8FAFC]">
              Radar Quanh Đây
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="rounded-full border-[#1E3A5F] bg-[#0F1D36] px-3 py-1.5 text-xs text-[#F8FAFC]"
            >
              3 km ▾
            </Badge>
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label="Định vị GPS"
              className="size-9 rounded-full border-[#1E3A5F] bg-[#0F1D36] text-[#38BDF8]"
            >
              <Crosshair className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {!compact && (
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((item) => (
            <Button
              key={item}
              type="button"
              size="sm"
              variant={filter === item ? "default" : "outline"}
              onClick={() => setFilter(item)}
              className={cn(
                "rounded-full text-xs",
                filter === item
                  ? "bg-gradient-to-r from-[#2563EB] to-[#3B82F6] text-[#F8FAFC] shadow-[0_0_14px_rgba(56,189,248,0.4)]"
                  : "border-[#1E3A5F] bg-[#0F1D36] text-[#CBD5E1]",
              )}
            >
              {item}
            </Button>
          ))}
        </div>
      )}

      {/* Saigon Night Radar Map matching 03-mobile-geo-radar.png */}
      <div className="relative flex h-[360px] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#1E3A5F] bg-[#08152C] lg:h-[380px]">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "linear-gradient(to right, #1E3A5F 1px, transparent 1px), linear-gradient(to bottom, #1E3A5F 1px, transparent 1px)",
            backgroundSize: "34px 34px",
          }}
        />

        {/* Saigon District Labels */}
        <span className="absolute left-6 top-10 text-xs font-medium text-[#64748B]">
          Quận 3
        </span>
        <span className="absolute right-8 top-10 text-xs font-medium text-[#64748B]">
          Quận Phú Nhuận
        </span>
        <span className="absolute left-6 bottom-12 text-xs font-medium text-[#64748B]">
          Quận 5
        </span>
        <span className="absolute right-5 bottom-16 -rotate-45 text-xs font-medium text-[#3B82F6]/60">
          Sông Sài Gòn
        </span>

        {/* Concentric Radar Rings */}
        <div className="absolute size-72 rounded-full border border-[#38BDF8]/35 bg-[#2563EB]/10" />
        <div className="absolute size-48 rounded-full border border-[#38BDF8]/50" />
        <div className="absolute size-24 rounded-full border border-[#38BDF8]/80 bg-[#38BDF8]/10" />

        {/* Surrounding Blurred User Pins */}
        <Avatar className="absolute left-10 top-28 size-10 border-2 border-[#38BDF8] shadow-[0_0_18px_rgba(56,189,248,0.7)]">
          <AvatarImage src="/assets/avatars/user-thao-vy.png" alt="User" className="object-cover" />
          <AvatarFallback className="bg-[#13223D] text-[10px] font-bold text-[#F8FAFC]">
            MA
          </AvatarFallback>
        </Avatar>
        <Avatar className="absolute right-10 top-28 size-10 border-2 border-[#38BDF8] shadow-[0_0_18px_rgba(56,189,248,0.7)]">
          <AvatarImage src="/assets/avatars/user-minh-anh.png" alt="User" className="object-cover" />
          <AvatarFallback className="bg-[#13223D] text-[10px] font-bold text-[#F8FAFC]">
            TV
          </AvatarFallback>
        </Avatar>

        {/* Center User Pin */}
        <div className="relative z-10 flex flex-col items-center">
          <div className="flex size-11 items-center justify-center rounded-full border-2 border-white bg-[#2563EB] text-[#F8FAFC] shadow-[0_0_24px_rgba(56,189,248,0.8)]">
            <MapPin className="size-5" />
          </div>
          <span className="mt-1 text-xs font-semibold text-[#CBD5E1]">
            Quận 1
          </span>
        </div>

        {/* Table Pin "Bàn 3/6" */}
        <div className="absolute right-12 bottom-20 z-10 flex items-center gap-1.5 rounded-full border border-[#38BDF8]/60 bg-[#0F1D36]/95 px-3 py-1 text-xs font-bold text-[#F8FAFC] shadow-[0_0_18px_rgba(56,189,248,0.4)]">
          <span>🍸</span>
          <span>Bàn 3/6</span>
        </div>

        {/* Floating Map Controls */}
        <div className="absolute bottom-3 right-3 flex flex-col gap-2">
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label="Về vị trí hiện tại"
            className="size-9 rounded-full border-[#1E3A5F] bg-[#0F1D36]/90 text-[#F8FAFC]"
          >
            <Crosshair className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label="Lớp bản đồ"
            className="size-9 rounded-full border-[#1E3A5F] bg-[#0F1D36]/90 text-[#F8FAFC]"
          >
            <Layers className="size-4" />
          </Button>
        </div>
      </div>

      {/* Bottom Sheet Pin Preview */}
      {!compact && (
        <Card className="border-[#1E3A5F] bg-[#0F1D36]">
          <CardContent className="flex flex-col gap-3 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar className="size-12 border-2 border-[#38BDF8]/60">
                  <AvatarFallback className="bg-[#13223D] text-xs font-bold text-[#F8FAFC]">
                    TA
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#F8FAFC]">
                      Tuấn Anh
                    </span>
                    <KycBadge label="KYC ✓" />
                  </div>
                  <span className="text-xs font-medium text-[#38BDF8]">
                    ⚡ Đang Lên Đèn • ~400m
                  </span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <Badge
                  variant="outline"
                  className="border-[#1E3A5F] bg-[#071124] text-[11px] text-[#CBD5E1]"
                >
                  🍸 Whisky
                </Badge>
                <Badge
                  variant="outline"
                  className="border-[#1E3A5F] bg-[#071124] text-[11px] text-[#CBD5E1]"
                >
                  😊 Chill nhẹ
                </Badge>
              </div>
            </div>
            <PrimaryGradientButton
              type="button"
              className="h-11 w-full rounded-full text-sm"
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
