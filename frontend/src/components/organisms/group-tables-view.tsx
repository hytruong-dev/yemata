"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Plus } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  ClinkingBeersSvg,
  KycBadge,
  PrimaryGradientButton,
  SaigonSkylineSvg,
  ZomateLogo,
} from "@/components/atoms";
import {
  GroupTableCard,
  type GroupTableItem,
} from "@/components/molecules";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { cn } from "@/lib/utils";
import {
  ApiError,
  tablesApi,
  type GroupTableListItem,
} from "@/lib/api";
import { getCurrentPosition } from "@/lib/geo";
import { useAuth } from "@/providers/auth-provider";

const FILTERS = [
  { label: "Tất cả", icon: "⊞" },
  { label: "Còn chỗ", icon: "👥" },
];

function mapTable(item: GroupTableListItem): GroupTableItem {
  return {
    id: item.id,
    venueName: item.venueName,
    bannerTitle: item.venueName.slice(0, 12),
    bannerImage: DEMO_MEDIA.venues.biaCraft,
    openSlotsLabel: `Còn ${item.remainingSlots}/${item.maxSlots} chỗ`,
    hostName: item.host.displayName,
    hostAvatar: item.host.avatarUrl || DEMO_MEDIA.avatars.tuanAnh,
    hostTrust: (() => {
      const raw = item.host.trustScore ?? 4.8;
      return raw > 5 ? Number((raw / 20).toFixed(1)) : raw;
    })(),
    timeLabel: "Tối nay",
    splitRule: item.billPolicy,
    drinkTag: item.vibeCategory,
    memberAvatars: [item.host.avatarUrl || DEMO_MEDIA.avatars.tuanAnh],
    memberInitials: [item.host.displayName.slice(0, 2).toUpperCase()],
    extraCount: Math.max(0, item.filledSlots - 1),
    status: "open",
  };
}

export function GroupTablesView() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [filter, setFilter] = React.useState("Tất cả");
  const [selectedId, setSelectedId] = React.useState("");
  const [pendingIds, setPendingIds] = React.useState<Set<string>>(new Set());

  const tablesQuery = useQuery({
    queryKey: ["tables"],
    queryFn: async () => {
      const geo = await getCurrentPosition();
      return tablesApi.list({ lat: geo.lat, lng: geo.lng, radius: 5000 });
    },
  });

  const tables = React.useMemo(() => {
    const mapped = (tablesQuery.data ?? []).map(mapTable).map((t) =>
      pendingIds.has(t.id) ? { ...t, status: "pending" as const } : t,
    );
    if (filter === "Còn chỗ") {
      return mapped.filter((t) => t.status === "open");
    }
    return mapped;
  }, [tablesQuery.data, pendingIds, filter]);

  const selected = tables.find((t) => t.id === selectedId) ?? tables[0];

  React.useEffect(() => {
    if (!selectedId && tables[0]?.id) setSelectedId(tables[0].id);
  }, [tables, selectedId]);

  const requestsQuery = useQuery({
    queryKey: ["tables", selected?.id, "requests"],
    enabled: Boolean(selected?.id),
    queryFn: () => tablesApi.listRequests(selected!.id),
    retry: false,
  });

  const joinMutation = useMutation({
    mutationFn: (id: string) => tablesApi.requestJoin(id),
    onSuccess: (_data, id) => {
      setPendingIds((prev) => new Set(prev).add(id));
      toast.success("Đã gửi yêu cầu vào bàn");
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Không xin được vào bàn",
      );
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const geo = await getCurrentPosition();
      return tablesApi.create({
        title: `Bàn của ${user?.displayName || "ZoMate"}`,
        venueNameCustom: "Quán gần đây",
        lat: geo.lat,
        lng: geo.lng,
        maxSlots: 4,
        vibeCategory: "craft_beer",
        billPolicy: "campuchia",
        currentMembers: 1,
        description: "Mời anh em gần đây ghép bàn",
      });
    },
    onSuccess: () => {
      toast.success("Đã tạo bàn mới");
      void queryClient.invalidateQueries({ queryKey: ["tables"] });
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Không tạo được bàn",
      );
    },
  });

  const decideMutation = useMutation({
    mutationFn: (input: {
      tableId: string;
      reqId: string;
      status: "approved" | "rejected";
    }) => tablesApi.decideRequest(input.tableId, input.reqId, input.status),
    onSuccess: () => {
      toast.success("Đã cập nhật yêu cầu");
      void queryClient.invalidateQueries({
        queryKey: ["tables", selected?.id, "requests"],
      });
      void queryClient.invalidateQueries({ queryKey: ["tables"] });
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Không duyệt được",
      );
    },
  });

  const handleJoin = (id: string) => joinMutation.mutate(id);
  const requests = requestsQuery.data ?? [];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-5 lg:px-8">
      <div className="flex items-center justify-between lg:hidden">
        <ZomateLogo size="sm" showIcon />
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label="Thông báo"
          className="relative text-[#F8FAFC]"
        >
          <Bell className="size-5" />
        </Button>
      </div>

      <div className="relative flex items-end justify-between gap-3 overflow-hidden rounded-2xl py-2">
        <SaigonSkylineSvg className="absolute bottom-0 right-0 h-16 w-48 opacity-55" />
        <div className="relative z-10 flex flex-col">
          <h1 className="text-3xl font-black leading-tight tracking-tight text-[#F8FAFC]">
            Ghép Bàn
            <br />
            <span className="text-[#38BDF8]">Đêm Nay</span>
          </h1>
        </div>
        <div className="relative z-10 flex flex-col items-end gap-2">
          <ClinkingBeersSvg className="size-12" />
          <PrimaryGradientButton
            type="button"
            disabled={createMutation.isPending}
            onClick={() => createMutation.mutate()}
            className="zomate-cta h-10 rounded-full px-5 text-xs font-bold"
          >
            <Plus className="size-4" />
            <span>{createMutation.isPending ? "Đang tạo..." : "Tạo bàn"}</span>
          </PrimaryGradientButton>
        </div>
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((item) => (
          <Button
            key={item.label}
            type="button"
            size="sm"
            variant={filter === item.label ? "default" : "outline"}
            onClick={() => setFilter(item.label)}
            className={cn(
              "shrink-0 rounded-full px-3.5 text-xs font-semibold",
              filter === item.label
                ? "zomate-cta border-0 text-[#F8FAFC]"
                : "zomate-glass text-[#CBD5E1]",
            )}
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
          </Button>
        ))}
      </div>

      {tablesQuery.isLoading ? (
        <p className="text-sm text-[#94A3B8]">Đang tải bàn gần đây...</p>
      ) : null}
      {!tablesQuery.isLoading && tables.length === 0 ? (
        <p className="text-sm text-[#94A3B8]">
          Chưa có bàn mở gần bạn. Hãy tạo bàn mới.
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-7">
          {tables.map((table) => (
            <GroupTableCard
              key={table.id}
              table={table}
              selected={selected?.id === table.id}
              onSelect={() => setSelectedId(table.id)}
              onJoin={() => handleJoin(table.id)}
            />
          ))}
        </div>

        {selected ? (
          <div className="hidden lg:col-span-5 lg:block">
            <Card className="zomate-glass rounded-2xl border-0">
              <CardHeader>
                <CardTitle className="text-base font-bold text-[#F8FAFC]">
                  Chi tiết bàn: {selected.venueName}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex flex-col gap-2.5 text-xs">
                  <span className="font-semibold text-[#94A3B8]">Host</span>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Avatar className="size-8">
                        <AvatarImage
                          src={selected.hostAvatar}
                          alt={selected.hostName}
                          className="object-cover"
                        />
                        <AvatarFallback className="bg-[#1E3A5F] text-[10px] font-bold">
                          {selected.memberInitials[0]}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-[#F8FAFC]">
                        {selected.hostName} - Host
                      </span>
                    </div>
                    <KycBadge label="KYC ✓" />
                  </div>
                </div>

                <Separator className="bg-[#1E3A6E]" />

                <div className="flex flex-col gap-2.5">
                  <span className="text-xs font-semibold text-[#38BDF8]">
                    Yêu cầu tham gia ({requests.length})
                  </span>
                  {requests.length === 0 ? (
                    <p className="text-xs text-[#94A3B8]">Chưa có yêu cầu</p>
                  ) : null}
                  {requests.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#1E3A6E] bg-[#071124]/60 p-3"
                    >
                      <span className="text-xs font-medium text-[#F8FAFC]">
                        {req.requester.displayName} • {req.status}
                      </span>
                      {req.status === "pending" ? (
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={decideMutation.isPending}
                            onClick={() =>
                              decideMutation.mutate({
                                tableId: selected.id,
                                reqId: req.id,
                                status: "rejected",
                              })
                            }
                            className="h-7 border-[#1E3A6E] bg-[#0C1A36] text-[11px] text-[#94A3B8]"
                          >
                            Từ chối
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={decideMutation.isPending}
                            onClick={() =>
                              decideMutation.mutate({
                                tableId: selected.id,
                                reqId: req.id,
                                status: "approved",
                              })
                            }
                            className="h-7 bg-[#2563EB] text-[11px] text-[#F8FAFC]"
                          >
                            Duyệt
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>

                <PrimaryGradientButton
                  type="button"
                  onClick={() => handleJoin(selected.id)}
                  disabled={joinMutation.isPending}
                  className="zomate-cta w-full rounded-full"
                >
                  {selected.status === "open"
                    ? "Xin nhập bàn"
                    : "Đã gửi yêu cầu ✓"}
                </PrimaryGradientButton>
              </CardContent>
            </Card>
          </div>
        ) : null}
      </div>
    </div>
  );
}
