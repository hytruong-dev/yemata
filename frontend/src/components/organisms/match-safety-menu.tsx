"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MoreVertical } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ApiError, safetyApi } from "@/lib/api";

export function MatchSafetyMenu({
  matchId,
  partnerId,
  partnerName,
  canReview,
}: {
  matchId: string;
  partnerId?: string | null;
  partnerName: string;
  canReview: boolean;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [blockOpen, setBlockOpen] = React.useState(false);

  const blockMutation = useMutation({
    mutationFn: () => {
      if (!partnerId) throw new Error("Thiếu người cần chặn");
      return safetyApi.blockUser(partnerId);
    },
    onSuccess: () => {
      toast.success("Đã chặn người này");
      setBlockOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
      void queryClient.invalidateQueries({ queryKey: ["matches"] });
      void queryClient.invalidateQueries({ queryKey: ["messages", matchId] });
      router.push("/chat");
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : "Không chặn được");
    },
  });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Tuỳ chọn an toàn"
          className="ml-auto flex size-10 items-center justify-center text-white"
        >
          <MoreVertical className="size-6" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="min-w-48 border-white/10 bg-[#122033] text-white"
        >
          <DropdownMenuItem
            className="px-3 py-2 text-[15px] text-white"
            onClick={() => router.push(`/safety?matchId=${matchId}`)}
          >
            An toàn về nhà
          </DropdownMenuItem>
          {canReview ? (
            <DropdownMenuItem
              className="px-3 py-2 text-[15px] text-white"
              onClick={() => router.push(`/safety/review?matchId=${matchId}`)}
            >
              Đánh giá
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem
            className="px-3 py-2 text-[15px] text-white"
            onClick={() => {
              const query = new URLSearchParams({ matchId });
              if (partnerId) query.set("userId", partnerId);
              router.push(`/safety/report?${query.toString()}`);
            }}
          >
            Báo cáo
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            className="px-3 py-2 text-[15px]"
            onClick={() => setBlockOpen(true)}
          >
            Chặn
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Sheet open={blockOpen} onOpenChange={setBlockOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="rounded-t-[28px] border-0 bg-[#122033] px-5 pb-8 pt-3 text-white"
        >
          <div className="mx-auto mb-5 h-1.5 w-12 rounded-full bg-[#64748B]" />
          <SheetHeader className="p-0 text-left">
            <SheetTitle className="text-[28px] font-black text-white">
              Chặn {partnerName}?
            </SheetTitle>
            <SheetDescription className="mt-2 text-[16px] text-[#94A3B8]">
              Hai bạn sẽ không thể nhắn tin cho nhau.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-8 grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setBlockOpen(false)}
              className="h-12 rounded-2xl text-[17px] font-bold text-white hover:bg-white/5 hover:text-white"
            >
              Hủy
            </Button>
            <Button
              type="button"
              disabled={blockMutation.isPending || !partnerId}
              onClick={() => blockMutation.mutate()}
              className="h-12 rounded-2xl bg-[#EF4444] text-[17px] font-bold text-white hover:bg-[#DC2626]"
            >
              Chặn
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
