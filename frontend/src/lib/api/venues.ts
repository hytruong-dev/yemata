import { apiFetch, toQuery } from "@/lib/api/client";
import type { VenueRecommendation } from "@/lib/api/types";

export const venuesApi = {
  nearby(params: { lat: number; lng: number; radius?: number }) {
    return apiFetch<{ venues: VenueRecommendation[] }>(
      `/venues/nearby${toQuery(params)}`,
    );
  },

  midpoint(params: {
    latA: number;
    lngA: number;
    latB: number;
    lngB: number;
  }) {
    return apiFetch<{
      midpoint: { lat: number; lng: number };
      venues: VenueRecommendation[];
    }>(`/venues/midpoint${toQuery(params)}`);
  },
};
