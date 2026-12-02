import { apiFetch, toQuery } from "@/lib/api/client";
import type { DiscoveryFeed, Gender, TimeSlot, VibeCategory } from "@/lib/api/types";

export type DiscoveryQuery = {
  radius?: number;
  vibe?: VibeCategory | "all";
  timeSlot?: TimeSlot | "all";
  gender?: Gender | "all";
  kycOnly?: boolean;
  limit?: number;
};

export const discoveryApi = {
  feed(query: DiscoveryQuery = {}) {
    return apiFetch<DiscoveryFeed>(`/discovery/feed${toQuery(query)}`);
  },
};
