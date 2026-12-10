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
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  ClinkingBeersSvg,
  KycBadge,
  PrimaryGradientButton,
  SaigonSkylineSvg,
  YemataLogo,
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
  venuesApi,
  type GroupTableListItem,
} from "@/lib/api";
import { getCurrentPosition } from "@/lib/geo";
import { isFaceKycGateError } from "@/lib/kyc-messages";
import { useAuth } from "@/providers/auth-provider";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";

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
  const { ensureFaceKyc } = useFaceKycGate();
  const queryClient = useQueryClient();
  const [filter, setFilter] = React.useState("Tất cả");
  const [selectedId, setSelectedId] = React.useState("");
  const [pendingIds, setPendingIds] = React.useState<Set<string>>(new Set());
  const [hostSheetOpen, setHostSheetOpen] = React.useState(false);
  const [createVenueId, setCreateVenueId] = React.useState("");

  const tablesQuery = useQuery({
    queryKey: ["tables"],
    queryFn: async () => {
      const geo = await getCurrentPosition();
      return tablesApi.list({ lat: geo.lat, lng: geo.lng, radius: 5000 });
    },
  });

  const nearbyVenuesQuery = useQuery({
    queryKey: ["venues", "nearby", "tables-create"],
    queryFn: async () => {
      const geo = await getCurrentPosition();
      return venuesApi.nearby({ lat: geo.lat, lng: geo.lng, radius: 3000 });
    },
  });

  const nearbyVenues = nearbyVenuesQuery.data?.venues ?? [];

  React.useEffect(() => {
    if (!createVenueId && nearbyVenues[0]?.id) {
      setCreateVenueId(nearbyVenues[0].id);
    }
  }, [nearbyVenues, createVenueId]);

  const rawTables = tablesQuery.data ?? [];

  const tables = React.useMemo(() => {
    const mapped = rawTables.map(mapTable).map((t) =>
      pendingIds.has(t.id) ? { ...t, status: "pending" as const } : t,
    );
    if (filter === "Còn chỗ") {
      return mapped.filter((t) => t.status === "open");
    }
    return mapped;
  }, [rawTables, pendingIds, filter]);

  const selected = tables.find((t) => t.id === selectedId) ?? tables[0];
  const selectedRaw = rawTables.find((t) => t.id === selected?.id);
  const isHostOfSelected = Boolean(
    user?.id && selectedRaw?.host.id === user.id,
  );

  React.useEffect(() => {
    if (!selectedId && tables[0]?.id) setSelectedId(tables[0].id);
  }, [tables, selectedId]);

  const requestsQuery = useQuery({
    queryKey: ["tables", selected?.id, "requests"],
    enabled: Boolean(selected?.id) && isHostOfSelected,
    queryFn: () => tablesApi.listRequests(selected!.id),
    retry: false,
  });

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
    onSuccess: (_data, id) => {
      setPendingIds((prev) => new Set(prev).add(id));
      toast.success("Đã gửi yêu cầu vào bàn");
    },
    onError: (error) => {
      if (isFaceKycGateError(error)) return;
      toast.error(
        error instanceof ApiError ? error.message : "Không xin được vào bàn",
      );
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const ok = await ensureFaceKyc();
      if (!ok) throw new Error("Cần xác thực khuôn mặt để tạo bàn");
      const geo = await getCurrentPosition();
      const selectedVenue = nearbyVenues.find((v) => v.id === createVenueId);
      const body = {
        title: `Bàn của ${user?.displayName || "Yemata"}`,
        venueId: selectedVenue?.id,
        venueNameCustom: selectedVenue?.name || "Quán gần đây",
        lat: geo.lat,
        lng: geo.lng,
        maxSlots: 4,
        vibeCategory: selectedVenue?.vibeCategory || "craft_beer",
        billPolicy: "campuchia" as const,
        currentMembers: 1,
        description: "Mời anh em gần đây ghép bàn",
      };
      try {
        return await tablesApi.create(body);
      } catch (error) {
        if (!isFaceKycGateError(error)) throw error;
        const retried = await ensureFaceKyc({
          force: true,
          message: error.message,
        });
        if (!retried) throw error;
        return tablesApi.create(body);
      }
    },
    onSuccess: () => {
      toast.success("Đã tạo bàn mới");
      void queryClient.invalidateQueries({ queryKey: ["tables"] });
    },
    onError: (error) => {
      if (isFaceKycGateError(error)) return;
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
  const pendingRequestCount = requests.filter((r) => r.status === "pending")
    .length;

  const requestList = (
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
          {req.status === "pending" && selected ? (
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
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-5 lg:px-8">
      <div className="flex items-center justify-between lg:hidden">
        <YemataLogo size="sm" showIcon />
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label="Yêu cầu vào bàn"
          disabled={!isHostOfSelected}
          onClick={() => setHostSheetOpen(true)}
          className="relative text-[#F8FAFC]"
        >
          <Bell className="size-5" />
          {pendingRequestCount > 0 ? (
            <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-red-500" />
          ) : null}
        </Button>
      </div>

      <Sheet open={hostSheetOpen} onOpenChange={setHostSheetOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[80dvh] overflow-y-auto rounded-t-2xl border-[#1E3A6E] bg-[#0C1A36] text-[#F8FAFC] lg:hidden"
        >
          <SheetHeader>
            <SheetTitle className="text-[#F8FAFC]">
              Duyệt yêu cầu
              {selected ? `: ${selected.venueName}` : ""}
            </SheetTitle>
          </SheetHeader>
          <div className="mt-4 px-1 pb-6">{requestList}</div>
        </SheetContent>
      </Sheet>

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
          {nearbyVenues.length > 0 ? (
            <select
              value={createVenueId}
              onChange={(e) => setCreateVenueId(e.target.value)}
              className="max-w-[180px] rounded-full border border-[#1E3A6E] bg-[#071124] px-3 py-1.5 text-[11px] text-[#F8FAFC]"
              aria-label="Chọn quán gần đây"
            >
              {nearbyVenues.slice(0, 8).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          ) : null}
          <PrimaryGradientButton
            type="button"
            disabled={createMutation.isPending}
            onClick={() => createMutation.mutate()}
            className="yemata-cta h-10 rounded-full px-5 text-xs font-bold"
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
                ? "yemata-cta border-0 text-[#F8FAFC]"
                : "yemata-glass text-[#CBD5E1]",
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
            <Card className="yemata-glass rounded-2xl border-0">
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

                {isHostOfSelected ? requestList : (
                  <p className="text-xs text-[#94A3B8]">
                    Chỉ chủ bàn mới xem được hộp duyệt yêu cầu.
                  </p>
                )}

                <PrimaryGradientButton
                  type="button"
                  onClick={() => handleJoin(selected.id)}
                  disabled={joinMutation.isPending}
                  className="yemata-cta w-full rounded-full"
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
