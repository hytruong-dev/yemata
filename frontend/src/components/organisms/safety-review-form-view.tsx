"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ApiError, matchesApi } from "@/lib/api";
import { relativeMeetupDay, safetyVibeTitle } from "@/lib/safety-format";

const BADGES = [
  { id: "punctual", label: "Đúng giờ" },
  { id: "fair_split", label: "Sòng phẳng" },
  { id: "no_pressure", label: "Không ép uống" },
] as const;

export function SafetyReviewFormView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const matchId = searchParams.get("matchId") ?? "";
  const [didMeet, setDidMeet] = React.useState(true);
  const [selected, setSelected] = React.useState<string[]>([]);

  const matchesQuery = useQuery({
    queryKey: ["matches"],
    queryFn: () => matchesApi.list(),
  });
  const match = (matchesQuery.data ?? []).find((item) => item.id === matchId);
  const subtitle = match
    ? `${safetyVibeTitle(match.venue?.vibeCategory)} · ${relativeMeetupDay(match.scheduledTime)}`
    : "Cuộc hẹn";

  const reviewMutation = useMutation({
    mutationFn: () =>
      matchesApi.review(matchId, {
        didMeet,
        positiveBadges: didMeet ? selected : [],
      }),
    onSuccess: () => {
      toast.success("Đã gửi đánh giá");
      router.back();
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Không gửi được đánh giá",
      );
    },
  });

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-[#050B18] px-5 pb-8 pt-4 text-white">
      <button
        type="button"
        aria-label="Quay lại"
        onClick={() => router.back()}
        className="flex size-10 items-center justify-start text-white"
      >
        <ArrowLeft className="size-6" />
      </button>
      <p className="mt-6 text-[22px] font-black tracking-tight">YÊMATA</p>
      <h1 className="mt-7 text-[34px] font-black leading-tight">
        Buổi gặp thế nào?
      </h1>
      <p className="mt-2 text-[16px] text-[#94A3B8]">{subtitle}</p>

      {!matchId ? (
        <p className="mt-8 text-sm text-[#94A3B8]">Cần chọn kèo để đánh giá.</p>
      ) : (
        <>
          <div className="mt-8 flex rounded-full bg-[#122033] p-1">
            <button
              type="button"
              onClick={() => setDidMeet(true)}
              className={`h-12 flex-1 rounded-full text-[16px] font-bold ${
                didMeet ? "bg-[#2DD4EE] text-black" : "text-white"
              }`}
            >
              Đã gặp
            </button>
            <button
              type="button"
              onClick={() => setDidMeet(false)}
              className={`h-12 flex-1 rounded-full text-[16px] font-bold ${
                didMeet ? "text-white" : "bg-[#2DD4EE] text-black"
              }`}
            >
              Không gặp
            </button>
          </div>

          {didMeet ? (
            <div className="mt-6 flex flex-wrap gap-3">
              {BADGES.map((badge) => {
                const active = selected.includes(badge.id);
                return (
                  <button
                    key={badge.id}
                    type="button"
                    onClick={() =>
                      setSelected((prev) =>
                        prev.includes(badge.id)
                          ? prev.filter((id) => id !== badge.id)
                          : [...prev, badge.id],
                      )
                    }
                    className={`rounded-full px-4 py-2 text-[14px] font-semibold ${
                      active
                        ? "bg-[#2DD4EE] text-black"
                        : "bg-[#122033] text-white"
                    }`}
                  >
                    {badge.label}
                  </button>
                );
              })}
            </div>
          ) : null}

          <div className="mt-auto flex flex-col items-center gap-5 pt-16">
            <Button
              type="button"
              disabled={reviewMutation.isPending}
              onClick={() => reviewMutation.mutate()}
              className="h-14 w-full rounded-2xl bg-[#2DD4EE] text-[18px] font-extrabold text-black hover:bg-[#2DD4EE]/90"
            >
              Gửi đánh giá
            </Button>
            <button
              type="button"
              onClick={() => {
                const userId = match?.partner?.id;
                const query = new URLSearchParams();
                if (userId) query.set("userId", userId);
                query.set("matchId", matchId);
                router.push(`/safety/report?${query.toString()}`);
              }}
              className="text-[16px] font-medium text-white underline underline-offset-4"
            >
              Báo cáo
            </button>
          </div>
        </>
      )}
    </div>
  );
}
