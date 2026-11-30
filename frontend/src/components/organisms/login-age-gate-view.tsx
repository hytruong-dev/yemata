"use client";

import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import {
  LegalComplianceBanner,
  ZomateLogo,
  ZomateMascot,
} from "@/components/atoms";
import { PhoneOtpForm } from "@/components/molecules";

export function LoginAgeGateView() {
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#071124] px-4 py-8">
      <div className="grid w-full max-w-5xl grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-12">
        {/* Hero with Mascot matching 01-mobile-login-age-gate.png */}
        <div className="flex flex-col items-center gap-3 text-center lg:items-start lg:text-left">
          <ZomateMascot />
          <ZomateLogo size="lg" />
          <p className="text-sm font-medium text-[#CBD5E1]">
            Kết nối bàn nhậu văn minh
          </p>

          <div className="hidden flex-wrap gap-2 pt-2 lg:flex">
            {["KYC 100%", "Ẩn vị trí 300m", "VietQR Campuchia"].map((pill) => (
              <Badge
                key={pill}
                variant="outline"
                className="border-[#1E3A5F] bg-[#0F1D36] px-3 py-1 text-xs text-[#CBD5E1]"
              >
                {pill}
              </Badge>
            ))}
          </div>

          <div className="hidden w-full max-w-md pt-1 lg:block">
            <LegalComplianceBanner />
          </div>
        </div>

        {/* Form */}
        <div className="mx-auto w-full max-w-md">
          <PhoneOtpForm onSuccess={() => router.push("/kyc")} />
        </div>
      </div>
    </div>
  );
}
