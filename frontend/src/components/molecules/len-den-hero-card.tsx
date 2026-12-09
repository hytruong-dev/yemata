"use client";

import { MapPin } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import {
  LiveCountdownPill,
  RadarTowerSvg,
  SaigonSkylineSvg,
} from "@/components/atoms";

export function LenDenHeroCard({
  area = "Quận 1, TP.HCM",
  timeLeft = "05:42:18",
  active = true,
  busy = false,
  onActiveChange,
}: {
  area?: string;
  timeLeft?: string;
  active?: boolean;
  busy?: boolean;
  onActiveChange?: (next: boolean) => void;
}) {
  return (
    <Card className="yemata-neon-card relative overflow-hidden rounded-2xl border-0 text-[#F8FAFC]">
      <SaigonSkylineSvg className="absolute inset-x-0 bottom-0 h-16 w-full opacity-60" />
      <CardContent className="relative z-10 flex items-center gap-3.5 p-4">
        <RadarTowerSvg className="size-20" />

        <div className="flex flex-1 flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold tracking-tight">
              Trạng thái Lên Đèn
            </h2>
            <Switch
              checked={active}
              disabled={busy}
              onCheckedChange={(next) => onActiveChange?.(next)}
              aria-label="Bật hoặc tắt trạng thái Lên Đèn"
            />
          </div>

          <div>
            {active ? (
              <LiveCountdownPill timeLeft={timeLeft} />
            ) : (
              <span className="text-xs text-blue-100">
                Đang tắt chế độ Lên Đèn
              </span>
            )}
          </div>

          <p className="inline-flex items-center gap-1 text-xs text-blue-100">
            <MapPin className="size-3.5 text-[#38BDF8]" />
            <span>
              {active
                ? `Đang hiển thị tại ${area}`
                : "Bật lên để xuất hiện trên Radar tối nay"}
            </span>
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
