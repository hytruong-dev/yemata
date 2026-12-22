"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Bike, Car, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ApiError, chatApi, matchesApi, safetyApi, tablesApi } from "@/lib/api";
import { copyShareUrl, shareOrCopyUrl } from "@/lib/safety-format";

type RideKey = "grab" | "xanhsm" | "be";

const RIDES: Array<{
  key: RideKey;
  label: string;
  Icon: typeof Car;
}> = [
  { key: "grab", label: "Grab", Icon: Car },
  { key: "xanhsm", label: "Xanh SM", Icon: Bike },
  { key: "be", label: "Be", Icon: Car },
];

function rideHref(links: Record<string, string | undefined>, key: RideKey) {
  if (key === "xanhsm") return links.xanhsm || links.xanhSm;
  return links[key];
}

export function SafetyHomeView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const matchIdParam = searchParams.get("matchId");
  const tableIdParam = searchParams.get("tableId");
  const [shareUrl, setShareUrl] = React.useState("");
  const [activeRide, setActiveRide] = React.useState<RideKey>("xanhsm");

  const matchesQuery = useQuery({
    queryKey: ["matches"],
    queryFn: () => matchesApi.list(),
  });
  const conversationsQuery = useQuery({
    queryKey: ["conversations"],
    queryFn: () => chatApi.listConversations(),
    enabled: !matchIdParam && !tableIdParam,
  });

  const resolved = React.useMemo(() => {
    if (matchIdParam) {
      const match = (matchesQuery.data ?? []).find((item) => item.id === matchIdParam);
      return {
        matchId: matchIdParam,
        tableId: null as string | null,
        venueName: match?.venue?.name || "",
        ready: matchesQuery.isSuccess,
      };
    }
    if (tableIdParam) {
      return {
        matchId: null as string | null,
        tableId: tableIdParam,
        venueName: "",
        ready: true,
      };
    }
    if (!matchesQuery.isSuccess) {
      return { matchId: null, tableId: null, venueName: "", ready: false };
    }
    const matches = matchesQuery.data ?? [];
    const confirmed = matches.find(
      (item) => item.confirmedByA && item.confirmedByB && item.venue,
    );
    const withVenue = confirmed ?? matches.find((item) => item.venue) ?? matches[0];
    if (withVenue) {
      return {
        matchId: withVenue.id,
        tableId: null,
        venueName: withVenue.venue?.name || "",
        ready: true,
      };
    }
    if (!conversationsQuery.isSuccess) {
      return { matchId: null, tableId: null, venueName: "", ready: false };
    }
    const tableRoom = (conversationsQuery.data ?? []).find(
      (item) => item.roomType === "table",
    );
    return {
      matchId: null,
      tableId: tableRoom?.roomId ?? null,
      venueName: "",
      ready: true,
    };
  }, [
    matchIdParam,
    tableIdParam,
    matchesQuery.data,
    matchesQuery.isSuccess,
    conversationsQuery.data,
    conversationsQuery.isSuccess,
  ]);

  const tableQuery = useQuery({
    queryKey: ["tables", resolved.tableId],
    enabled: Boolean(resolved.tableId),
    queryFn: () => tablesApi.getById(resolved.tableId as string),
  });

  const venueName =
    resolved.venueName || tableQuery.data?.venueName || tableQuery.data?.title || "";

  const rideQuery = useQuery({
    queryKey: ["safety", "ride-links", venueName],
    queryFn: () => safetyApi.rideLinks(venueName ? { name: venueName } : {}),
  });

  const shareMutation = useMutation({
    mutationFn: () =>
      safetyApi.createShareLink({
        matchId: resolved.matchId ?? undefined,
        tableId: resolved.tableId ?? undefined,
        checkInNow: false,
      }),
    onSuccess: (data) => {
      setShareUrl(data.shareUrl);
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Không tạo được liên kết",
      );
    },
  });

  const created = Boolean(shareUrl);
  const hasTarget = Boolean(resolved.matchId || resolved.tableId);

  const openRide = (key: RideKey) => {
    setActiveRide(key);
    const href = rideHref(
      (rideQuery.data ?? {}) as Record<string, string | undefined>,
      key,
    );
    if (!href) {
      toast.error("Chưa lấy được liên kết gọi xe");
      return;
    }
    window.location.href = href;
  };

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
      <h1 className="mt-7 text-[34px] font-black leading-tight">Về nhà an toàn</h1>
      <p className="mt-2 text-[16px] text-[#94A3B8]">
        Đã uống rượu, bia — Không lái xe
      </p>

      {created ? (
        <div className="mt-10 flex gap-3">
          {RIDES.map((ride) => {
            const selected = activeRide === ride.key;
            return (
              <button
                key={ride.key}
                type="button"
                onClick={() => openRide(ride.key)}
                className={`h-12 flex-1 rounded-full text-[16px] font-bold ${
                  selected
                    ? "bg-[#2DD4EE] text-black"
                    : "bg-[#122033] text-white"
                }`}
              >
                {ride.label}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mt-12 grid grid-cols-3 gap-3">
          {RIDES.map((ride) => (
            <button
              key={ride.key}
              type="button"
              onClick={() => openRide(ride.key)}
              className="flex flex-col items-center gap-3 text-white"
            >
              <ride.Icon className="size-12" strokeWidth={1.6} />
              <span className="text-[16px] font-semibold">{ride.label}</span>
            </button>
          ))}
        </div>
      )}

      {created ? (
        <div className="mt-10">
          <p className="flex items-center gap-2 text-[20px] font-bold text-[#2DD4EE]">
            <Check className="size-5" />
            Đã tạo liên kết
          </p>
          <p className="mt-2 text-[15px] text-[#94A3B8]">Hết hạn sau 12 giờ</p>
        </div>
      ) : (
        <div className="mt-14">
          <h2 className="text-[28px] font-black">Chia sẻ cuộc hẹn</h2>
          <p className="mt-2 text-[15px] text-[#94A3B8]">
            Quán, giờ hẹn và người đi cùng · 12 giờ
          </p>
        </div>
      )}

      <div className="mt-auto flex flex-col gap-4 pt-10">
        {!resolved.ready ? (
          <p className="text-center text-sm text-[#94A3B8]">Đang tải cuộc hẹn...</p>
        ) : null}
        {resolved.ready && !hasTarget ? (
          <p className="text-center text-sm text-[#94A3B8]">
            Chưa có cuộc hẹn để chia sẻ.
          </p>
        ) : null}

        {created ? (
          <>
            <Button
              type="button"
              onClick={() => {
                void shareOrCopyUrl(shareUrl).then((result) => {
                  if (result === "copied") toast.success("Đã sao chép liên kết");
                  if (result === "failed") toast.error("Không chia sẻ được liên kết");
                });
              }}
              className="h-14 w-full rounded-2xl bg-[#2DD4EE] text-[18px] font-extrabold text-black hover:bg-[#2DD4EE]/90"
            >
              Chia sẻ
            </Button>
            <button
              type="button"
              onClick={() => {
                void copyShareUrl(shareUrl).then((copied) => {
                  if (copied) toast.success("Đã sao chép liên kết");
                  else toast.error("Không sao chép được liên kết");
                });
              }}
              className="text-center text-[17px] font-bold text-white"
            >
              Sao chép
            </button>
          </>
        ) : (
          <Button
            type="button"
            disabled={!hasTarget || shareMutation.isPending}
            onClick={() => shareMutation.mutate()}
            className="h-14 w-full rounded-2xl bg-[#2DD4EE] text-[18px] font-extrabold text-black hover:bg-[#2DD4EE]/90"
          >
            Tạo liên kết
          </Button>
        )}
      </div>
    </div>
  );
}
