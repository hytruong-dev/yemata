"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError, sessionsApi, type UpsertLiveSessionInput } from "@/lib/api";
import { getCurrentPosition } from "@/lib/geo";

export function useLiveSession() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["sessions", "live"],
    queryFn: async () => {
      const data = await sessionsApi.getLive();
      if ("isActive" in data && data.isActive === false && !("sessionId" in data)) {
        return null;
      }
      return data as Awaited<ReturnType<typeof sessionsApi.upsert>>;
    },
    retry: false,
  });

  const upsert = useMutation({
    mutationFn: async (partial?: Partial<UpsertLiveSessionInput>) => {
      const geo = await getCurrentPosition();
      const body: UpsertLiveSessionInput = {
        timeSlot: partial?.timeSlot ?? "now",
        vibeCategory: partial?.vibeCategory ?? "craft_beer",
        billPolicy: partial?.billPolicy ?? "campuchia",
        statusQuote: partial?.statusQuote ?? "Đang Lên Đèn trên ZÔMATE",
        lat: partial?.lat ?? geo.lat,
        lng: partial?.lng ?? geo.lng,
        districtName: partial?.districtName ?? "TP.HCM",
        searchRadiusMeters: partial?.searchRadiusMeters ?? 3000,
      };
      return sessionsApi.upsert(body);
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["sessions", "live"], data);
      toast.success("Đã bật Lên Đèn!");
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Không bật được Lên Đèn",
      );
    },
  });

  const end = useMutation({
    mutationFn: () => sessionsApi.end(),
    onSuccess: () => {
      queryClient.setQueryData(["sessions", "live"], null);
      toast.message("Đã tắt Lên Đèn");
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Không tắt được Lên Đèn",
      );
    },
  });

  const extend = useMutation({
    mutationFn: () => sessionsApi.extend(),
    onSuccess: (data) => {
      queryClient.setQueryData(["sessions", "live"], data);
      toast.success("Đã gia hạn thêm 2 giờ");
    },
  });

  const isActive = Boolean(query.data?.isActive);

  function formatRemaining(seconds?: number | null) {
    if (!seconds || seconds <= 0) return "00:00:00";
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
    toggle: async (next: boolean) => {
      if (next) await upsert.mutateAsync({});
      else await end.mutateAsync();
    },
  };
}
