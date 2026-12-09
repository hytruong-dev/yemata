"use client";

import * as React from "react";
import { Check, Copy, QrCode, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ApiError, authApi, authStorage } from "@/lib/api";
import { connectSocket, getSocket } from "@/lib/socket";
import { useAuth } from "@/providers/auth-provider";

function formatCountdown(seconds: number) {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const s = Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0");
  return `${m}:${s}`;
}

export function KycQrHandoffCard({
  onVerified,
}: {
  onVerified?: () => void;
}) {
  const { setSessionFromAuth, refreshProfile } = useAuth();
  const [copied, setCopied] = React.useState(false);
  const [handoffUrl, setHandoffUrl] = React.useState("");
  const [token, setToken] = React.useState("");
  const [instruction, setInstruction] = React.useState(
    "Giơ ngón cái rõ khuôn mặt trước camera",
  );
  const [remaining, setRemaining] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [completed, setCompleted] = React.useState(false);

  const applyCompleted = React.useCallback(
    async (payload?: {
      accessToken?: string;
      refreshToken?: string;
      user?: Parameters<typeof setSessionFromAuth>[0]["user"];
    }) => {
      if (completed) return;
      setCompleted(true);
      if (payload?.accessToken && payload.refreshToken) {
        authStorage.setTokens(payload.accessToken, payload.refreshToken);
      }
      if (payload?.user) {
        setSessionFromAuth({
          user: payload.user,
          requiresAgeVerification: !payload.user.isAdultVerified,
          requiresFaceKyc: !payload.user.isKycVerified,
        });
      } else {
        await refreshProfile().catch(() => undefined);
      }
      onVerified?.();
      toast.success("KYC selfie đã đồng bộ từ điện thoại");
    },
    [completed, onVerified, refreshProfile, setSessionFromAuth],
  );

  React.useEffect(() => {
    let cancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | undefined;
    let tickTimer: ReturnType<typeof setInterval> | undefined;

    async function start() {
      setLoading(true);
      try {
        const res = await authApi.createKycHandoff();
        if (cancelled) return;
        setHandoffUrl(res.handoffUrl);
        setToken(res.handoffToken);
        setInstruction(res.instruction || instruction);
        setRemaining(res.expiresInSeconds);

        tickTimer = setInterval(() => {
          setRemaining((prev) => Math.max(0, prev - 1));
        }, 1000);

        pollTimer = setInterval(() => {
          void authApi
            .getKycHandoff(res.handoffToken)
            .then((status) => {
              if (status.status === "completed") {
                void applyCompleted({
                  accessToken: status.accessToken,
                  refreshToken: status.refreshToken,
                  user: status.user,
                });
              }
            })
            .catch(() => undefined);
        }, 2500);

        try {
          const s = connectSocket();
          const onDone = (payload: {
            accessToken?: string;
            refreshToken?: string;
            user?: Parameters<typeof setSessionFromAuth>[0]["user"];
          }) => {
            void applyCompleted(payload);
          };
          s.on("kyc:handoff_completed", onDone);
        } catch {
          // socket optional while age-gating
        }
      } catch (error) {
        if (!cancelled) {
          toast.error(
            error instanceof ApiError
              ? error.message
              : "Không tạo được mã QR KYC",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void start();

    return () => {
      cancelled = true;
      if (pollTimer) clearInterval(pollTimer);
      if (tickTimer) clearInterval(tickTimer);
      getSocket()?.off("kyc:handoff_completed");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount once
  }, []);

  const handleCopy = async () => {
    if (!handoffUrl) return;
    await navigator.clipboard?.writeText(handoffUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const qrSrc = handoffUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(handoffUrl)}`
    : "";

  const shortLabel = handoffUrl
    ? handoffUrl.replace(/^https?:\/\//, "")
    : "Đang tạo link...";

  return (
    <Card className="border-[#1E3A5F] bg-[#0F1D36]/95 shadow-[0_24px_60px_rgba(2,8,23,0.65)]">
      <CardContent className="grid grid-cols-1 gap-8 p-8 md:grid-cols-2 md:items-center">
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h2 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
              Xác thực khuôn mặt qua điện thoại
            </h2>
            <p className="text-sm text-[#94A3B8]">
              Quét mã QR bằng điện thoại (đã đăng nhập cùng tài khoản) để chụp
              selfie KYC và đồng bộ về Web.
            </p>
          </div>

          <ol className="flex flex-col gap-3 text-sm text-[#E2E8F0]">
            <li className="flex items-center gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#2563EB]/25 text-xs font-bold text-[#38BDF8]">
                1
              </span>
              <span>Mở Camera điện thoại</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#2563EB]/25 text-xs font-bold text-[#38BDF8]">
                2
              </span>
              <span>Quét mã QR bên cạnh hoặc mở link KYC</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#2563EB]/25 text-xs font-bold text-[#38BDF8]">
                3
              </span>
              <span>{instruction}</span>
            </li>
          </ol>

          <Badge
            variant="outline"
            className="w-fit border-[#38BDF8]/30 bg-[#071124]/80 px-3.5 py-2 text-xs font-medium text-[#38BDF8]"
          >
            <span className="size-2 rounded-full bg-[#38BDF8] animate-pulse" />
            <span>
              {completed
                ? "Đã xác thực từ điện thoại"
                : loading
                  ? "Đang tạo phiên QR..."
                  : "Đang chờ quét từ điện thoại..."}
            </span>
          </Badge>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={!handoffUrl}
              onClick={() => void handleCopy()}
              className="h-10 rounded-xl border-[#1E3A5F] bg-[#13223D] text-[#F8FAFC] hover:bg-[#1A3158]"
            >
              {copied ? (
                <Check className="size-4 text-[#38BDF8]" />
              ) : (
                <Copy className="size-4" />
              )}
              <span>{copied ? "Đã sao chép link KYC" : "Sao chép link KYC"}</span>
            </Button>
            {process.env.NODE_ENV !== "production" && token ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  window.open(`/kyc/handoff/${token}`, "_blank", "noopener")
                }
                className="h-10 text-xs text-[#38BDF8] hover:bg-[#13223D]"
              >
                <Smartphone className="size-4" />
                <span>Mở link handoff (dev)</span>
              </Button>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#2563EB]/40 bg-[#071124]/80 p-6 shadow-[0_0_40px_rgba(37,99,235,0.18)]">
          <div className="flex size-48 items-center justify-center rounded-2xl bg-white p-3">
            {qrSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrSrc} alt="KYC QR" className="size-40 object-contain" />
            ) : (
              <QrCode className="size-40 text-[#071124]" strokeWidth={1.5} />
            )}
          </div>
          <code className="mt-4 max-w-full truncate text-xs font-medium text-[#CBD5E1]">
            {shortLabel}
          </code>
          <span className="mt-1 text-xs text-[#94A3B8]">
            Hết hạn sau{" "}
            <strong className="text-[#F8FAFC]">
              {formatCountdown(remaining)}
            </strong>
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
