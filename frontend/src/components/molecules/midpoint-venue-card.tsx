import { Check, MapPin, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface MidpointVenueItem {
  id: string;
  rank: number;
  name: string;
  distanceLabel: string;
  rating: number;
  category: string;
  imageUrl?: string;
}

export function MidpointVenueCard({
  venue,
  selected = false,
  onSelect,
}: {
  venue: MidpointVenueItem;
  selected?: boolean;
  onSelect?: () => void;
}) {
  return (
    <Card
      onClick={onSelect}
      className={cn(
        "cursor-pointer transition-all",
        selected
          ? "border-[#38BDF8]/80 bg-[#0F1D36] shadow-[0_0_28px_rgba(56,189,248,0.35)]"
          : "border-[#1E3A5F] bg-[#0F1D36]/75 hover:border-[#38BDF8]/50",
      )}
    >
      <CardContent className="flex items-center justify-between gap-3 p-3.5">
        <div className="flex items-center gap-3">
          <img
            src={venue.imageUrl ?? "/assets/venues/venue-biacraft.png"}
            alt={venue.name}
            className="size-12 shrink-0 rounded-xl border border-[#1E3A5F] object-cover"
          />
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <span className="flex size-5 items-center justify-center rounded-full bg-[#2563EB] text-[10px] font-bold text-[#F8FAFC]">
                {venue.rank}
              </span>
              <span className="text-sm font-bold text-[#F8FAFC]">{venue.name}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3 text-[#38BDF8]" />
                {venue.distanceLabel}
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                {venue.rating.toFixed(1)}
                <Star className="size-3 fill-[#F59E0B] text-[#F59E0B]" />
              </span>
              <span>•</span>
              <span>{venue.category}</span>
            </div>
          </div>
        </div>
        {selected && (
          <Badge className="shrink-0 bg-[#2563EB] text-[#F8FAFC] shadow-[0_0_12px_rgba(37,99,235,0.5)]">
            <span>Đã chọn</span>
            <Check className="size-3" />
          </Badge>
        )}
      </CardContent>
    </Card>
  );
}
