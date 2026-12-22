"use client";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { formatRadiusKm } from "@/lib/discover-format";
import type { TimeSlot } from "@/lib/api";
import { cn } from "@/lib/utils";

export type DiscoverFilters = {
  radiusMeters: number;
  timeSlot: TimeSlot | "all";
  kycOnly: boolean;
};

const TIME_CHIPS: { value: TimeSlot; label: string }[] = [
  { value: "now", label: "Bây giờ" },
  { value: "tonight", label: "Tối nay" },
  { value: "late_night", label: "Đêm muộn" },
];

export function DiscoverFilterSheet({
  open,
  onOpenChange,
  value,
  onChange,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: DiscoverFilters;
  onChange: (next: DiscoverFilters) => void;
  onApply: () => void;
}) {
  const radiusKm = Math.round(value.radiusMeters / 1000);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        overlayClassName="bg-black/55"
        className="rounded-t-[28px] border-0 bg-[#0B1628] px-5 pb-8 pt-3 text-white"
      >
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-white/20" />
        <SheetHeader className="p-0">
          <SheetTitle className="text-[28px] font-extrabold text-white">
            Bộ lọc
          </SheetTitle>
        </SheetHeader>

        <div className="mt-5 flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between text-[15px]">
              <span>Khoảng cách</span>
              <span className="font-semibold">{formatRadiusKm(value.radiusMeters)}</span>
            </div>
            <Slider
              min={1}
              max={15}
              step={1}
              value={[radiusKm]}
              onValueChange={(next) => {
                const km = Array.isArray(next) ? next[0] : next;
                onChange({
                  ...value,
                  radiusMeters: Math.min(15000, Math.max(1000, Number(km) * 1000)),
                });
              }}
              className="**:data-[slot=slider-range]:bg-[#2DD4EE] **:data-[slot=slider-thumb]:size-5 **:data-[slot=slider-thumb]:border-[#2DD4EE] **:data-[slot=slider-thumb]:bg-white **:data-[slot=slider-track]:h-1.5 **:data-[slot=slider-track]:bg-white/20"
            />
          </div>

          <ToggleGroup
            value={value.timeSlot === "all" ? [] : [value.timeSlot]}
            onValueChange={(next) => {
              const selected = Array.isArray(next) ? next[0] : next;
              onChange({
                ...value,
                timeSlot: (selected as TimeSlot) || "all",
              });
            }}
            className="grid w-full grid-cols-3 gap-2"
          >
            {TIME_CHIPS.map((chip) => (
              <ToggleGroupItem
                key={chip.value}
                value={chip.value}
                className={cn(
                  "h-11 rounded-full border border-white/20 bg-transparent text-[14px] font-semibold text-white hover:bg-white/5 hover:text-white",
                  "data-[pressed]:border-[#2DD4EE] data-[pressed]:bg-[#2DD4EE]/10 data-[pressed]:text-[#2DD4EE]",
                  "aria-pressed:border-[#2DD4EE] aria-pressed:bg-[#2DD4EE]/10 aria-pressed:text-[#2DD4EE]",
                )}
              >
                {chip.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          <div className="flex items-center justify-between">
            <span className="text-[16px] font-medium">Đã xác minh</span>
            <Switch
              checked={value.kycOnly}
              onCheckedChange={(checked) =>
                onChange({ ...value, kycOnly: Boolean(checked) })
              }
              className="data-checked:bg-[#2DD4EE]"
              aria-label="Đã xác minh"
            />
          </div>

          <Button
            type="button"
            onClick={onApply}
            className="h-12 w-full rounded-2xl bg-[#2DD4EE] text-[16px] font-extrabold text-black hover:bg-[#38BDF8]"
          >
            Xem kết quả
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
