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
  YemataLogo,
} from "@/components/atoms";
import {
  DrinkerProfileCard,
  type DrinkerProfileValues,
  KycQrHandoffCard,
} from "@/components/molecules";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { isAdult, isFutureBirthDate, UNDER_18_WARNING } from "@/lib/age";
import { ApiError, authApi, mediaApi, profileApi } from "@/lib/api";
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
  const [selfiePreview, setSelfiePreview] = React.useState<string | null>(null);
  const [selfieUrl, setSelfieUrl] = React.useState<string | null>(null);
  const [uploadingSelfie, setUploadingSelfie] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const profileRef = React.useRef<DrinkerProfileValues>({
    displayName: "",
    birthDate: "",
    favDrinks: [],
    drinkingCapacity: null,
    styleTags: [],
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

  function validateProfile(
    values: DrinkerProfileValues,
  ): string | null {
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
          kycGesture: challenge?.gesture,
          kycSelfieUrl: selfieUrl || undefined,
        });
        setSessionFromAuth({
          user: ageResult.user,
          requiresAgeVerification: false,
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
              <YemataLogo size="sm" showIcon />
            </div>
          </div>
          <div className="text-base font-extrabold text-[#F8FAFC]">
            {requiresAgeVerification ? "Xác nhận 18+" : "Xác thực & Hồ sơ"}
          </div>
          <div className="w-8" />
        </div>

        {requiresAgeVerification ? (
          <div className="yemata-glass rounded-2xl px-4 py-3 text-xs leading-relaxed text-[#CBD5E1]">
            Tài khoản đã đăng nhập nhưng chưa xác minh tuổi trên server. Nhập{" "}
            <span className="font-bold text-[#F8FAFC]">ngày sinh thật</span> rồi
            lưu hồ sơ để mở toàn bộ tính năng YÊMATA.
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
          <KycQrHandoffCard onVerified={() => setKycVerified(true)} />
        </div>

        <Card className="yemata-glass rounded-2xl border-0 lg:hidden">
          <CardContent className="flex items-center gap-4 p-4">
            <button
              type="button"
              className="relative shrink-0"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Chọn selfie KYC"
            >
              <Avatar className="size-24 border-3 border-[#38BDF8] shadow-[0_0_24px_rgba(56,189,248,0.5)]">
                <AvatarImage
                  src={selfiePreview || DEMO_MEDIA.avatars.minhAnh}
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
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="user"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (file.size > 5 * 1024 * 1024) {
                  toast.error("Ảnh tối đa 5MB");
                  return;
                }
                setSelfiePreview(URL.createObjectURL(file));
                setUploadingSelfie(true);
                void mediaApi
                  .upload(file, "kyc")
                  .then((res) => {
                    setSelfieUrl(res.url);
                    toast.success("Đã tải selfie KYC");
                  })
                  .catch((error) => {
                    toast.error(
                      error instanceof ApiError
                        ? error.message
                        : "Không tải được selfie",
                    );
                  })
                  .finally(() => setUploadingSelfie(false));
              }}
            />

            <div className="flex flex-1 flex-col items-start gap-2">
              <KycBadge
                label={
                  kycVerified
                    ? "KYC Đã xác thực ✓"
                    : selfieUrl
                      ? "Selfie đã sẵn sàng"
                      : challenge?.instruction || "Xác nhận 18+ để tiếp tục"
                }
                className="px-3 py-1 text-xs"
              />
              <p className="text-xs leading-relaxed text-[#CBD5E1]">
                {uploadingSelfie
                  ? "Đang tải selfie..."
                  : challenge?.instruction ||
                    "Chạm avatar để chọn/chụp selfie (JPG/PNG/WebP ≤ 5MB)."}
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
          onChange={(values) => {
            profileRef.current = values;
          }}
        />

        <div className="pt-1 lg:flex lg:justify-end">
          <PrimaryGradientButton
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="yemata-cta h-12 w-full rounded-full text-sm font-bold lg:w-auto lg:px-10"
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
