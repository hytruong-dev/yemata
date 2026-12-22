"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ApiError, matchesApi, safetyApi } from "@/lib/api";

const REASONS = [
  { id: "no_show", label: "Không đến" },
  { id: "forced_drinking", label: "Ép uống" },
  { id: "harassment", label: "Quấy rối" },
  { id: "booking_bar_scam", label: "Lừa đảo" },
  { id: "other", label: "Khác" },
] as const;

export function SafetyReportView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const matchId = searchParams.get("matchId") ?? "";
  const userIdParam = searchParams.get("userId") ?? "";
  const [reason, setReason] = React.useState<string>("");
  const [blockUser, setBlockUser] = React.useState(false);

  const matchesQuery = useQuery({
    queryKey: ["matches"],
    queryFn: () => matchesApi.list(),
    enabled: Boolean(matchId) && !userIdParam,
  });
  const match = (matchesQuery.data ?? []).find((item) => item.id === matchId);
  const reportedUserId = userIdParam || match?.partner?.id || "";

  const reportMutation = useMutation({
    mutationFn: () =>
      safetyApi.report({
        reportedUserId,
        matchId: matchId || undefined,
        reason,
        blockUser,
      }),
    onSuccess: () => {
      toast.success("Đã gửi báo cáo");
      router.push("/chat");
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Không gửi được báo cáo",
      );
    },
  });

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-[#050B18] px-5 pb-8 pt-4 text-white">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Quay lại"
          onClick={() => router.back()}
          className="flex size-10 items-center justify-start text-white"
        >
          <ArrowLeft className="size-6" />
        </button>
        <p className="text-[22px] font-black tracking-tight">YÊMATA</p>
      </div>
      <h1 className="mt-8 text-[34px] font-black leading-tight">Báo cáo</h1>

      <RadioGroup
        value={reason}
        onValueChange={setReason}
        className="mt-8 flex flex-col gap-5"
      >
        {REASONS.map((item) => (
          <label
            key={item.id}
            className="flex cursor-pointer items-center gap-3 text-[18px] font-medium"
          >
            <RadioGroupItem
              value={item.id}
              className="size-6 border-[#94A3B8] data-checked:border-[#2DD4EE] data-checked:bg-[#2DD4EE]"
            />
            {item.label}
          </label>
        ))}
      </RadioGroup>

      <label className="mt-8 flex cursor-pointer items-center gap-3 text-[18px] font-medium">
        <Checkbox
          checked={blockUser}
          onCheckedChange={(value) => setBlockUser(value === true)}
          className="size-6 rounded-[6px] border-[#94A3B8] data-checked:border-[#2DD4EE] data-checked:bg-[#2DD4EE]"
        />
        Chặn người này
      </label>

      <div className="mt-auto pt-12">
        <Button
          type="button"
          disabled={!reason || !reportedUserId || reportMutation.isPending}
          onClick={() => reportMutation.mutate()}
          className="h-14 w-full rounded-2xl bg-[#2DD4EE] text-[18px] font-extrabold text-black hover:bg-[#2DD4EE]/90"
        >
          Gửi báo cáo
        </Button>
      </div>
    </div>
  );
}
