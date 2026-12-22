import type { VenueRecommendation } from "@/lib/api";

const MATCH_STORAGE_KEY = "yemata.lastMatch";

export function persistMatchResult(payload: {
  matchId: string;
  venues: VenueRecommendation[];
  partnerName?: string;
}) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(MATCH_STORAGE_KEY, JSON.stringify(payload));
}

export function readMatchResult() {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(MATCH_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as {
      matchId: string;
      venues: VenueRecommendation[];
      partnerName?: string;
    };
  } catch {
    return null;
  }
}
