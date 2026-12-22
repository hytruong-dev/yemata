"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { DrinkingCapacity, FavDrink, StyleTag } from "@/lib/api/types";
import { PrimaryGradientButton, YemataLogo } from "@/components/atoms";
import {
  DrinkerProfileCard,
  type DrinkerProfileValues,
} from "@/components/molecules";
import { isAdult, isFutureBirthDate, UNDER_18_WARNING } from "@/lib/age";
import { ApiError, authApi, profileApi } from "@/lib/api";
import {
  birthDateForForm,
  deriveRequiresProfileSetup,
  displayNameForForm,
} from "@/lib/auth/needs-onboarding";
import { useAuth } from "@/providers/auth-provider";

export function KycProfileView() {
  const router = useRouter();
  const {
    user,
    profile,
    setSessionFromAuth,
    refreshProfile,
    requiresAgeVerification,
    requiresProfileSetup,
    logout,
  } = useAuth();
  const [saving, setSaving] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const [leaveDialogOpen, setLeaveDialogOpen] = React.useState(false);
  const profileRef = React.useRef<DrinkerProfileValues>({
    displayName: "",
    birthDate: "",
    favDrinks: [],
    drinkingCapacity: null,
    styleTags: [],
  });

  const initialDisplayName = displayNameForForm(
    profile?.displayName ?? user?.displayName,
  );
  const initialBirthDate = birthDateForForm(profile?.birthDate ?? null);
  const initialFavDrinks = React.useMemo(
    () => (profile?.favDrinks ?? []) as FavDrink[],
    [profile?.favDrinks],
  );
  const initialDrinkingCapacity =
    (profile?.drinkingCapacity as DrinkingCapacity | null | undefined) ?? null;
  const initialStyleTags = React.useMemo(
    () => (profile?.styleTags ?? []) as StyleTag[],
    [profile?.styleTags],
  );

  function handleBack() {
    if (requiresAgeVerification || requiresProfileSetup) {
      setLeaveDialogOpen(true);
      return;
    }
    router.back();
  }

  async function confirmLeaveToLogin() {
    setLeaving(true);
    try {
      await logout();
    } finally {
      setLeaving(false);
      setLeaveDialogOpen(false);
    }
  }

  function validateProfile(values: DrinkerProfileValues): string | null {
    const name = values.displayName.trim();
    if (!name) return "Vui lòng nhập tên hiển thị.";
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
    const needsAgeOrProfile =
      requiresAgeVerification ||
      !user?.isAdultVerified ||
      requiresProfileSetup;

    setSaving(true);
    try {
      if (needsAgeOrProfile) {
        const ageResult = await authApi.verifyAgeKyc({
          birthDate: values.birthDate,
          displayName,
          drinkingCapacity,
          favDrinks: values.favDrinks,
          styleTags: values.styleTags,
          gpsConsent: true,
          kycConsent: true,
        });
        const faceGate =
          ageResult.requiresFaceKyc ??
          (!ageResult.user.isKycVerified ||
            Boolean(ageResult.user.kycReverifyRequired));
        const profileSetup = deriveRequiresProfileSetup(
          {
            ...ageResult.user,
            requiresProfileSetup:
              ageResult.requiresProfileSetup ??
              ageResult.user.requiresProfileSetup,
            isProfileCompleted:
              ageResult.isProfileCompleted ?? ageResult.user.isProfileCompleted,
          },
          ageResult.requiresProfileSetup,
        );
        setSessionFromAuth({
          user: ageResult.user,
          requiresAgeVerification: ageResult.requiresAgeVerification ?? false,
          requiresFaceKyc: faceGate,
          requiresProfileSetup: profileSetup,
          skipProfileRefresh: true,
        });
      } else {
        await profileApi.update({
          displayName,
          drinkingCapacity,
          favDrinks: values.favDrinks,
          styleTags: values.styleTags,
        });
      }

      await refreshProfile().catch(() => undefined);
      toast.success("Đã lưu hồ sơ. Tiếp tục khám phá nhé!");
      router.push("/discover");
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Không lưu được hồ sơ.",
      );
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
              onClick={handleBack}
              aria-label={
                requiresAgeVerification ? "Quay lại đăng nhập" : "Quay lại"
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
            {requiresAgeVerification ? "Xác nhận 18+" : "Hồ sơ Thần Cồn"}
          </div>
          <div className="w-8" />
        </div>

        {requiresAgeVerification ? (
          <div className="yemata-glass rounded-2xl px-4 py-3 text-xs leading-relaxed text-[#CBD5E1]">
            Nhập{" "}
            <span className="font-bold text-[#F8FAFC]">ngày sinh thật</span> để
            mở xem giao diện. Quét khuôn mặt sẽ được hỏi khi tính năng cần.
          </div>
        ) : null}

        <DrinkerProfileCard
          initialDisplayName={initialDisplayName}
          initialBirthDate={initialBirthDate}
          initialFavDrinks={initialFavDrinks}
          initialDrinkingCapacity={initialDrinkingCapacity}
          initialStyleTags={initialStyleTags}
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

      <AlertDialog open={leaveDialogOpen} onOpenChange={setLeaveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Thoát và đăng nhập lại?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn chưa hoàn tất hồ sơ / xác nhận 18+. Thoát sẽ đăng xuất phiên
              hiện tại và quay lại màn đăng nhập.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={leaving}>Ở lại</AlertDialogCancel>
            <AlertDialogAction
              disabled={leaving}
              onClick={() => void confirmLeaveToLogin()}
            >
              {leaving ? "Đang thoát..." : "Thoát đăng nhập"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
