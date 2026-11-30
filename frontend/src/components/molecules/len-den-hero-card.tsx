"use client";

import * as React from "react";
import { MapPin } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { LiveCountdownPill } from "@/components/atoms";

export function LenDenHeroCard({
  area = "Quận 1, TP.HCM",
  timeLeft = "05:42:18",
}: {
  area?: string;
  timeLeft?: string;
}) {
  const [active, setActive] = React.useState(true);

  return (
    <Card className="overflow-hidden border-[#38BDF8]/70 bg-gradient-to-br from-[#1D4ED8] via-[#1E3A8A] to-[#0F1D36] text-[#F8FAFC] shadow-[0_0_36px_rgba(56,189,248,0.45)]">
      <CardContent className="flex items-center gap-4 p-5">
        <div className="flex size-20 shrink-0 items-center justify-center rounded-2xl border border-[#38BDF8]/40 bg-[#071124]/45 p-1 shadow-[0_0_24px_rgba(56,189,248,0.4)]">
          <img
            src="/assets/icons/radar-tower.png"
            alt="Lên Đèn Radar"
            className="size-16 object-contain"
          />
        </div>

        <div className="flex flex-1 flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold tracking-tight">
              Trạng thái Lên Đèn
            </h2>
            <Switch
              checked={active}
              onCheckedChange={setActive}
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
