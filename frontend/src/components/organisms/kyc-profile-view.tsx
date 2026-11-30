"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Camera } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  KycBadge,
  PrimaryGradientButton,
  ZomateLogo,
} from "@/components/atoms";
import {
  DrinkerProfileCard,
  KycQrHandoffCard,
} from "@/components/molecules";

export function KycProfileView() {
  const router = useRouter();
  const [kycVerified, setKycVerified] = React.useState(false);

  return (
    <div className="min-h-screen bg-[#071124] px-4 py-6 lg:px-10">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => router.push("/login")}
              aria-label="Quay lại"
              className="text-[#F8FAFC] hover:bg-[#0F1D36]"
            >
              <ArrowLeft className="size-5" />
            </Button>
            <div className="hidden lg:block">
              <ZomateLogo size="sm" />
            </div>
          </div>
          <div className="text-sm font-semibold text-[#F8FAFC]">
            Bước 2/3: Xác thực KYC & Hồ sơ
          </div>
          <span className="text-xs font-bold text-[#38BDF8]">
            {kycVerified ? "100%" : "66%"}
          </span>
        </div>

        <Progress
          value={kycVerified ? 100 : 66}
          className="h-2 bg-[#0F1D36]"
        />

        {/* Desktop: QR Handoff to Mobile */}
        <div className="hidden lg:block">
          {kycVerified ? (
            <Card className="border-[#38BDF8]/50 bg-[#0F1D36] p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <KycBadge label="KYC Đã xác thực từ điện thoại ✓" />
                  <span className="text-sm text-[#CBD5E1]">
                    Tài khoản của bạn đã đồng bộ ảnh selfie thành công.
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setKycVerified(false)}
                  className="border-[#1E3A5F] bg-[#071124] text-[#94A3B8]"
                >
                  Quét lại QR
                </Button>
              </div>
            </Card>
          ) : (
            <KycQrHandoffCard onSimulateVerified={() => setKycVerified(true)} />
          )}
        </div>

        {/* Mobile: Direct Selfie KYC Card */}
        <Card className="border-[#1E3A5F] bg-[#0F1D36] lg:hidden">
          <CardContent className="flex flex-col items-center gap-4 p-6">
            <div className="flex w-full items-center justify-between text-xs text-[#94A3B8]">
              <span>KYC Card</span>
              <button
                type="button"
                onClick={() => setKycVerified((v) => !v)}
                className="text-[#38BDF8] underline"
              >
                Chụp lại
              </button>
            </div>
            <div className="relative flex size-32 items-center justify-center rounded-full border-4 border-[#38BDF8] bg-[#071124] shadow-[0_0_28px_rgba(56,189,248,0.35)]">
              <Avatar className="size-24">
                <AvatarImage src="/assets/avatars/user-minh-anh.png" alt="Selfie KYC" className="object-cover" />
                <AvatarFallback className="bg-[#13223D] text-2xl font-bold text-[#F8FAFC]">
                  QH
                </AvatarFallback>
              </Avatar>
              <span className="absolute -bottom-1 right-1 flex size-8 items-center justify-center rounded-full bg-[#2563EB] text-[#F8FAFC]">
                <Camera className="size-4" />
              </span>
            </div>
            <KycBadge label="KYC Đã xác thực ✓" />
          </CardContent>
        </Card>

        {/* Drinker Profile */}
        <DrinkerProfileCard />

        <div className="flex justify-end">
          <PrimaryGradientButton
            type="button"
            onClick={() => router.push("/discover")}
            className="w-full lg:w-auto lg:px-10"
          >
            Lưu hồ sơ & Tiếp tục
          </PrimaryGradientButton>
        </div>
      </div>
    </div>
  );
}

