import { ShieldCheck, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function YemataMascot({ className }: { className?: string }) {
  return (
    <div className={cn("relative flex items-center justify-center", className)}>
      <div className="absolute size-24 rounded-full bg-[#38BDF8]/30 blur-xl" />
      <img
        src="/assets/icons/mascot-zomate.png"
        alt="YÊMATA Mascot"
        className="relative size-28 object-contain drop-shadow-[0_0_24px_rgba(56,189,248,0.65)]"
      />
    </div>
  );
}

export function YemataLogo({
  size = "md",
  showIcon = false,
  className,
}: {
  size?: "sm" | "md" | "lg";
  showIcon?: boolean;
  className?: string;
}) {
  const sizes = {
    sm: "text-xl",
    md: "text-2xl",
    lg: "text-4xl",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-extrabold tracking-tight select-none",
        sizes[size],
        className,
      )}
    >
      {showIcon && (
        <img
          src="/assets/icons/logo-z.png"
          alt="YÊMATA"
          className="size-8 rounded-lg object-contain drop-shadow-[0_0_14px_rgba(56,189,248,0.65)]"
        />
      )}
      <span className="bg-gradient-to-r from-[#E0F2FE] via-[#38BDF8] to-[#2563EB] bg-clip-text text-transparent drop-shadow-[0_0_20px_rgba(56,189,248,0.5)]">
        YÊMATA
      </span>
    </span>
  );
}

export function KycBadge({
  label = "KYC ✓",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "border-[#38BDF8]/50 bg-[#0F1D36]/90 text-[#38BDF8] shadow-[0_0_14px_rgba(56,189,248,0.28)] backdrop-blur-md",
        className,
      )}
    >
      <ShieldCheck className="size-3.5 text-[#38BDF8]" />
      <span>{label}</span>
    </Badge>
  );
}

export function TrustScoreBadge({
  score = 4.9,
  className,
}: {
  score?: number;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "border-[#38BDF8]/35 bg-[#13223D]/95 text-[#F8FAFC] shadow-[0_0_12px_rgba(37,99,235,0.25)]",
        className,
      )}
    >
      <Star className="size-3.5 fill-[#F59E0B] text-[#F59E0B]" />
      <span>Trust {score.toFixed(1)}★</span>
    </Badge>
  );
}

export function LiveCountdownPill({
  timeLeft = "05:42:18",
  className,
}: {
  timeLeft?: string;
  className?: string;
}) {
  return (
    <Badge
      className={cn(
        "border border-[#38BDF8]/50 bg-[#071124]/85 px-3 py-1 text-xs font-semibold text-[#F8FAFC] shadow-[0_0_16px_rgba(56,189,248,0.3)]",
        className,
      )}
    >
      <span className="size-2 rounded-full bg-red-500 animate-pulse" />
      <span>LIVE • Còn {timeLeft}</span>
    </Badge>
  );
}
