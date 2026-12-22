"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { KycBadge } from "@/components/atoms";
import {
  TableScreenHeader,
  TablesCtaButton,
  useHideTableNav,
} from "@/components/organisms/tables-chrome";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { ApiError, tablesApi } from "@/lib/api";
import { occupiedCount } from "@/lib/tables-format";

export function TableHostView({ tableId }: { tableId: string }) {
  useHideTableNav();
  const router = useRouter();
  const queryClient = useQueryClient();

  const detailQuery = useQuery({
    queryKey: ["tables", tableId],
    queryFn: () => tablesApi.getById(tableId),
  });

  const table = detailQuery.data;

  React.useEffect(() => {
    if (!table) return;
    if (!table.isHost) {
      router.replace(`/tables/${tableId}`);
    }
  }, [table, tableId, router]);

  const requestsQuery = useQuery({
    queryKey: ["tables", tableId, "requests"],
    enabled: Boolean(table?.isHost),
    queryFn: () => tablesApi.listRequests(tableId),
  });

  const pending = (requestsQuery.data ?? []).filter(
    (request) => request.status === "pending",
  );

  const decideMutation = useMutation({
    mutationFn: (input: { reqId: string; status: "approved" | "rejected" }) =>
      tablesApi.decideRequest(tableId, input.reqId, input.status),
    onSuccess: () => {
      toast.success("Đã cập nhật yêu cầu");
      void queryClient.invalidateQueries({
        queryKey: ["tables", tableId, "requests"],
      });
      void queryClient.invalidateQueries({ queryKey: ["tables", tableId] });
      void queryClient.invalidateQueries({ queryKey: ["tables"] });
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Không duyệt được",
      );
    },
  });

  const occupied = table ? occupiedCount(table) : 0;

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col px-5 pb-8 pt-5">
      <TableScreenHeader />
      <h1 className="text-[40px] font-extrabold leading-none text-white">
        Bàn của tôi
      </h1>
      {table ? (
        <p className="mt-2 text-[15px] text-[#94A3B8]">
          {table.title} · {occupied}/{table.maxSlots} người
        </p>
      ) : (
        <p className="mt-2 text-[15px] text-[#94A3B8]">Đang tải bàn...</p>
      )}

      <h2 className="mt-8 text-[22px] font-bold text-white">Xin vào bàn</h2>
      <div className="mt-4 flex flex-col gap-4">
        {table?.isHost && pending.length === 0 ? (
          <p className="text-sm text-[#94A3B8]">Chưa có yêu cầu chờ duyệt.</p>
        ) : null}
        {pending.map((request) => (
          <div key={request.id} className="flex items-center gap-3">
            <Avatar className="size-12">
              <AvatarImage
                src={request.requester.avatarUrl || DEMO_MEDIA.avatars.minhAnh}
                alt={request.requester.displayName}
                className="object-cover"
              />
              <AvatarFallback className="bg-[#152033] text-xs font-bold text-white">
                {request.requester.displayName.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="truncate text-[16px] font-semibold text-white">
                {request.requester.displayName}
              </span>
              {request.requester.isKycVerified ? (
                <KycBadge label="" className="px-1" />
              ) : null}
            </div>
            <Button
              type="button"
              variant="ghost"
              disabled={decideMutation.isPending}
              onClick={() =>
                decideMutation.mutate({ reqId: request.id, status: "rejected" })
              }
              className="h-9 px-2 text-[14px] text-[#94A3B8] hover:bg-transparent hover:text-white"
            >
              Từ chối
            </Button>
            <Button
              type="button"
              disabled={decideMutation.isPending}
              onClick={() =>
                decideMutation.mutate({ reqId: request.id, status: "approved" })
              }
              className="h-9 rounded-full bg-[#2DD4EE] px-4 text-[14px] font-bold text-black hover:bg-[#2DD4EE]/90"
            >
              Duyệt
            </Button>
          </div>
        ))}
      </div>

      <div className="mt-auto pt-10">
        <TablesCtaButton
          onClick={() => router.push(`/chat?tableId=${tableId}`)}
        >
          Mở chat nhóm
        </TablesCtaButton>
      </div>
    </div>
  );
}
