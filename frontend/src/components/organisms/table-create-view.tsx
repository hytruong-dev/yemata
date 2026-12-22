"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  TableScreenHeader,
  TablesCtaButton,
  useHideTableNav,
} from "@/components/organisms/tables-chrome";
import { ApiError, tablesApi, venuesApi } from "@/lib/api";
import type { BillPolicy } from "@/lib/api/types";
import { getCurrentPosition, getCurrentPositionStrict, isGeoAccessError } from "@/lib/geo";
import { isFaceKycGateError } from "@/lib/kyc-messages";
import {
  formatBillPolicy,
} from "@/lib/discover-format";
import {
  maxSlotsFromGuestSeats,
  meetAtIsoFromHHmm,
  nextBillPolicy,
  TABLE_MEET_TIMES,
} from "@/lib/tables-format";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";

export function TableCreateView() {
  useHideTableNav();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { ensureFaceKyc } = useFaceKycGate();

  const [title, setTitle] = React.useState("");
  const [venueName, setVenueName] = React.useState("");
  const [meetTime, setMeetTime] = React.useState<(typeof TABLE_MEET_TIMES)[number]>("19:00");
  const [guestSeats, setGuestSeats] = React.useState(2);
  const [billPolicy, setBillPolicy] = React.useState<BillPolicy>("campuchia");
  const [timeSheetOpen, setTimeSheetOpen] = React.useState(false);

  const venuesQuery = useQuery({
    queryKey: ["venues", "nearby", "tables-create"],
    queryFn: async () => {
      const geo = await getCurrentPosition();
      return venuesApi.nearby({ lat: geo.lat, lng: geo.lng, radius: 3000 });
    },
  });

  const matchedVenue = React.useMemo(() => {
    const needle = venueName.trim().toLowerCase();
    if (!needle) return undefined;
    return (venuesQuery.data?.venues ?? []).find(
      (venue) => venue.name.trim().toLowerCase() === needle,
    );
  }, [venueName, venuesQuery.data?.venues]);

  const createMutation = useMutation({
    mutationFn: async () => {
      const trimmedTitle = title.trim();
      const trimmedVenue = venueName.trim();
      if (trimmedTitle.length < 5) {
        throw new Error("Tên bàn cần ít nhất 5 ký tự");
      }
      if (trimmedVenue.length < 2) {
        throw new Error("Nhập tên quán");
      }

      const ok = await ensureFaceKyc();
      if (!ok) throw new Error("Cần xác thực khuôn mặt để tạo bàn");

      const geo = await getCurrentPositionStrict();
      const body = {
        title: trimmedTitle,
        venueNameCustom: trimmedVenue,
        venueId: matchedVenue?.id,
        venueAddress: matchedVenue?.address,
        lat: geo.lat,
        lng: geo.lng,
        maxSlots: maxSlotsFromGuestSeats(guestSeats),
        currentMembers: 1,
        billPolicy,
        vibeCategory: matchedVenue?.vibeCategory || ("seafood_street" as const),
        meetAt: meetAtIsoFromHHmm(meetTime),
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
    onSuccess: (created) => {
      toast.success("Đã mở bàn");
      void queryClient.invalidateQueries({ queryKey: ["tables"] });
      router.replace(`/tables/${created.id}/host`);
    },
    onError: (error) => {
      if (isFaceKycGateError(error)) return;
      if (isGeoAccessError(error)) {
        toast.error(error.message);
        return;
      }
      toast.error(
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Không mở được bàn",
      );
    },
  });

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col px-5 pb-8 pt-5">
      <TableScreenHeader />
      <h1 className="text-[40px] font-extrabold leading-none text-white">Tạo bàn</h1>

      <label className="mt-7 text-[15px] text-[#94A3B8]" htmlFor="table-title">
        Tên bàn
      </label>
      <Input
        id="table-title"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Lẩu bò sau giờ làm"
        className="mt-2 h-12 rounded-2xl border-0 bg-[#0E1A2E] px-4 text-[16px] text-white placeholder:text-[#64748B]"
      />

      <label className="mt-5 text-[15px] text-[#94A3B8]" htmlFor="table-venue">
        Quán
      </label>
      <Input
        id="table-venue"
        value={venueName}
        onChange={(event) => setVenueName(event.target.value)}
        placeholder="Lẩu bò Cô Ba"
        className="mt-2 h-12 rounded-2xl border-0 bg-[#0E1A2E] px-4 text-[16px] text-white placeholder:text-[#64748B]"
      />

      <button
        type="button"
        onClick={() => setTimeSheetOpen(true)}
        className="mt-6 flex items-center justify-between border-b border-white/10 py-4 text-left"
      >
        <span className="text-[16px] text-white">Giờ hẹn</span>
        <span className="flex items-center gap-1 text-[16px] text-white">
          {meetTime}
          <ChevronRight className="size-4 text-[#94A3B8]" />
        </span>
      </button>

      <div className="flex items-center justify-between border-b border-white/10 py-4">
        <span className="text-[16px] text-white">Chỗ trống</span>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setGuestSeats((n) => Math.max(1, n - 1))}
            className="size-9 rounded-xl bg-[#152033] text-lg text-white hover:bg-[#1C2B44]"
          >
            −
          </Button>
          <span className="w-5 text-center text-[18px] font-semibold text-white">
            {guestSeats}
          </span>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setGuestSeats((n) => Math.min(5, n + 1))}
            className="size-9 rounded-xl bg-[#152033] text-lg text-white hover:bg-[#1C2B44]"
          >
            +
          </Button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setBillPolicy((current) => nextBillPolicy(current))}
        className="flex items-center justify-between border-b border-white/10 py-4 text-left"
      >
        <span className="text-[16px] text-white">Chia tiền</span>
        <span className="text-[16px] text-white">{formatBillPolicy(billPolicy)}</span>
      </button>

      <div className="mt-auto pt-10">
        <TablesCtaButton
          disabled={createMutation.isPending}
          onClick={() => createMutation.mutate()}
        >
          Mở bàn
        </TablesCtaButton>
      </div>

      <Sheet open={timeSheetOpen} onOpenChange={setTimeSheetOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-3xl border-white/10 bg-[#0B1628] text-white"
        >
          <SheetHeader>
            <SheetTitle className="text-white">Giờ hẹn</SheetTitle>
          </SheetHeader>
          <div className="flex flex-col gap-2 pb-6">
            {TABLE_MEET_TIMES.map((time) => (
              <Button
                key={time}
                type="button"
                variant="ghost"
                onClick={() => {
                  setMeetTime(time);
                  setTimeSheetOpen(false);
                }}
                className={`h-12 justify-start rounded-xl text-[16px] ${
                  meetTime === time
                    ? "bg-[#2DD4EE] text-black hover:bg-[#2DD4EE]/90"
                    : "bg-[#152033] text-white hover:bg-[#1C2B44]"
                }`}
              >
                {time}
              </Button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
