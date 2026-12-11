"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { ApiError, authApi, profileApi } from "@/lib/api";
import { faceKycMessage } from "@/lib/kyc-messages";
import type { KycFaceAuditItem, KycReverifyReason } from "@/lib/api/types";
import { useAuth } from "@/providers/auth-provider";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";
import { cn } from "@/lib/utils";

const PURPOSE_LABEL: Record<string, string> = {
  kyc_liveness: "Quét KYC",
  kyc_handoff: "QR Điện thoại",
  tonight_checkin: "Check-in tối nay",
};

function formatViDate(iso: string | null | undefined) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function outcomeBadge(item: KycFaceAuditItem) {
  const similarity =
    item.similarity != null ? `${Math.round(item.similarity)}%` : null;
  switch (item.outcome) {
    case "enrolled":
      return {
        label: "Đăng ký gốc — 100%",
        className: "border-emerald-400/40 bg-emerald-950/40 text-emerald-300",
      };
    case "matched":
      return {
        label: similarity ? `Khớp — ${similarity}` : "Khớp",
        className: "border-emerald-400/40 bg-emerald-950/40 text-emerald-300",
      };
    case "mismatch":
      return {
        label: similarity ? `Không khớp — ${similarity}` : "Không khớp",
        className: "border-red-400/40 bg-red-950/40 text-red-300",
      };
    case "rejected":
      return {
        label: "Ảnh chưa đạt",
        className: "border-amber-400/40 bg-amber-950/40 text-amber-300",
      };
    default:
      return {
        label: item.outcome,
        className: "border-[#1E3A6E] bg-[#0C1A36] text-[#94A3B8]",
      };
  }
}

export function SettingsView() {
  const router = useRouter();
  const { user, logout, kycReverifyRequired, kycReverifyReason } = useAuth();
  const { ensureFaceKyc, openFaceKyc } = useFaceKycGate();
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  const faceStatusQuery = useQuery({
    queryKey: ["auth", "kyc-face", "status"],
    queryFn: () => authApi.getKycFaceStatus(),
    staleTime: 30_000,
  });

  const faceStatus = faceStatusQuery.data;
  const reverify =
    kycReverifyRequired || Boolean(faceStatus?.kycReverifyRequired);

  const deleteMutation = useMutation({
    mutationFn: () => profileApi.deleteAccount(),
    onSuccess: async () => {
      toast.success("Tài khoản đã được xóa");
      setConfirmOpen(false);
      await logout();
      router.replace("/login");
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Không xóa được tài khoản",
      );
    },
  });

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 py-5 lg:px-8">
      <h1 className="text-2xl font-black tracking-tight text-[#F8FAFC]">
        Cài đặt
      </h1>

      <Card className="yemata-glass rounded-2xl border-0">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-bold text-[#F8FAFC]">
            <ShieldCheck className="size-4 text-[#38BDF8]" />
            Minh bạch sinh trắc khuôn mặt 1:1
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm text-[#94A3B8]">
          {faceStatusQuery.isLoading ? (
            <div className="flex items-center gap-2 text-xs">
              <Loader2 className="size-4 animate-spin text-[#38BDF8]" />
              Đang tải trạng thái khuôn mặt…
            </div>
          ) : faceStatusQuery.isError ? (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-red-300">
                {faceStatusQuery.error instanceof ApiError
                  ? faceStatusQuery.error.message
                  : "Không tải được trạng thái khuôn mặt."}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void faceStatusQuery.refetch()}
                className="w-fit border-[#1E3A6E] bg-transparent text-[#CBD5E1]"
              >
                Thử lại
              </Button>
            </div>
          ) : faceStatus ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                    faceStatus.faceEnrolled
                      ? "border-emerald-400/40 bg-emerald-950/40 text-emerald-300"
                      : "border-amber-400/40 bg-amber-950/40 text-amber-300",
                  )}
                >
                  {faceStatus.faceEnrolled
                    ? "Đã đăng ký khuôn mặt gốc"
                    : "Chưa đăng ký"}
                </Badge>
                {faceStatus.faceEnrolledAt ? (
                  <span className="text-[11px] text-[#64748B]">
                    từ {formatViDate(faceStatus.faceEnrolledAt)}
                  </span>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#1E3A6E] bg-[#071124]/70 p-3 text-xs">
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-[#64748B]">
                    Ngưỡng khớp
                  </p>
                  <p className="mt-0.5 font-semibold text-[#F8FAFC]">
                    ≥ {faceStatus.matchThresholdPercent}%
                  </p>
                  <p className="text-[10px] text-[#64748B]">
                    distance ≤ {faceStatus.matchThresholdDistance}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-[#64748B]">
                    Lần lệch gần đây
                  </p>
                  <p
                    className={cn(
                      "mt-0.5 font-semibold",
                      faceStatus.mismatchCount > 0
                        ? "text-red-300"
                        : "text-[#F8FAFC]",
                    )}
                  >
                    {faceStatus.mismatchCount}/
                    {faceStatus.maxMismatchesBeforeLock}
                  </p>
                </div>
              </div>

              {reverify ? (
                <div className="flex flex-col gap-2 rounded-xl border border-amber-400/30 bg-amber-950/30 p-3">
                  <p className="text-xs text-amber-200">
                    {faceKycMessage({
                      reverify: true,
                      reason: (faceStatus.kycReverifyReason ||
                        kycReverifyReason) as KycReverifyReason | null,
                    })}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      void ensureFaceKyc({
                        force: true,
                        reason: (faceStatus.kycReverifyReason ||
                          kycReverifyReason) as KycReverifyReason | null,
                      })
                    }
                    className="w-fit bg-[#2563EB] text-[#F8FAFC]"
                  >
                    Quét khuôn mặt xác thực lại
                  </Button>
                </div>
              ) : !faceStatus.faceEnrolled ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => openFaceKyc({ force: true })}
                  className="w-fit bg-[#2563EB] text-[#F8FAFC]"
                >
                  Đăng ký khuôn mặt gốc
                </Button>
              ) : null}

              <Separator className="bg-[#1E3A6E]" />

              <div className="flex flex-col gap-2">
                <p className="text-xs font-semibold text-[#CBD5E1]">
                  Lịch sử đối chiếu (20 lần gần nhất)
                </p>
                {faceStatus.recentVerifications.length === 0 ? (
                  <p className="text-[11px] text-[#64748B]">
                    Chưa có lần đối chiếu nào.
                  </p>
                ) : (
                  <ScrollArea className="h-56 rounded-xl border border-[#1E3A6E]">
                    <ul className="flex flex-col gap-2 p-2">
                      {faceStatus.recentVerifications.map((item) => {
                        const badge = outcomeBadge(item);
                        return (
                          <li
                            key={item.id}
                            className="flex flex-col gap-1 rounded-lg border border-[#1E3A6E]/80 bg-[#0C1A36]/80 p-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-medium text-[#F8FAFC]">
                                {PURPOSE_LABEL[item.purpose] || item.purpose}
                              </span>
                              <Badge
                                className={cn(
                                  "rounded-full px-2 py-0 text-[10px] font-semibold",
                                  badge.className,
                                )}
                              >
                                {badge.label}
                              </Badge>
                            </div>
                            <span className="text-[10px] text-[#64748B]">
                              {formatViDate(item.createdAt)}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </ScrollArea>
                )}
              </div>

              <p className="text-[11px] leading-relaxed text-[#64748B]">
                Vector sinh trắc chỉ lưu nội bộ trên máy chủ YÊMATA, không chia
                sẻ bên thứ ba và tự xóa vĩnh viễn khi xóa tài khoản (NĐ
                13/2023/NĐ-CP).
              </p>
            </>
          ) : null}
        </CardContent>
      </Card>

      <Card className="yemata-glass rounded-2xl border-0">
        <CardHeader>
          <CardTitle className="text-base font-bold text-[#F8FAFC]">
            Tài khoản
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm text-[#94A3B8]">
          <p>
            Đang đăng nhập:{" "}
            <span className="font-semibold text-[#F8FAFC]">
              {user?.displayName || "Bạn"}
            </span>
          </p>
          {user?.kycFaceEnrolled ? (
            <p className="text-xs text-emerald-300/90">
              Khuôn mặt gốc đã đăng ký
              {user.kycFaceEnrolledAt
                ? ` · ${formatViDate(user.kycFaceEnrolledAt)}`
                : ""}
            </p>
          ) : null}
          <Button
            type="button"
            variant="destructive"
            onClick={() => setConfirmOpen(true)}
            className="w-full sm:w-auto"
          >
            Xóa tài khoản
          </Button>
        </CardContent>
      </Card>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="border-[#1E3A6E] bg-[#0C1A36] text-[#F8FAFC]">
          <DialogHeader>
            <DialogTitle>Xóa tài khoản?</DialogTitle>
            <DialogDescription className="text-[#94A3B8]">
              Thao tác này không hoàn tác. Toàn bộ hồ sơ và dữ liệu liên quan sẽ
              bị xóa theo chính sách quyền riêng tư của YÊMATA.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              className="border-[#1E3A6E] bg-transparent text-[#CBD5E1]"
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              {deleteMutation.isPending ? "Đang xóa..." : "Xác nhận xóa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
