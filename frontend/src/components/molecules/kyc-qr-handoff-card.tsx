"use client";

import * as React from "react";
import { Check, Copy, QrCode, Smartphone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function KycQrHandoffCard({
  kycUrl = "https://zomate.vn/kyc/8f92a",
  onSimulateVerified,
}: {
  kycUrl?: string;
  onSimulateVerified?: () => void;
}) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    await navigator.clipboard?.writeText(kycUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card className="border-[#1E3A5F] bg-[#0F1D36]/95 shadow-[0_24px_60px_rgba(2,8,23,0.65)]">
      <CardContent className="grid grid-cols-1 gap-8 p-8 md:grid-cols-2 md:items-center">
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h2 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
              Xác thực khuôn mặt qua điện thoại
            </h2>
            <p className="text-sm text-[#94A3B8]">
              Để chống giả mạo camera trên trình duyệt, vui lòng quét mã QR bằng điện thoại để chụp selfie KYC và tự động đồng bộ về Web.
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
              <span>Chụp selfie & tự động đồng bộ về Web</span>
            </li>
          </ol>

          <Badge
            variant="outline"
            className="w-fit border-[#38BDF8]/30 bg-[#071124]/80 px-3.5 py-2 text-xs font-medium text-[#38BDF8]"
          >
            <span className="size-2 rounded-full bg-[#38BDF8] animate-pulse" />
            <span>Đang chờ quét từ điện thoại...</span>
          </Badge>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={handleCopy}
              className="h-10 rounded-xl border-[#1E3A5F] bg-[#13223D] text-[#F8FAFC] hover:bg-[#1A3158]"
            >
              {copied ? <Check className="size-4 text-[#38BDF8]" /> : <Copy className="size-4" />}
              <span>{copied ? "Đã sao chép link KYC" : "Sao chép link KYC"}</span>
            </Button>
            {onSimulateVerified && (
              <Button
                type="button"
                variant="ghost"
                onClick={onSimulateVerified}
                className="h-10 text-xs text-[#38BDF8] hover:bg-[#13223D]"
              >
                <Smartphone className="size-4" />
                <span>Mô phỏng ĐT đã KYC xong</span>
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#2563EB]/40 bg-[#071124]/80 p-6 shadow-[0_0_40px_rgba(37,99,235,0.18)]">
          <div className="flex size-48 items-center justify-center rounded-2xl bg-white p-3">
            <QrCode className="size-40 text-[#071124]" strokeWidth={1.5} />
          </div>
          <code className="mt-4 text-xs font-medium text-[#CBD5E1]">
            zomate.vn/kyc/8f92a
          </code>
          <span className="mt-1 text-xs text-[#94A3B8]">
            Hết hạn sau <strong className="text-[#F8FAFC]">04:52</strong>
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

