"use client";

import * as React from "react";
import { ArrowLeft, Check, Clock, Laptop, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export const KYC_V3_BG = "#050B18";
export const KYC_V3_CYAN = "#2DD4EE";

export function KycV3Cta({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Button
      type="button"
      className={cn(
        "h-14 w-full rounded-2xl bg-[#2DD4EE] text-[17px] font-extrabold text-black hover:bg-[#38BDF8] disabled:bg-[#2DD4EE]/35 disabled:text-black/50",
        className,
      )}
      {...props}
    >
      {children}
    </Button>
  );
}

export function KycV3Shell({
  children,
  onBack,
  onClose,
  footer,
  className,
}: {
  children: React.ReactNode;
  onBack?: () => void;
  onClose?: () => void;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-dvh flex-col bg-[#050B18] px-6 pb-8 pt-3 text-white",
        className,
      )}
    >
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        {onBack ? (
          <div className="flex h-11 items-center">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onBack}
              aria-label="Quay lại"
              className="size-11 text-[#2DD4EE] hover:bg-white/5 hover:text-[#2DD4EE]"
            >
              <ArrowLeft className="size-6" strokeWidth={2.25} />
            </Button>
          </div>
        ) : (
          <div className="h-2" />
        )}

        <div className="mt-1 flex h-11 items-center justify-between">
          <p className="text-[22px] font-black tracking-wide text-white">
            YÊMATA
          </p>
          {onClose ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label="Đóng"
              className="size-11 text-white hover:bg-white/5 hover:text-white"
            >
              <X className="size-6" strokeWidth={2.25} />
            </Button>
          ) : (
            <span className="size-11" />
          )}
        </div>

        <div className="flex flex-1 flex-col">{children}</div>
        {footer ? <div className="mt-auto pt-6">{footer}</div> : null}
      </div>
    </div>
  );
}

export function KycScanFaceIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 72 72"
      fill="none"
      aria-hidden
      className={cn("size-[72px] text-[#2DD4EE]", className)}
    >
      <path
        d="M14 26V18.5C14 16 16 14 18.5 14H26"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M46 14H53.5C56 14 58 16 58 18.5V26"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M58 46V53.5C58 56 56 58 53.5 58H46"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M26 58H18.5C16 58 14 56 14 53.5V46"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="28" cy="33" r="2.4" fill="currentColor" />
      <circle cx="44" cy="33" r="2.4" fill="currentColor" />
      <path
        d="M29 44.5C31.4 47.2 34 48.4 36 48.4C38 48.4 40.6 47.2 43 44.5"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function KycHandoffDevicesIcon() {
  return (
    <div className="flex items-center gap-3 text-[#94A3B8]" aria-hidden>
      <Smartphone className="size-16" strokeWidth={1.4} />
      <span className="text-2xl font-light">→</span>
      <Laptop className="size-[72px]" strokeWidth={1.35} />
    </div>
  );
}

export function KycClockIcon() {
  return (
    <Clock
      className="size-[72px] text-white"
      strokeWidth={1.35}
      aria-hidden
    />
  );
}

export function KycSuccessMark() {
  return (
    <div className="flex size-[92px] items-center justify-center rounded-full border-[3px] border-[#2DD4EE]">
      <Check className="size-11 text-[#2DD4EE]" strokeWidth={2.4} />
    </div>
  );
}

export function KycFaceCircle({
  children,
  progress,
  tone = "cyan",
  className,
}: {
  children?: React.ReactNode;
  progress: number;
  tone?: "cyan" | "orange";
  className?: string;
}) {
  const size = 280;
  const stroke = 6;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, progress));
  const dash = (clamped / 100) * circumference;
  const color = tone === "orange" ? "#F59E0B" : "#2DD4EE";

  return (
    <div
      className={cn(
        "relative mx-auto size-[min(78vw,280px)] overflow-hidden",
        className,
      )}
    >
      <div className="absolute inset-[6px] overflow-hidden rounded-full bg-[#0A1220] [&>video]:size-full">
        {children}
      </div>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="pointer-events-none absolute inset-0 -rotate-90"
        aria-hidden
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#1B2A44"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
        />
      </svg>
    </div>
  );
}

export function KycConsentBlock({
  checked,
  onCheckedChange,
}: {
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
}) {
  const [usageOpen, setUsageOpen] = React.useState(false);

  return (
    <>
      <label className="flex cursor-pointer items-start gap-3">
        <Checkbox
          checked={checked}
          onCheckedChange={(value) => onCheckedChange(value === true)}
          aria-label="Tôi đồng ý dùng ảnh khuôn mặt để xác minh"
          className="mt-0.5 size-[18px] rounded-[4px] border-[#94A3B8] data-checked:border-[#2DD4EE] data-checked:bg-[#2DD4EE] data-checked:text-black"
        />
        <span className="text-[15px] leading-snug text-white">
          Tôi đồng ý dùng ảnh khuôn mặt để xác minh.
        </span>
      </label>
      <button
        type="button"
        onClick={() => setUsageOpen(true)}
        className="mt-3 w-fit text-[15px] text-[#7DD3FC] underline underline-offset-4"
      >
        Cách dùng dữ liệu
      </button>
      <Dialog open={usageOpen} onOpenChange={setUsageOpen}>
        <DialogContent
          showCloseButton
          overlayClassName="z-[90]"
          className="z-[90] border-[#1E3A6E] bg-[#071124] text-white sm:max-w-sm"
        >
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold text-white">
              Cách dùng dữ liệu
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed text-[#94A3B8]">
              Ảnh khuôn mặt chỉ dùng để xác minh 1:1 trên YÊMATA. Ứng dụng
              không lưu ảnh vào thư viện và không dùng cho mục đích khác.
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </>
  );
}
