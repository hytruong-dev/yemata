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
  /** Optional tonight check-in selfie → Live Badge "Vừa xác thực tối nay ✓" */
  tonightSelfieUrl?: string;
};

export type LiveSessionGetResponse =
  | LiveSession
  | { isActive: false; session?: null }
  | { isActive: true; session: Omit<LiveSession, "isActive" | "remainingSeconds"> };

export type ExtendLiveSessionResponse = {
  sessionId: string;
  extendedByHours: number;
  expiresAt: string;
};

export const sessionsApi = {
  getLive() {
    return apiFetch<LiveSessionGetResponse>("/sessions/live");
  },

  upsert(body: UpsertLiveSessionInput) {
    return apiFetch<LiveSession>("/sessions/live", {
      method: "POST",
      body,
    });
  },

  extend() {
    return apiFetch<ExtendLiveSessionResponse>("/sessions/live/extend", {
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
