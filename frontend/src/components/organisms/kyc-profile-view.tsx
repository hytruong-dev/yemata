"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  KycBadge,
  PrimaryGradientButton,
  YemataLogo,
} from "@/components/atoms";
import {
  DrinkerProfileCard,
  type DrinkerProfileValues,
  FaceLivenessScanner,
  KycQrHandoffCard,
} from "@/components/molecules";
import { isAdult, isFutureBirthDate, UNDER_18_WARNING } from "@/lib/age";
import { ApiError, authApi, profileApi } from "@/lib/api";
import { useAuth } from "@/providers/auth-provider";

export function KycProfileView() {
  const router = useRouter();
  const {
    user,
    setSessionFromAuth,
    refreshProfile,
    requiresAgeVerification,
    requiresFaceKyc,
    requiresOnboarding,
    logout,
  } = useAuth();
  const [kycVerified, setKycVerified] = React.useState(
    Boolean(user?.isKycVerified) && !requiresFaceKyc,
  );
  const [showHandoffHint, setShowHandoffHint] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const [selfiePreview, setSelfiePreview] = React.useState<string | null>(null);
  const [selfieUrl, setSelfieUrl] = React.useState<string | null>(null);
  const [trustBonus, setTrustBonus] = React.useState(15);
  const profileRef = React.useRef<DrinkerProfileValues>({
    displayName: "",
    birthDate: "",
    favDrinks: [],
    drinkingCapacity: null,
    styleTags: [],
  });

  React.useEffect(() => {
    if (user?.isKycVerified && !requiresFaceKyc) {
      setKycVerified(true);
    }
  }, [user?.isKycVerified, requiresFaceKyc]);

  async function handleBack() {
    if (requiresOnboarding) {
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

  function validateProfile(values: DrinkerProfileValues): string | null {
    const name = values.displayName.trim();
    if (!name) {
      return "Vui lòng nhập tên hiển thị.";
    }
    if (!values.birthDate) {
      return "Vui lòng nhập ngày sinh để xác nhận đủ 18 tuổi.";
    }
    if (isFutureBirthDate(values.birthDate)) {
      return "Ngày sinh không được ở tương lai.";
    }
    if (!isAdult(values.birthDate)) {
      return `Hệ thống từ chối đăng ký vì bạn chưa đủ 18 tuổi. ${UNDER_18_WARNING}`;
    }
    if (values.favDrinks.length < 1) {
      return "Vui lòng chọn ít nhất 1 loại đồ uống yêu thích.";
    }
    if (values.favDrinks.length > 3) {
      return "Chọn tối đa 3 loại đồ uống yêu thích.";
    }
    if (!values.drinkingCapacity) {
      return "Vui lòng chọn độ chịu cồn.";
    }
    if (values.styleTags.length < 1) {
      return "Vui lòng chọn ít nhất 1 tâm trạng khi đi nhậu.";
    }
    if (values.styleTags.length > 3) {
      return "Chọn tối đa 3 tâm trạng khi đi nhậu.";
    }
    return null;
  }

  async function handleSave() {
    if (!kycVerified) {
      toast.error("Hãy hoàn tất quét khuôn mặt xác thực người thật trước.");
      return;
    }

    const values = profileRef.current;
    const validationError = validateProfile(values);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    const displayName = values.displayName.trim();
    const drinkingCapacity = values.drinkingCapacity!;

    setSaving(true);
    try {
      if (requiresAgeVerification || !user?.isAdultVerified) {
        const ageResult = await authApi.verifyAgeKyc({
          birthDate: values.birthDate,
          displayName,
          gpsConsent: true,
          kycConsent: true,
          kycSelfieUrl: selfieUrl || undefined,
        });
        setSessionFromAuth({
          user: ageResult.user,
          requiresAgeVerification: false,
          requiresFaceKyc: !ageResult.user.isKycVerified,
          skipProfileRefresh: true,
        });
        setKycVerified(ageResult.kycVerified || ageResult.user.isKycVerified);
      }

      await profileApi.update({
        displayName,
        drinkingCapacity,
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
          : error instanceof Error
            ? error.message
            : "Không lưu được hồ sơ.";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  const canContinue = kycVerified && !saving;
  const progressValue = kycVerified
    ? requiresAgeVerification
      ? 70
      : 100
    : 35;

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
                requiresOnboarding ? "Quay lại đăng nhập" : "Quay lại"
              }
              className="text-[#F8FAFC] hover:bg-[#0F1D36]"
            >
              <ArrowLeft className="size-5" />
            </Button>
            <div className="hidden lg:block">
              <YemataLogo size="sm" showIcon />
            </div>
          </div>
          <div className="text-base font-extrabold text-[#F8FAFC]">
            {requiresOnboarding ? "Xác thực & 18+" : "Hồ sơ Thần Cồn"}
          </div>
          <div className="w-8" />
        </div>

        {requiresOnboarding ? (
          <div className="yemata-glass rounded-2xl px-4 py-3 text-xs leading-relaxed text-[#CBD5E1]">
            Tài khoản phải hoàn tất{" "}
            <span className="font-bold text-[#F8FAFC]">
              quét khuôn mặt người thật
            </span>{" "}
            và xác nhận{" "}
            <span className="font-bold text-[#F8FAFC]">ngày sinh 18+</span> trước
            khi vào app.
          </div>
        ) : null}

        <div className="flex items-center gap-3">
          <Progress
            value={progressValue}
            className="h-2.5 flex-1 bg-[#0F1D36]"
          />
          <span className="text-xs font-extrabold text-[#38BDF8]">
            {progressValue}%
          </span>
        </div>

        {kycVerified ? (
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-950/25 px-4 py-3">
            <Avatar className="size-14 border-2 border-emerald-400/70">
              <AvatarImage
                src={selfiePreview || undefined}
                alt="Selfie KYC"
                className="object-cover"
              />
              <AvatarFallback className="bg-[#13223D] text-sm font-bold text-[#F8FAFC]">
                {(user?.displayName || "YM").slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col gap-1.5">
              <KycBadge
                label={`KYC Đã xác thực ✓ (+${trustBonus} Trust)`}
                className="px-3 py-1 text-xs"
              />
              <p className="text-xs text-[#94A3B8]">
                Đã xác thực người thật. Tiếp tục điền hồ sơ Thần Cồn bên dưới.
              </p>
            </div>
          </div>
        ) : (
          <>
            <FaceLivenessScanner
              mode="authenticated"
              onCameraUnavailable={() => setShowHandoffHint(true)}
              onSuccess={async (result) => {
                setSelfieUrl(result.selfieUrl);
                setSelfiePreview(result.previewUrl);
                setTrustBonus(result.trustBonus ?? 15);
                setKycVerified(Boolean(result.kycVerified ?? true));
                if (result.user) {
                  setSessionFromAuth({
                    user: result.user,
                    requiresAgeVerification:
                      result.requiresAgeVerification ??
                      !result.user.isAdultVerified,
                    requiresFaceKyc: false,
                    skipProfileRefresh: true,
                  });
                } else if (user) {
                  setSessionFromAuth({
                    user: {
                      ...user,
                      isKycVerified: true,
                      trustScore:
                        user.trustScore + (result.trustBonus ?? 15),
                    },
                    requiresAgeVerification,
                    requiresFaceKyc: false,
                    skipProfileRefresh: true,
                  });
                }
              }}
            />

            <div className="space-y-2">
              {showHandoffHint ? (
                <p className="rounded-xl border border-amber-500/35 bg-amber-950/25 px-3 py-2 text-xs text-amber-100">
                  Máy này không mở được Camera — quét QR bằng điện thoại bên dưới
                  để hoàn tất KYC.
                </p>
              ) : null}
              <div className={showHandoffHint ? "block" : "hidden lg:block"}>
                <KycQrHandoffCard
                  onVerified={() => {
                    setKycVerified(true);
                    setShowHandoffHint(false);
                  }}
                />
              </div>
            </div>
          </>
        )}

        <DrinkerProfileCard
          onChange={(values) => {
            profileRef.current = values;
          }}
        />

        <div className="pt-1 lg:flex lg:justify-end">
          <PrimaryGradientButton
            type="button"
            disabled={!canContinue}
            onClick={() => void handleSave()}
            className="yemata-cta h-12 w-full rounded-full text-sm font-bold lg:w-auto lg:px-10"
          >
            <span className="flex size-5 items-center justify-center rounded-full bg-white text-[#2563EB]">
              <Check className="size-3.5 stroke-[3]" />
            </span>
            <span className="flex-1 text-center">
              {saving
                ? "Đang lưu..."
                : !kycVerified
                  ? "Đang chờ quét khuôn mặt xác thực..."
                  : "Lưu hồ sơ & Tiếp tục"}
            </span>
            <ArrowRight className="size-4" />
          </PrimaryGradientButton>
        </div>
      </div>
    </div>
  );
}
