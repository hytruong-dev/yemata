"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ApiError,
  sessionsApi,
  type ExtendLiveSessionResponse,
  type LiveSession,
  type UpsertLiveSessionInput,
} from "@/lib/api";
import { GeoAccessError } from "@/lib/geo";
import { isFaceKycGateError } from "@/lib/kyc-messages";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";

function remainingFromExpiresAt(expiresAt?: string | null) {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (Number.isNaN(ms)) return null;
  return Math.max(0, Math.floor(ms / 1000));
}

function normalizeLiveSession(data: unknown): LiveSession | null {
  if (!data || typeof data !== "object") return null;

  const record = data as Record<string, unknown>;

  if ("session" in record) {
    if (record.isActive === false || !record.session) return null;
    const session = record.session as Record<string, unknown>;
    const expiresAt =
      typeof session.expiresAt === "string" ? session.expiresAt : null;
    return {
      ...(session as unknown as LiveSession),
      isActive: true,
      createdAt:
        typeof session.createdAt === "string" ? session.createdAt : null,
      remainingSeconds: remainingFromExpiresAt(expiresAt),
    };
  }

  if (record.isActive === false && !("sessionId" in record)) {
    return null;
  }

  const session = record as unknown as LiveSession;
  return {
    ...session,
    isActive: session.isActive ?? true,
    remainingSeconds:
      session.remainingSeconds ?? remainingFromExpiresAt(session.expiresAt),
  };
}

export function useLiveSession() {
  const queryClient = useQueryClient();
  const { ensureFaceKyc } = useFaceKycGate();

  const query = useQuery({
    queryKey: ["sessions", "live"],
    queryFn: async () => {
      const data = await sessionsApi.getLive();
      return normalizeLiveSession(data);
    },
    retry: false,
    refetchInterval: (q) => (q.state.data?.isActive ? 30_000 : false),
  });

  React.useEffect(() => {
    if (!query.data?.isActive || !query.data.expiresAt) return;

    const tick = () => {
      queryClient.setQueryData(
        ["sessions", "live"],
        (prev: LiveSession | null | undefined) => {
          if (!prev?.expiresAt) return prev ?? null;
          return {
            ...prev,
            remainingSeconds: remainingFromExpiresAt(prev.expiresAt),
          };
        },
      );
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [query.data?.isActive, query.data?.expiresAt, queryClient]);

  const upsert = useMutation({
    mutationFn: async (partial?: Partial<UpsertLiveSessionInput>) => {
      if (partial?.lat == null || partial?.lng == null) {
        throw new GeoAccessError("unavailable");
      }

      const body: UpsertLiveSessionInput = {
        timeSlot: partial.timeSlot ?? "tonight",
        vibeCategory: partial.vibeCategory ?? "craft_beer",
        billPolicy: partial.billPolicy ?? "campuchia",
        statusQuote: partial.statusQuote ?? "Đang Lên Đèn trên YÊMATA",
        lat: partial.lat,
        lng: partial.lng,
        districtName: partial.districtName ?? "TP.HCM",
        searchRadiusMeters: partial.searchRadiusMeters ?? 3000,
        tonightSelfieUrl: partial.tonightSelfieUrl,
      };

      try {
        return await sessionsApi.upsert(body);
      } catch (error) {
        if (!isFaceKycGateError(error)) throw error;
        const ok = await ensureFaceKyc({
          force: true,
          message: error.message,
        });
        if (!ok) throw error;
        return sessionsApi.upsert(body);
      }
    },
    onSuccess: (data) => {
      queryClient.setQueryData(
        ["sessions", "live"],
        normalizeLiveSession({ ...data, isActive: true }),
      );
    },
    onError: (error) => {
      if (isFaceKycGateError(error)) return;
      if (error instanceof GeoAccessError) return;
      if (
        error instanceof ApiError &&
        (error.code === "KYC_FACE_MISMATCH" ||
          error.code === "KYC_FACE_NOT_ENROLLED" ||
          error.code === "KYC_FACE_NOT_DETECTED" ||
          error.code === "KYC_FACE_MULTIPLE" ||
          error.code === "KYC_FACE_LOW_QUALITY")
      ) {
        return;
      }
      toast.error(
        error instanceof ApiError ? error.message : "Không bật được Lên Đèn",
      );
    },
  });

  const end = useMutation({
    mutationFn: () => sessionsApi.end(),
    onSuccess: () => {
      queryClient.setQueryData(["sessions", "live"], null);
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Không tắt được Lên Đèn",
      );
    },
  });

  const extend = useMutation({
    mutationFn: async () => {
      try {
        return await sessionsApi.extend();
      } catch (error) {
        if (!isFaceKycGateError(error)) throw error;
        const ok = await ensureFaceKyc({
          force: true,
          message: error.message,
        });
        if (!ok) throw error;
        return sessionsApi.extend();
      }
    },
    onSuccess: async (data: ExtendLiveSessionResponse) => {
      queryClient.setQueryData(
        ["sessions", "live"],
        (prev: LiveSession | null | undefined) => {
          if (!prev) {
            return normalizeLiveSession({
              sessionId: data.sessionId,
              isActive: true,
              expiresAt: data.expiresAt,
              timeSlot: "tonight",
              vibeCategory: "craft_beer",
              billPolicy: "campuchia",
              searchRadiusMeters: 3000,
            });
          }
          return {
            ...prev,
            isActive: true,
            sessionId: data.sessionId || prev.sessionId,
            expiresAt: data.expiresAt,
            remainingSeconds: remainingFromExpiresAt(data.expiresAt),
          };
        },
      );
      await queryClient.invalidateQueries({ queryKey: ["sessions", "live"] });
    },
    onError: (error) => {
      if (isFaceKycGateError(error)) return;
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Không gia hạn được phiên Lên Đèn",
      );
    },
  });

  const isActive = Boolean(query.data?.isActive);

  function formatRemaining(seconds?: number | null) {
    if (seconds == null || seconds <= 0) return "00:00:00";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
  }

  return {
    query,
    upsert,
    end,
    extend,
    isActive,
    session: query.data,
    timeLeft: formatRemaining(query.data?.remainingSeconds),
    area: query.data?.districtName || "TP.HCM",
    toggle: async (
      next: boolean,
      partial?: Partial<UpsertLiveSessionInput>,
    ) => {
      if (next) await upsert.mutateAsync(partial ?? {});
      else await end.mutateAsync();
    },
  };
}
