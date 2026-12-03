"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, RefreshCw } from "lucide-react";
import { toast } from "sonner";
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
  type DrinkerProfileValues,
  KycQrHandoffCard,
} from "@/components/molecules";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { ApiError, authApi, profileApi } from "@/lib/api";
import { useAuth } from "@/providers/auth-provider";

export function KycProfileView() {
  const router = useRouter();
  const {
    user,
    setSessionFromAuth,
    refreshProfile,
    requiresAgeVerification,
    logout,
  } = useAuth();
  const [kycVerified, setKycVerified] = React.useState(
    Boolean(user?.isKycVerified),
  );
  const [challenge, setChallenge] = React.useState<{
    gesture: string;
    instruction: string;
  } | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const profileRef = React.useRef<DrinkerProfileValues>({
    displayName: user?.displayName || "ZoMate Member",
    birthDate: "1998-01-01",
    favDrinks: ["craft_beer", "cocktail"],
    drinkingCapacity: "moderate",
    styleTags: ["no_pressure", "storyteller"],
  });

  React.useEffect(() => {
    void authApi
      .getKycChallenge()
      .then((res) =>
        setChallenge({ gesture: res.gesture, instruction: res.instruction }),
      )
      .catch(() => {
        // optional when already age-verified
      });
  }, []);

  async function handleBack() {
    // Age gate locks every route except /kyc while authenticated.
    // Leaving without verifying means ending the session and returning to login.
    if (requiresAgeVerification) {
      setLeaving(true);
      try {
        await logout();
      } finally {
        setLeaving(false);
      }
      return;
    }
    router.back();
  }

  async function handleSave() {
    const values = profileRef.current;
    setSaving(true);
    try {
      if (requiresAgeVerification || !user?.isAdultVerified) {
        const ageResult = await authApi.verifyAgeKyc({
          birthDate: values.birthDate,
          displayName: values.displayName,
          gpsConsent: true,
          kycConsent: true,
          kycGesture: challenge?.gesture,
        });
        setSessionFromAuth({
          user: ageResult.user,
          requiresAgeVerification: false,
        });
        setKycVerified(ageResult.kycVerified || ageResult.user.isKycVerified);
      }

      await profileApi.update({
        displayName: values.displayName,
        drinkingCapacity: values.drinkingCapacity,
        favDrinks: values.favDrinks,
        styleTags: values.styleTags,
      });
      await refreshProfile().catch(() => undefined);
      toast.success("Đã lưu hồ sơ. Tiếp tục khám phá nhé!");
      router.push("/lenden");
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : "Không lưu được hồ sơ.";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#050D1E] px-4 py-5 lg:px-10">
      <div className="mx-auto flex w-full max-w-md flex-col gap-4 lg:max-w-5xl">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              disabled={leaving || saving}
              onClick={() => void handleBack()}
              aria-label={
                requiresAgeVerification
                  ? "Quay lại đăng nhập"
                  : "Quay lại"
              }
              className="text-[#F8FAFC] hover:bg-[#0F1D36]"
            >
              <ArrowLeft className="size-5" />
            </Button>
            <div className="hidden lg:block">
              <ZomateLogo size="sm" showIcon />
            </div>
          </div>
          <div className="text-base font-extrabold text-[#F8FAFC]">
            {requiresAgeVerification ? "Xác nhận 18+" : "Xác thực & Hồ sơ"}
          </div>
          <div className="w-8" />
        </div>

        {requiresAgeVerification ? (
          <div className="zomate-glass rounded-2xl px-4 py-3 text-xs leading-relaxed text-[#CBD5E1]">
            Tài khoản đã đăng nhập nhưng chưa xác minh tuổi trên server. Nhập{" "}
            <span className="font-bold text-[#F8FAFC]">ngày sinh thật</span> rồi
            lưu hồ sơ để mở toàn bộ tính năng ZÔMATE.
          </div>
        ) : null}

        <div className="flex items-center gap-3">
          <Progress
            value={kycVerified ? 100 : requiresAgeVerification ? 40 : 66}
            className="h-2.5 flex-1 bg-[#0F1D36]"
          />
          <span className="text-xs font-extrabold text-[#38BDF8]">
            {kycVerified ? "100%" : requiresAgeVerification ? "40%" : "66%"}
          </span>
        </div>

        <div className="hidden lg:block">
          <KycQrHandoffCard onSimulateVerified={() => setKycVerified(true)} />
        </div>

        <Card className="zomate-glass rounded-2xl border-0 lg:hidden">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="relative shrink-0">
              <Avatar className="size-24 border-3 border-[#38BDF8] shadow-[0_0_24px_rgba(56,189,248,0.5)]">
                <AvatarImage
                  src={DEMO_MEDIA.avatars.minhAnh}
                  alt="Selfie KYC"
                  className="object-cover"
                />
                <AvatarFallback className="bg-[#13223D] text-xl font-bold text-[#F8FAFC]">
                  {(user?.displayName || "ZM").slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <span className="absolute bottom-0 right-0 flex size-7 items-center justify-center rounded-full border-2 border-[#050D1E] bg-[#2563EB] text-white">
                <Check className="size-4 stroke-[3]" />
              </span>
            </div>

            <div className="flex flex-1 flex-col items-start gap-2">
              <KycBadge
                label={
                  kycVerified
                    ? "KYC Đã xác thực ✓"
                    : challenge?.instruction || "Xác nhận 18+ để tiếp tục"
                }
                className="px-3 py-1 text-xs"
              />
              <p className="text-xs leading-relaxed text-[#CBD5E1]">
                {challenge?.instruction ||
                  "Thông tin của bạn được bảo vệ. Selfie KYC là tùy chọn."}
              </p>
              <button
                type="button"
                onClick={() =>
                  void authApi.getKycChallenge().then((res) => {
                    setChallenge({
                      gesture: res.gesture,
                      instruction: res.instruction,
                    });
                    toast.message(res.instruction);
                  })
                }
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#38BDF8]"
              >
                <RefreshCw className="size-3.5" />
                <span>Đổi challenge</span>
              </button>
            </div>
          </CardContent>
        </Card>

        <DrinkerProfileCard
          initialDisplayName={user?.displayName || ""}
          onChange={(values) => {
            profileRef.current = values;
          }}
        />

        <div className="pt-1 lg:flex lg:justify-end">
          <PrimaryGradientButton
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="zomate-cta h-12 w-full rounded-full text-sm font-bold lg:w-auto lg:px-10"
          >
            <span className="flex size-5 items-center justify-center rounded-full bg-white text-[#2563EB]">
              <Check className="size-3.5 stroke-[3]" />
            </span>
            <span className="flex-1 text-center">
              {saving
                ? "Đang lưu..."
                : requiresAgeVerification
                  ? "Xác nhận 18+ & Tiếp tục"
                  : "Lưu hồ sơ & Tiếp tục"}
            </span>
            <ArrowRight className="size-4" />
          </PrimaryGradientButton>
        </div>
      </div>
    </div>
  );
}
