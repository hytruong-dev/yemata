"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Map, MapPin, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DiscoverEmptyState,
  DiscoverFilterSheet,
  DiscoverMapView,
  DiscoverPairCard,
  DiscoverTableCard,
  type DiscoverFilters,
} from "@/components/molecules";
import { useAppChrome } from "@/components/templates/app-shell";
import {
  API_ERROR_CODES,
  ApiError,
  discoveryApi,
  swipesApi,
  tablesApi,
  type DiscoveryCandidate,
  type GroupTableListItem,
  type SwipeAction,
} from "@/lib/api";
import { persistMatchResult } from "@/lib/match-storage";
import { getCurrentPosition } from "@/lib/geo";
import { isFaceKycGateError } from "@/lib/kyc-messages";
import { tableMatchesTimeSlot } from "@/lib/discover-format";
import { useLiveSession } from "@/hooks/use-live-session";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";

const STORAGE = {
  tab: "yemata.discover.tab",
  banIndex: "yemata.discover.banIndex",
  capIndex: "yemata.discover.capIndex",
  radius: "yemata.discover.radius",
  timeSlot: "yemata.discover.timeSlot",
  kycOnly: "yemata.discover.kycOnly",
  skipped: "yemata.discover.skippedTables",
};

type DiscoverTab = "ban" | "cap";

function readStorage(key: string) {
  if (typeof window === "undefined") return null;
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // ignore quota / private mode
  }
}

function readSkipped() {
  const raw = readStorage(STORAGE.skipped);
  if (!raw) return new Set<string>();
  try {
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set<string>();
  }
}

export function DiscoverExploreView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const live = useLiveSession();
  const { ensureFaceKyc } = useFaceKycGate();
  const { setHideNav } = useAppChrome();

  const [tab, setTab] = React.useState<DiscoverTab>("ban");
  const [banIndex, setBanIndex] = React.useState(0);
  const [capIndex, setCapIndex] = React.useState(0);
  const [mapOpen, setMapOpen] = React.useState(false);
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [selectedTableId, setSelectedTableId] = React.useState("");
  const [skippedTables, setSkippedTables] = React.useState<Set<string>>(
    () => new Set(),
  );
  const [filters, setFilters] = React.useState<DiscoverFilters>({
    radiusMeters: 3000,
    timeSlot: "all",
    kycOnly: false,
  });
  const [draftFilters, setDraftFilters] = React.useState<DiscoverFilters>(filters);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    const storedTab = readStorage(STORAGE.tab);
    if (storedTab === "ban" || storedTab === "cap") setTab(storedTab);
    setBanIndex(Number(readStorage(STORAGE.banIndex) || 0) || 0);
    setCapIndex(Number(readStorage(STORAGE.capIndex) || 0) || 0);
    const radius = Number(readStorage(STORAGE.radius) || 3000) || 3000;
    const timeSlot = (readStorage(STORAGE.timeSlot) || "all") as DiscoverFilters["timeSlot"];
    const kycOnly = readStorage(STORAGE.kycOnly) === "1";
    const next = { radiusMeters: radius, timeSlot, kycOnly };
    setFilters(next);
    setDraftFilters(next);
    setSkippedTables(readSkipped());
    setHydrated(true);
  }, []);

  React.useEffect(() => {
    if (searchParams.get("view") === "map") setMapOpen(true);
  }, [searchParams]);

  React.useEffect(() => {
    if (!hydrated) return;
    writeStorage(STORAGE.tab, tab);
    writeStorage(STORAGE.banIndex, String(banIndex));
    writeStorage(STORAGE.capIndex, String(capIndex));
    writeStorage(STORAGE.radius, String(filters.radiusMeters));
    writeStorage(STORAGE.timeSlot, filters.timeSlot);
    writeStorage(STORAGE.kycOnly, filters.kycOnly ? "1" : "0");
    writeStorage(STORAGE.skipped, JSON.stringify([...skippedTables]));
  }, [hydrated, tab, banIndex, capIndex, filters, skippedTables]);

  React.useEffect(() => {
    setHideNav(filterOpen);
    return () => setHideNav(false);
  }, [filterOpen, setHideNav]);

  const liveReady = !live.query.isLoading;
  const district = live.session?.districtName || live.area || "Quận 1";

  const tablesQuery = useQuery({
    queryKey: ["tables", "discover", filters.radiusMeters],
    queryFn: async () => {
      const geo = await getCurrentPosition();
      return tablesApi.list({
        lat: geo.lat,
        lng: geo.lng,
        radius: filters.radiusMeters,
      });
    },
  });

  const feedQuery = useQuery({
    queryKey: [
      "discovery",
      "feed",
      filters.radiusMeters,
      filters.timeSlot,
      filters.kycOnly,
    ],
    queryFn: () =>
      discoveryApi.feed({
        limit: 20,
        radius: filters.radiusMeters,
        timeSlot: filters.timeSlot,
        kycOnly: filters.kycOnly,
      }),
    enabled: liveReady && live.isActive,
    retry: false,
  });

  const tables = React.useMemo(() => {
    return (tablesQuery.data ?? []).filter((table) => {
      if (skippedTables.has(table.id)) return false;
      if (filters.kycOnly && !table.host.isKycVerified) return false;
      if (!tableMatchesTimeSlot(table.expiresAt ?? undefined, filters.timeSlot)) {
        return false;
      }
      return table.remainingSlots > 0 && table.status !== "closed";
    });
  }, [tablesQuery.data, skippedTables, filters]);

  const candidates = feedQuery.data?.candidates ?? [];
  const currentTable: GroupTableListItem | undefined = tables[banIndex];
  const currentPair: DiscoveryCandidate | undefined = candidates[capIndex];

  React.useEffect(() => {
    if (banIndex > 0 && banIndex >= tables.length) {
      setBanIndex(Math.max(0, tables.length - 1));
    }
  }, [banIndex, tables.length]);

  React.useEffect(() => {
    if (capIndex > 0 && capIndex >= candidates.length) {
      setCapIndex(Math.max(0, candidates.length - 1));
    }
  }, [capIndex, candidates.length]);

  React.useEffect(() => {
    if (!selectedTableId && tables[0]?.id) setSelectedTableId(tables[0].id);
  }, [selectedTableId, tables]);

  const joinMutation = useMutation({
    mutationFn: async (tableId: string) => {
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
      setBanIndex((i) => i + 1);
      void queryClient.invalidateQueries({ queryKey: ["tables"] });
    },
    onError: (error) => {
      if (isFaceKycGateError(error)) return;
      toast.error(
        error instanceof ApiError ? error.message : "Không xin được vào bàn",
      );
    },
  });

  const swipeMutation = useMutation({
    mutationFn: async (input: { targetId: string; action: SwipeAction }) => {
      const kycOk = await ensureFaceKyc();
      if (!kycOk) throw new Error("Cần xác thực khuôn mặt để gửi lời mời");
      try {
        return await swipesApi.create(input);
      } catch (error) {
        if (!isFaceKycGateError(error)) throw error;
        const ok = await ensureFaceKyc({
          force: true,
          message: error.message,
        });
        if (!ok) throw error;
        return swipesApi.create(input);
      }
    },
    onSuccess: (result, vars) => {
      if (result.isMatch && result.matchId) {
        persistMatchResult({
          matchId: result.matchId,
          venues: result.midpointVenues || [],
          partnerName: currentPair?.displayName,
        });
        router.push(`/chat?matchId=${result.matchId}&connected=1`);
        return;
      }
      setCapIndex((i) => i + 1);
      if (vars.action === "pass") toast.message("Đã bỏ qua");
      else toast.message("Đã gửi lời mời");
    },
    onError: (error) => {
      if (isFaceKycGateError(error)) return;
      if (
        error instanceof ApiError &&
        error.code === API_ERROR_CODES.LIVE_SESSION_REQUIRED_FOR_DISCOVERY
      ) {
        toast.error("Hãy bật Lên Đèn trước khi khám phá");
        router.push("/lenden");
        return;
      }
      toast.error(error instanceof ApiError ? error.message : "Không gửi được");
    },
  });

  const busy = joinMutation.isPending || swipeMutation.isPending;
  const mapCenter = feedQuery.data?.myRadarCenter || {
    lat: 10.7769,
    lng: 106.7009,
  };

  function skipTable() {
    if (!currentTable) return;
    setSkippedTables((prev) => new Set(prev).add(currentTable.id));
  }

  function actPair(action: SwipeAction) {
    if (!currentPair || busy) return;
    if (!live.isActive) {
      toast.error("Hãy bật Lên Đèn trước khi khám phá");
      router.push("/lenden");
      return;
    }
    swipeMutation.mutate({ targetId: currentPair.userId, action });
  }

  function closeMap() {
    setMapOpen(false);
    if (searchParams.get("view") === "map") {
      router.replace("/discover");
    }
  }

  const banLoading = tablesQuery.isLoading;
  const capLoading = live.isActive && feedQuery.isLoading;
  const capNeedsLenDen = liveReady && !live.isActive;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-[#050B18] px-5 pt-4 text-white">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[15px] font-medium text-white">
          <MapPin className="size-4" />
          <span>{district}</span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={mapOpen ? "Đóng bản đồ" : "Mở bản đồ"}
            onClick={() => (mapOpen ? closeMap() : setMapOpen(true))}
            className="size-11 text-white hover:bg-white/5 hover:text-white"
          >
            <Map className="size-5" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Bộ lọc"
            onClick={() => {
              setDraftFilters(filters);
              setFilterOpen(true);
            }}
            className="size-11 text-white hover:bg-white/5 hover:text-white"
          >
            <SlidersHorizontal className="size-5" />
          </Button>
        </div>
      </div>

      <h1 className="mt-3 text-[34px] leading-none font-black tracking-tight text-white">
        YÊMATA
      </h1>

      <Tabs
        value={tab}
        onValueChange={(value) => {
          if (value === "ban" || value === "cap") setTab(value);
        }}
        className="mt-5"
      >
        <TabsList
          variant="line"
          className="h-auto w-fit gap-6 bg-transparent p-0"
        >
          <TabsTrigger
            value="ban"
            className="h-auto rounded-none px-0 pb-2 text-[22px] font-bold text-[#94A3B8] after:bg-[#2DD4EE] data-active:bg-transparent data-active:text-[#2DD4EE] data-active:shadow-none"
          >
            Bàn
          </TabsTrigger>
          <TabsTrigger
            value="cap"
            className="h-auto rounded-none px-0 pb-2 text-[22px] font-bold text-[#94A3B8] after:bg-[#2DD4EE] data-active:bg-transparent data-active:text-[#2DD4EE] data-active:shadow-none"
          >
            Cặp
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {mapOpen ? (
        <DiscoverMapView
          tab={tab}
          center={mapCenter}
          radiusMeters={filters.radiusMeters}
          tables={tables}
          candidates={candidates}
          selectedTableId={selectedTableId}
          timeSlot={filters.timeSlot}
          onSelectTable={setSelectedTableId}
          onViewTable={(id) => {
            const index = tables.findIndex((table) => table.id === id);
            setTab("ban");
            if (index >= 0) setBanIndex(index);
            closeMap();
          }}
        />
      ) : (
        <div className="mt-4 flex flex-1 flex-col pb-6">
          {tab === "ban" ? (
            <>
              {banLoading ? (
                <Skeleton className="h-[248px] w-full rounded-[22px] bg-white/10" />
              ) : null}
              {!banLoading && !currentTable ? (
                <DiscoverEmptyState
                  kind="ban"
                  radiusMeters={filters.radiusMeters}
                  onExpand={(next) =>
                    setFilters((prev) => ({ ...prev, radiusMeters: next }))
                  }
                />
              ) : null}
              {currentTable ? (
                <DiscoverTableCard
                  table={currentTable}
                  timeSlot={filters.timeSlot}
                  busy={busy}
                  onSkip={skipTable}
                  onJoin={() => joinMutation.mutate(currentTable.id)}
                />
              ) : null}
            </>
          ) : (
            <>
              {!liveReady || capLoading ? (
                <Skeleton className="h-[248px] w-full rounded-[22px] bg-white/10" />
              ) : null}
              {capNeedsLenDen ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
                  <p className="text-[16px] text-[#C5D0DE]">
                    Bật Lên Đèn để xem cặp gần bạn.
                  </p>
                  <Link
                    href="/lenden"
                    className="inline-flex h-12 items-center rounded-2xl bg-[#2DD4EE] px-6 text-[16px] font-extrabold text-black"
                  >
                    Đến Lên Đèn
                  </Link>
                </div>
              ) : null}
              {live.isActive && !capLoading && !currentPair ? (
                <DiscoverEmptyState
                  kind="cap"
                  radiusMeters={filters.radiusMeters}
                  onExpand={(next) =>
                    setFilters((prev) => ({ ...prev, radiusMeters: next }))
                  }
                />
              ) : null}
              {currentPair ? (
                <DiscoverPairCard
                  candidate={currentPair}
                  busy={busy}
                  onSkip={() => actPair("pass")}
                  onInvite={() => actPair("like")}
                />
              ) : null}
            </>
          )}
        </div>
      )}

      <DiscoverFilterSheet
        open={filterOpen}
        onOpenChange={setFilterOpen}
        value={draftFilters}
        onChange={setDraftFilters}
        onApply={() => {
          setFilters(draftFilters);
          setBanIndex(0);
          setCapIndex(0);
          setFilterOpen(false);
        }}
      />
    </div>
  );
}
