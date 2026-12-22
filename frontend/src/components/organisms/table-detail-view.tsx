"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  TableScreenHeader,
  TablesCtaButton,
  useHideTableNav,
} from "@/components/organisms/tables-chrome";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { tableCoverForVibe } from "@/lib/discover-format";
import { ApiError, tablesApi } from "@/lib/api";
import { getCurrentPosition } from "@/lib/geo";
import { isFaceKycGateError } from "@/lib/kyc-messages";
import {
  formatTableMeetTime,
  isTableFull,
  tableBillLabel,
  tableDistanceLabel,
} from "@/lib/tables-format";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";

export function TableDetailView({ tableId }: { tableId: string }) {
  useHideTableNav();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { ensureFaceKyc } = useFaceKycGate();

  const detailQuery = useQuery({
    queryKey: ["tables", tableId],
    queryFn: async () => {
      const geo = await getCurrentPosition();
      return tablesApi.getById(tableId, { lat: geo.lat, lng: geo.lng });
    },
  });

  const table = detailQuery.data;
  const members = table?.members ?? [];
  const hostName = table?.host.displayName || members[0]?.displayName || "Chủ bàn";
  const extraFriends = Math.max(0, members.length - 1);
  const photo =
    tableCoverForVibe(table?.vibeCategory) || DEMO_MEDIA.venues.biaCraft;

  const joinMutation = useMutation({
    mutationFn: async () => {
      const ok = await ensureFaceKyc();
      if (!ok) throw new Error("Cần xác thực khuôn mặt để xin vào bàn");
      try {
        return await tablesApi.requestJoin(tableId);
      } catch (error) {
        if (!isFaceKycGateError(error)) throw error;
        const retried = await ensureFaceKyc({
          force: true,
          message: error.message,
        });
        if (!retried) throw error;
        return tablesApi.requestJoin(tableId);
      }
    },
    onSuccess: () => {
      toast.success("Đã gửi yêu cầu vào bàn");
      void queryClient.invalidateQueries({ queryKey: ["tables"] });
      void queryClient.invalidateQueries({ queryKey: ["tables", tableId] });
      router.push("/tables");
    },
    onError: (error) => {
      if (isFaceKycGateError(error)) return;
      if (error instanceof Error && error.message.includes("khuôn mặt")) return;
      toast.error(
        error instanceof ApiError ? error.message : "Không xin được vào bàn",
      );
    },
  });

  const subtitle = table
    ? [
        formatTableMeetTime(table.meetAt),
        table.districtName,
        tableDistanceLabel(table),
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  let ctaLabel = "Xin vào bàn";
  let ctaDisabled = joinMutation.isPending;
  let ctaAction = () => joinMutation.mutate();

  if (table?.isHost) {
    ctaLabel = "Bàn của tôi";
    ctaDisabled = false;
    ctaAction = () => router.push(`/tables/${tableId}/host`);
  } else if (table?.myRequestStatus === "pending") {
    ctaLabel = "Chờ duyệt";
    ctaDisabled = true;
    ctaAction = () => undefined;
  } else if (table?.myRequestStatus === "approved") {
    ctaLabel = "Mở chat nhóm";
    ctaDisabled = false;
    ctaAction = () => router.push(`/chat?tableId=${tableId}`);
  } else if (table?.myRequestStatus === "rejected") {
    ctaLabel = "Không được duyệt";
    ctaDisabled = true;
    ctaAction = () => undefined;
  } else if (table && isTableFull(table)) {
    ctaLabel = "Đã đủ chỗ";
    ctaDisabled = true;
    ctaAction = () => undefined;
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col px-5 pb-8 pt-5">
      <TableScreenHeader />

      {detailQuery.isLoading ? (
        <p className="text-sm text-[#94A3B8]">Đang tải bàn...</p>
      ) : null}
      {detailQuery.isError ? (
        <p className="text-sm text-[#94A3B8]">Không mở được bàn này.</p>
      ) : null}

      {table ? (
        <>
          <h1 className="text-[34px] font-extrabold leading-tight text-white">
            {table.title}
          </h1>
          <p className="mt-2 text-[15px] text-[#94A3B8]">{subtitle}</p>

          <img
            src={photo}
            alt=""
            className="mt-5 h-[240px] w-full rounded-2xl object-cover"
          />

          <div className="mt-5 flex items-center gap-3">
            <div className="flex items-center">
              {(members.length > 0 ? members : [table.host]).slice(0, 4).map(
                (member, index) => (
                  <Avatar
                    key={member.id}
                    className="size-10 border-2 border-[#050B18]"
                    style={{ marginLeft: index === 0 ? 0 : -10 }}
                  >
                    <AvatarImage
                      src={member.avatarUrl || DEMO_MEDIA.avatars.minhAnh}
                      alt={member.displayName}
                      className="object-cover"
                    />
                    <AvatarFallback className="bg-[#152033] text-[10px] font-bold text-white">
                      {member.displayName.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                ),
              )}
            </div>
            <p className="text-[18px] font-semibold text-white">
              {extraFriends > 0
                ? `${hostName} và ${extraFriends} bạn`
                : hostName}
            </p>
          </div>

          <p className="mt-3 text-[15px] text-[#94A3B8]">
            Còn {table.remainingSlots} chỗ · {tableBillLabel(table)}
          </p>

          <div className="mt-auto pt-10">
            <TablesCtaButton disabled={ctaDisabled} onClick={ctaAction}>
              {ctaLabel}
            </TablesCtaButton>
          </div>
        </>
      ) : null}
    </div>
  );
}
