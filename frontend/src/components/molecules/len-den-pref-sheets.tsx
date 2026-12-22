"use client";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { TimeSlot } from "@/lib/api/types";
import {
  formatLenDenRadiusKm,
  LENDEN_FREE_RADIUS_STEPS,
  LENDEN_PLUS_RADIUS_STEPS,
} from "@/lib/len-den-prefs";
import { cn } from "@/lib/utils";

const TIME_CHIPS: { value: TimeSlot; label: string }[] = [
  { value: "now", label: "Bây giờ" },
  { value: "tonight", label: "Tối nay" },
  { value: "late_night", label: "Đêm muộn" },
];

const chipClass = cn(
  "h-11 rounded-full border border-white/20 bg-transparent text-[14px] font-semibold text-white hover:bg-white/5 hover:text-white",
  "data-[pressed]:border-[#2DD4EE] data-[pressed]:bg-[#2DD4EE]/10 data-[pressed]:text-[#2DD4EE]",
  "aria-pressed:border-[#2DD4EE] aria-pressed:bg-[#2DD4EE]/10 aria-pressed:text-[#2DD4EE]",
);

export function LenDenTimeSheet({
  open,
  onOpenChange,
  value,
  onChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: TimeSlot;
  onChange: (next: TimeSlot) => void;
}) {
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
            Thời gian
          </SheetTitle>
        </SheetHeader>
        <ToggleGroup
          value={[value]}
          onValueChange={(next) => {
            const selected = Array.isArray(next) ? next[0] : next;
            if (
              selected === "now" ||
              selected === "tonight" ||
              selected === "late_night"
            ) {
              onChange(selected);
              onOpenChange(false);
            }
          }}
          className="mt-5 grid w-full grid-cols-3 gap-2"
        >
          {TIME_CHIPS.map((chip) => (
            <ToggleGroupItem
              key={chip.value}
              value={chip.value}
              className={chipClass}
            >
              {chip.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </SheetContent>
    </Sheet>
  );
}

export function LenDenRadiusSheet({
  open,
  onOpenChange,
  value,
  isPlus,
  onChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: number;
  isPlus: boolean;
  onChange: (next: number) => void;
}) {
  const steps = isPlus ? LENDEN_PLUS_RADIUS_STEPS : LENDEN_FREE_RADIUS_STEPS;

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
            Bán kính
          </SheetTitle>
        </SheetHeader>
        <div className="mt-5 grid grid-cols-2 gap-2">
          {steps.map((meters) => {
            const active = value === meters;
            return (
              <Button
                key={meters}
                type="button"
                variant="outline"
                onClick={() => {
                  onChange(meters);
                  onOpenChange(false);
                }}
                className={cn(
                  "h-12 rounded-2xl border-white/20 bg-transparent text-[15px] font-semibold text-white hover:bg-white/5 hover:text-white",
                  active &&
                    "border-[#2DD4EE] bg-[#2DD4EE]/10 text-[#2DD4EE] hover:bg-[#2DD4EE]/10 hover:text-[#2DD4EE]",
                )}
              >
                {formatLenDenRadiusKm(meters)}
              </Button>
            );
          })}
        </div>
      </SheetContent>
    </Sheet>
  );
}
