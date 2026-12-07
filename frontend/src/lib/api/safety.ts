import { apiFetch } from "@/lib/api/client";
import type {
  PublicSafetyShare,
  RideHailingLinks,
  SafetyShareLinkResponse,
} from "@/lib/api/types";

export const safetyApi = {
  createShareLink(body: {
    matchId?: string;
    tableId?: string;
    venueName?: string;
    venueAddress?: string;
    checkInNow?: boolean;
  }) {
    return apiFetch<SafetyShareLinkResponse>("/safety/share-link", {
      method: "POST",
      body,
    });
  },

  getPublicShare(token: string) {
    return apiFetch<PublicSafetyShare>(`/safety/share-link/${token}`, {
      auth: false,
    });
  },

  rideLinks() {
    return apiFetch<RideHailingLinks>("/safety/ride-links");
  },

  report(body: {
    reportedUserId: string;
    matchId?: string;
    venueId?: string;
    reason: string;
    details?: string;
    blockUser?: boolean;
  }) {
    return apiFetch("/safety/reports", {
      method: "POST",
      body,
    });
  },
};
