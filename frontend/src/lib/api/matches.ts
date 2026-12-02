import { apiFetch } from "@/lib/api/client";
import type { MatchListItem } from "@/lib/api/types";

export const matchesApi = {
  list() {
    return apiFetch<{ matches: MatchListItem[] } | MatchListItem[]>(
      "/matches",
    ).then((data) => (Array.isArray(data) ? data : data.matches ?? []));
  },

  confirmVenue(
    matchId: string,
    body: { venueId: string; scheduledTime: string },
  ) {
    return apiFetch(`/matches/${matchId}/confirm-venue`, {
      method: "PATCH",
      body,
    });
  },

  review(
    matchId: string,
    body: {
      didMeet: boolean;
      positiveBadges?: string[];
      negativeFlag?: string;
    },
  ) {
    return apiFetch(`/matches/${matchId}/review`, {
      method: "POST",
      body,
    });
  },
};
