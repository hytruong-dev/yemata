import { CheckCircle2, MapPin, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { ClinkingBeersSvg, PrimaryGradientButton } from "@/components/atoms";
import { DEMO_MEDIA } from "@/lib/demo-media";

export function ChotKeoActionCard({
  venueName = "BiaCraft Artisan Ales • 21:30",
  confirmedCount = "2/2 người đã xác nhận",
  confirmed = true,
  onConfirm,
}: {
  venueName?: string;
  confirmedCount?: string;
  confirmed?: boolean;
  onConfirm?: () => void;
}) {
  return (
    <Card className="zomate-neon-card relative overflow-hidden rounded-3xl border-0">
      <img
        src={DEMO_MEDIA.venues.rooftopNight}
        alt="Nightlife"
        className="pointer-events-none absolute inset-0 size-full object-cover opacity-20 mix-blend-luminosity"
      />
      <CardContent className="relative z-10 flex flex-col items-center gap-2.5 p-5 text-center">
        <div className="flex size-16 items-center justify-center rounded-full border border-[#38BDF8]/50 bg-[#071124]/60 shadow-[0_0_24px_rgba(56,189,248,0.4)]">
          <ClinkingBeersSvg className="size-12" />
        </div>
        <div className="text-xl font-black text-[#F8FAFC]">Chốt Kèo 🍻</div>
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E2E8F0]">
          <MapPin className="size-3.5 text-[#38BDF8]" />
          <span>{venueName}</span>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#38BDF8]">
          <Users className="size-3.5" />
          <span>{confirmedCount}</span>
        </div>
        <PrimaryGradientButton
          type="button"
          onClick={onConfirm}
          className="zomate-cta mt-1 h-11 w-full rounded-full text-sm font-bold"
        >
          <CheckCircle2 className="size-4" />
          <span>{confirmed ? "Đã Chốt Kèo ✓" : "Xác nhận đi"}</span>
        </PrimaryGradientButton>
      </CardContent>
    </Card>
  );
}
