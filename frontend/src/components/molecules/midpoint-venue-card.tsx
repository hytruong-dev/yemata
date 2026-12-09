import { Check, ChevronRight, MapPin, Star } from "lucide-react";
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
  image?: string;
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
        "cursor-pointer rounded-2xl transition-all",
        selected
          ? "yemata-neon-card border-0"
          : "yemata-glass border-0 hover:border-[#38BDF8]/50",
      )}
    >
      <CardContent className="flex items-center justify-between gap-3 p-3">
        <div className="flex items-center gap-3">
          {venue.image ? (
            <img
              src={venue.image}
              alt={venue.name}
              className="size-13 shrink-0 rounded-xl border border-[#38BDF8]/40 object-cover"
            />
          ) : null}
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-[11px] font-bold text-[#F8FAFC]">
                {venue.rank}
              </span>
              <span className="text-sm font-bold text-[#F8FAFC]">
                {venue.name}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#CBD5E1]">
              <span className="inline-flex items-center gap-0.5">
                <MapPin className="size-3 text-[#38BDF8]" />
                {venue.distanceLabel}
              </span>
              <span>|</span>
              <span className="inline-flex items-center gap-0.5">
                <Star className="size-3 fill-[#F59E0B] text-[#F59E0B]" />
                {venue.rating.toFixed(1)}
              </span>
              <span>|</span>
              <span>{venue.category}</span>
            </div>
          </div>
        </div>

        {selected ? (
          <Badge className="yemata-cta shrink-0 rounded-full border-0 px-3 py-1 text-xs font-bold text-[#F8FAFC]">
            <span>Đã chọn</span>
            <Check className="size-3.5" />
          </Badge>
        ) : (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-[#1E3A6E] bg-[#071124] text-[#94A3B8]">
            <ChevronRight className="size-4" />
          </span>
        )}
      </CardContent>
    </Card>
  );
}
