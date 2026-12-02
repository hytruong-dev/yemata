import { apiFetch } from "@/lib/api/client";
import type {
  BillPolicy,
  LiveSession,
  TimeSlot,
  VibeCategory,
} from "@/lib/api/types";

export type UpsertLiveSessionInput = {
  timeSlot: TimeSlot;
  vibeCategory: VibeCategory;
  billPolicy: BillPolicy;
  statusQuote?: string;
  lat: number;
  lng: number;
  districtName?: string;
  searchRadiusMeters?: number;
};

export const sessionsApi = {
  getLive() {
    return apiFetch<LiveSession | { isActive: false }>("/sessions/live");
  },

  upsert(body: UpsertLiveSessionInput) {
    return apiFetch<LiveSession>("/sessions/live", {
      method: "POST",
      body,
    });
  },

  extend() {
    return apiFetch<LiveSession>("/sessions/live/extend", {
      method: "POST",
    });
  },

  end() {
    return apiFetch<{ message?: string; isActive?: boolean }>(
      "/sessions/live",
      { method: "DELETE" },
    );
  },
};
