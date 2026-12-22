import type { BillPolicy, TimeSlot, VibeCategory } from "@/lib/api/types";
import { DEMO_MEDIA } from "@/lib/demo-media";

export const DISCOVER_RADIUS_STEPS = [3000, 5000, 8000, 15000] as const;

export function formatDiscoverDistance(meters?: number | null) {
  if (meters == null || Number.isNaN(meters)) return "Gần bạn";
  if (meters < 500) return "< 0.5 km";
  return `${(meters / 1000).toFixed(1).replace(".", ",")} km`;
}

export function formatTimeSlotLabel(slot?: TimeSlot | "all" | null) {
  if (slot === "now") return "Bây giờ";
  if (slot === "late_night") return "Đêm muộn";
  if (slot === "tonight") return "19:00";
  return "19:00";
}

export function formatBillPolicy(policy?: BillPolicy | null) {
  if (policy === "host_round_1") return "Chủ đài";
  if (policy === "looking_for_treat") return "Được mời";
  return "Chia đều";
}

export function vibeFoodLabel(vibe?: VibeCategory | null) {
  switch (vibe) {
    case "hotpot_spirits":
      return "lẩu";
    case "seafood_street":
      return "hải sản";
    case "soju_bbq":
      return "nướng";
    case "cocktail_bar":
      return "cocktail";
    default:
      return "bia";
  }
}

export function pairCardTitle(input: {
  statusQuote?: string | null;
  vibeCategory?: VibeCategory | null;
}) {
  const quote = input.statusQuote?.trim();
  if (quote && quote.length <= 28) return quote;
  return `Tìm bạn ăn ${vibeFoodLabel(input.vibeCategory)}`;
}

export function tableCoverForVibe(vibe?: VibeCategory | null) {
  switch (vibe) {
    case "hotpot_spirits":
      return DEMO_MEDIA.venues.pasteur;
    case "cocktail_bar":
      return DEMO_MEDIA.venues.ginHouse;
    case "soju_bbq":
      return DEMO_MEDIA.venues.rooftopNight;
    default:
      return DEMO_MEDIA.venues.biaCraft;
  }
}

export function nextDiscoverRadius(currentMeters: number) {
  return DISCOVER_RADIUS_STEPS.find((step) => step > currentMeters) ?? null;
}

export function formatRadiusKm(meters: number) {
  return `${Math.round(meters / 1000)} km`;
}

export function tableMatchesTimeSlot(
  expiresAt: string | undefined,
  slot: TimeSlot | "all",
) {
  if (slot === "all" || !expiresAt) return true;
  const hour = new Date(expiresAt).getHours();
  if (Number.isNaN(hour)) return true;
  if (slot === "now") return true;
  if (slot === "tonight") return hour >= 17 && hour <= 22;
  return hour >= 22 || hour < 4;
}

export function tonightAt1900Iso() {
  const date = new Date();
  date.setHours(19, 0, 0, 0);
  if (date.getTime() < Date.now()) {
    date.setDate(date.getDate() + 1);
  }
  return date.toISOString();
}
