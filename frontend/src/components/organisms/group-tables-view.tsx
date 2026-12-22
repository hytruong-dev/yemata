"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clock, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { TablesCtaButton } from "@/components/organisms/tables-chrome";
import { DEMO_MEDIA } from "@/lib/demo-media";
import {
  ApiError,
  tablesApi,
  type GroupTableListItem,
} from "@/lib/api";
import { getCurrentPosition } from "@/lib/geo";
import { isFaceKycGateError } from "@/lib/kyc-messages";
import {
  formatTableMeetTime,
  isTableFull,
  tableDistanceLabel,
} from "@/lib/tables-format";
import { tableCoverForVibe } from "@/lib/discover-format";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";

function listMeta(table: GroupTableListItem) {
  const time = formatTableMeetTime(table.meetAt);
  const km = tableDistanceLabel(table);
  if (table.myRequestStatus === "approved") {
    return table.districtName ? `${time} · ${table.districtName}` : time;
  }
  if (table.myRequestStatus === "pending") {
    return `${time} · ${km}`;
  }
  if (table.myRequestStatus === "rejected") {
    return "Không được duyệt";
  }
  if (isTableFull(table) && !table.isHost) {
    return "Đã đủ chỗ";
  }
  return `${time} · ${km} · ${table.remainingSlots} chỗ`;
}

export function GroupTablesView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { ensureFaceKyc } = useFaceKycGate();

  const tablesQuery = useQuery({
    queryKey: ["tables"],
    queryFn: async () => {
      const geo = await getCurrentPosition();
      return tablesApi.list({ lat: geo.lat, lng: geo.lng, radius: 5000 });
    },
  });

  const tables = tablesQuery.data ?? [];
  const pendingTable = tables.find((t) => t.myRequestStatus === "pending");
  const approvedTable = tables.find((t) => t.myRequestStatus === "approved");

  const joinMutation = useMutation({
    mutationFn: async (id: string) => {
      const ok = await ensureFaceKyc();
      if (!ok) throw new Error("Cần xác thực khuôn mặt để xin vào bàn");
      try {
        return await tablesApi.requestJoin(id);
      } catch (error) {
        if (!isFaceKycGateError(error)) throw error;
        const retried = await ensureFaceKyc({
          force: true,
          message: error.message,
        });
        if (!retried) throw error;
        return tablesApi.requestJoin(id);
      }
    },
    onSuccess: () => {
      toast.success("Đã gửi yêu cầu vào bàn");
      void queryClient.invalidateQueries({ queryKey: ["tables"] });
    },
    onError: (error) => {
      if (isFaceKycGateError(error)) return;
      if (error instanceof Error && error.message.includes("khuôn mặt")) return;
      toast.error(
        error instanceof ApiError ? error.message : "Không xin được vào bàn",
      );
    },
  });

  const openRow = (table: GroupTableListItem) => {
    if (table.isHost) {
      router.push(`/tables/${table.id}/host`);
      return;
    }
    router.push(`/tables/${table.id}`);
  };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col px-5 pb-8 pt-7">
      <p className="text-[15px] font-medium tracking-wide text-white">YÊMATA</p>
      <h1 className="mt-6 text-[40px] font-extrabold leading-none tracking-tight text-white">
        Ghép bàn
      </h1>

      {!pendingTable ? (
        <Button
          type="button"
          onClick={() => router.push("/tables/new")}
          className="mt-5 h-11 w-fit rounded-full bg-[#2DD4EE] px-4 text-[15px] font-bold text-black hover:bg-[#2DD4EE]/90"
        >
          <Plus className="size-4" />
          Tạo bàn
        </Button>
      ) : null}

      <div className="mt-7 flex flex-col gap-5">
        {tablesQuery.isLoading ? (
          <p className="text-sm text-[#94A3B8]">Đang tải bàn gần bạn...</p>
        ) : null}
        {tablesQuery.isError ? (
          <p className="text-sm text-[#94A3B8]">Không tải được danh sách bàn.</p>
        ) : null}
        {!tablesQuery.isLoading && tables.length === 0 ? (
          <p className="text-sm text-[#94A3B8]">Chưa có bàn mở gần bạn.</p>
        ) : null}

        {tables.map((table) => {
          const photo =
            tableCoverForVibe(table.vibeCategory) || DEMO_MEDIA.venues.biaCraft;
          const showJoin =
            !table.isHost &&
            !table.myRequestStatus &&
            !isTableFull(table);

          return (
            <div key={table.id} className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => openRow(table)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <img
                  src={photo}
                  alt=""
                  className="size-[72px] shrink-0 rounded-2xl object-cover"
                />
                <span className="min-w-0">
                  <span className="block truncate text-[20px] font-bold text-white">
                    {table.title}
                  </span>
                  <span className="mt-1 block text-[14px] text-[#94A3B8]">
                    {listMeta(table)}
                  </span>
                  {table.myRequestStatus === "approved" ? (
                    <span className="mt-1 flex items-center gap-1 text-[14px] text-[#2DD4EE]">
                      <Check className="size-4" />
                      Đã được duyệt
                    </span>
                  ) : null}
                </span>
              </button>

              {table.myRequestStatus === "pending" ? (
                <span className="flex shrink-0 items-center gap-1.5 text-[14px] text-white">
                  <Clock className="size-4 text-[#94A3B8]" />
                  Chờ duyệt
                </span>
              ) : null}

              {showJoin ? (
                <Button
                  type="button"
                  disabled={joinMutation.isPending}
                  onClick={(event) => {
                    event.stopPropagation();
                    joinMutation.mutate(table.id);
                  }}
                  className="h-10 shrink-0 rounded-xl bg-[#152033] px-4 text-[14px] font-semibold text-white hover:bg-[#1C2B44]"
                >
                  Xin vào
                </Button>
              ) : null}
            </div>
          );
        })}
      </div>

      {pendingTable ? (
        <div className="mt-auto pt-10">
          <TablesCtaButton onClick={() => router.push("/tables/new")}>
            + Tạo bàn
          </TablesCtaButton>
        </div>
      ) : null}

      {!pendingTable && approvedTable ? (
        <div className="mt-auto pt-10">
          <TablesCtaButton
            onClick={() => router.push(`/chat?tableId=${approvedTable.id}`)}
          >
            Mở chat nhóm
          </TablesCtaButton>
        </div>
      ) : null}
    </div>
  );
}
