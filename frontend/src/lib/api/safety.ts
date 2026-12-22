import { apiFetch, toQuery } from "@/lib/api/client";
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

  rideLinks(params: { name?: string; lat?: number; lng?: number } = {}) {
    return apiFetch<RideHailingLinks>(`/safety/ride-links${toQuery(params)}`);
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

  blockUser(blockedUserId: string) {
    return apiFetch<{ blocked: boolean; blockedUserId: string; message: string }>(
      "/safety/blocks",
      {
        method: "POST",
        body: { blockedUserId },
      },
    );
  },

  listBlocks() {
    return apiFetch<
      Array<{
        blockedUserId: string;
        displayName: string;
        avatarUrl: string | null;
      }>
    >("/safety/blocks");
  },

  unblockUser(blockedUserId: string) {
    return apiFetch<{
      unblocked: boolean;
      blockedUserId: string;
      message: string;
    }>(`/safety/blocks/${blockedUserId}`, {
      method: "DELETE",
    });
  },
};
