import { CheckCircle2, MapPin, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { PrimaryGradientButton } from "@/components/atoms";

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
    <Card className="relative overflow-hidden rounded-2xl border-[#38BDF8] bg-[#0C1932] shadow-[0_0_36px_rgba(56,189,248,0.45)]">
      <img
        src="/assets/venues/venue-bar-bg.png"
        alt="Chốt Kèo"
        className="absolute inset-0 size-full object-cover opacity-20"
      />
      <CardContent className="relative z-10 flex flex-col items-center gap-2.5 p-5 text-center">
        <img
          src="/assets/icons/beer-cheers.png"
          alt="Chốt Kèo"
          className="size-14 object-contain drop-shadow-[0_0_16px_rgba(245,158,11,0.5)]"
        />
        <div className="text-lg font-extrabold text-[#F8FAFC]">Chốt Kèo 🍻</div>
        <div className="inline-flex items-center gap-1.5 text-xs text-[#CBD5E1]">
          <MapPin className="size-3.5 text-[#38BDF8]" />
          <span>{venueName}</span>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#38BDF8]">
          <Users className="size-3.5" />
          <span>{confirmedCount}</span>
        </div>
        <PrimaryGradientButton
          type="button"
          onClick={onConfirm}
          className="mt-1 h-11 w-full rounded-full text-sm"
        >
          <CheckCircle2 className="size-4" />
          <span>{confirmed ? "Đã Chốt Kèo ✓" : "Xác nhận đi"}</span>
        </PrimaryGradientButton>
      </CardContent>
    </Card>
  );
}
