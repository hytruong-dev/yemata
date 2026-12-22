"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DEMO_MEDIA } from "@/lib/demo-media";
import {
  formatTimeSlotLabel,
  vibeFoodLabel,
} from "@/lib/discover-format";
import { persistMatchResult } from "@/lib/match-storage";
import {
  ApiError,
  swipesApi,
  type IncomingInvite,
  type SwipeAction,
} from "@/lib/api";
import { isFaceKycGateError } from "@/lib/kyc-messages";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";

function inviteSubtitle(invite: IncomingInvite) {
  const food = vibeFoodLabel(invite.vibeCategory);
  const dish = food.charAt(0).toUpperCase() + food.slice(1);
  return `${dish} · ${formatTimeSlotLabel("tonight")}`;
}

export function IncomingInvitesView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { ensureFaceKyc } = useFaceKycGate();

  const incomingQuery = useQuery({
    queryKey: ["swipes", "incoming"],
    queryFn: () => swipesApi.incoming(),
  });

  const invites = incomingQuery.data?.invites ?? [];

  const decideMutation = useMutation({
    mutationFn: async (input: {
      invite: IncomingInvite;
      action: SwipeAction;
    }) => {
      if (input.action === "like") {
        const kycOk = await ensureFaceKyc();
        if (!kycOk) throw new Error("Cần xác thực khuôn mặt để đồng ý lời mời");
      }
      try {
        return await swipesApi.create({
          targetId: input.invite.userId,
          action: input.action,
        });
      } catch (error) {
        if (!isFaceKycGateError(error)) throw error;
        const ok = await ensureFaceKyc({
          force: true,
          message: error.message,
        });
        if (!ok) throw error;
        return swipesApi.create({
          targetId: input.invite.userId,
          action: input.action,
        });
      }
    },
    onSuccess: (result, vars) => {
      void queryClient.invalidateQueries({ queryKey: ["swipes", "incoming"] });
      if (result.isMatch && result.matchId) {
        persistMatchResult({
          matchId: result.matchId,
          venues: result.midpointVenues || [],
          partnerName: vars.invite.displayName,
        });
        router.push(`/chat?matchId=${result.matchId}&connected=1`);
        return;
      }
      toast.message(vars.action === "pass" ? "Đã bỏ qua" : "Đã đồng ý lời mời");
    },
    onError: (error) => {
      if (isFaceKycGateError(error)) return;
      toast.error(
        error instanceof ApiError ? error.message : "Không xử lý được lời mời",
      );
    },
  });

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-[#050B18] px-5 pt-5 text-white">
      <p className="text-[28px] font-black tracking-tight">YÊMATA</p>
      <button
        type="button"
        aria-label="Quay lại"
        onClick={() => router.push("/chat")}
        className="mt-4 flex size-11 items-center justify-start text-white"
      >
        <ArrowLeft className="size-6" />
      </button>
      <h1 className="mt-1 text-[34px] font-black tracking-tight">Lời mời</h1>

      <div className="mt-6 flex flex-col gap-5">
        {incomingQuery.isLoading ? (
          <p className="text-sm text-[#94A3B8]">Đang tải lời mời...</p>
        ) : null}
        {!incomingQuery.isLoading && invites.length === 0 ? (
          <p className="text-sm text-[#94A3B8]">Chưa có lời mời nào.</p>
        ) : null}
        {invites.map((invite) => (
          <div key={invite.swipeId} className="flex items-center gap-3">
            <Avatar className="size-12">
              <AvatarImage
                src={invite.avatarUrl || DEMO_MEDIA.avatars.minhAnh}
                alt={invite.displayName}
              />
              <AvatarFallback className="bg-[#13223D] text-xs font-bold">
                {invite.displayName.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[16px] font-bold">{invite.displayName}</p>
              <p className="truncate text-[13px] text-[#94A3B8]">
                {inviteSubtitle(invite)}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              disabled={decideMutation.isPending}
              onClick={() =>
                decideMutation.mutate({ invite, action: "pass" })
              }
              className="h-10 px-2 text-[14px] font-medium text-white hover:bg-white/5 hover:text-white"
            >
              Bỏ qua
            </Button>
            <Button
              type="button"
              disabled={decideMutation.isPending}
              onClick={() =>
                decideMutation.mutate({ invite, action: "like" })
              }
              className="h-10 rounded-full bg-[#2DD4EE] px-4 text-[14px] font-extrabold text-black hover:bg-[#38BDF8]"
            >
              Đồng ý
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
