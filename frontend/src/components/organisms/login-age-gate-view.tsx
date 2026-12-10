"use client";

import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import {
  LegalComplianceBanner,
  YemataMascot,
} from "@/components/atoms";
import { PhoneOtpForm } from "@/components/molecules";

export function LoginAgeGateView() {
  const router = useRouter();

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#050D1E] px-4 py-8">
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#2563EB]/25 via-[#38BDF8]/10 to-transparent blur-2xl" />

      <div className="relative z-10 grid w-full max-w-5xl grid-cols-1 items-center gap-6 lg:grid-cols-2 lg:gap-12">
        <div className="flex flex-col items-center gap-2 text-center lg:items-start lg:text-left">
          <YemataMascot />
          <div className="flex flex-col items-center lg:items-start">
            <h1 className="bg-gradient-to-b from-[#FFFFFF] via-[#7DD3FC] to-[#2563EB] bg-clip-text text-5xl font-black italic tracking-tight text-transparent drop-shadow-[0_0_24px_rgba(56,189,248,0.55)]">
              YÊMATA
            </h1>
            <div className="mt-1 h-1 w-40 rounded-full bg-gradient-to-r from-transparent via-[#38BDF8] to-transparent" />
          </div>

          <div className="mt-2 flex w-full max-w-xs items-center gap-3">
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#1E3A6E]" />
            <span className="text-xs font-semibold text-[#E2E8F0]">
              Kết nối bàn nhậu văn minh
            </span>
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#1E3A6E]" />
          </div>

          <div className="hidden flex-wrap gap-2 pt-3 lg:flex">
            {["KYC 100%", "Ẩn vị trí 300m", "VietQR Campuchia"].map((pill) => (
              <Badge
                key={pill}
                variant="outline"
                className="border-[#1E3A6E] bg-[#0C1A36] px-3 py-1 text-xs text-[#CBD5E1]"
              >
                {pill}
              </Badge>
            ))}
          </div>

          <div className="hidden w-full max-w-md pt-2 lg:block">
            <LegalComplianceBanner />
          </div>
        </div>

        <div className="mx-auto w-full max-w-sm lg:max-w-md">
          <PhoneOtpForm
            onSuccess={({ requiresAgeVerification }) => {
              // Hybrid: only 18+ hard-redirects to /kyc; Face KYC is soft modal later
              router.push(requiresAgeVerification ? "/kyc" : "/discover");
            }}
          />
        </div>
      </div>
    </div>
  );
}
