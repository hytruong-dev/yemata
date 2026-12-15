"use client";

import * as React from "react";
import { toast } from "sonner";
import { API_ERROR_CODES, ApiError, authApi } from "@/lib/api";
import {
  deriveRequiresProfileSetup,
  needsOnboarding,
} from "@/lib/auth/needs-onboarding";
import { env } from "@/lib/env";
import { useAuth } from "@/providers/auth-provider";

type GoogleCredentialResponse = { credential: string };

type GoogleIdConfig = {
  client_id: string;
  callback: (response: GoogleCredentialResponse) => void;
  auto_select?: boolean;
  cancel_on_tap_outside?: boolean;
  use_fedcm_for_prompt?: boolean;
};

type GoogleButtonOptions = {
  theme?: "outline" | "filled_blue" | "filled_black";
  size?: "large" | "medium" | "small";
  shape?: "rectangular" | "pill" | "circle" | "square";
  text?: "signin_with" | "signup_with" | "continue_with" | "signin";
  width?: number | string;
  locale?: string;
  logo_alignment?: "left" | "center";
};

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: GoogleIdConfig) => void;
          renderButton: (
            parent: HTMLElement,
            options: GoogleButtonOptions,
          ) => void;
          prompt: (
            momentListener?: (notification: {
              isNotDisplayed: () => boolean;
              isSkippedMoment: () => boolean;
              isDismissedMoment: () => boolean;
              getNotDisplayedReason: () => string;
              getSkippedReason: () => string;
            }) => void,
          ) => void;
          cancel: () => void;
        };
      };
    };
  }
}

export type LoginAuthSuccess = {
  requiresAgeVerification: boolean;
  requiresFaceKyc: boolean;
  requiresProfileSetup: boolean;
  requiresOnboarding: boolean;
};

function otpErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError)) return fallback;
  if (error.code === API_ERROR_CODES.THROTTLE_RATE_LIMITED) {
    return "Vui lòng chờ trước khi yêu cầu gửi lại mã mới.";
  }
  if (error.code === API_ERROR_CODES.AUTH_OTP_INVALID) {
    return "Mã OTP không đúng hoặc đã hết hạn. Nếu nhập sai nhiều lần, hãy bấm Gửi lại mã.";
  }
  if (error.code === API_ERROR_CODES.SERVICE_UNAVAILABLE) {
    return "Cổng gửi SMS tạm bận. Thử lại sau nhé.";
  }
  return error.message || fallback;
}

export function useLoginAuth({
  adultConfirmed,
  skipAdultGate = false,
  phone,
  otp,
  setOtp,
  onSuccess,
  googleMountKey,
}: {
  adultConfirmed: boolean;
  /** Existing-account login: skip soft 18+ checkbox (BE still enforces Adult18). */
  skipAdultGate?: boolean;
  phone: string;
  otp: string;
  setOtp: (value: string) => void;
  onSuccess?: (result: LoginAuthSuccess) => void;
  /** Remount Google button when step changes (welcome ↔ phone). */
  googleMountKey: string;
}) {
  const { setSessionFromAuth } = useAuth();
  const googleClientId = env.googleClientId;
  const adultOk = skipAdultGate || adultConfirmed;
  const [secondsLeft, setSecondsLeft] = React.useState(0);
  const [resendSecondsLeft, setResendSecondsLeft] = React.useState(0);
  const [otpSent, setOtpSent] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  const [verifying, setVerifying] = React.useState(false);
  const [gisReady, setGisReady] = React.useState(false);
  const googleBtnRef = React.useRef<HTMLDivElement>(null);
  const completeGoogleLoginRef = React.useRef<
    (idToken: string) => Promise<void>
  >(async () => undefined);

  React.useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(
      () => setSecondsLeft((s) => Math.max(0, s - 1)),
      1000,
    );
    return () => clearInterval(timer);
  }, [secondsLeft]);

  React.useEffect(() => {
    if (resendSecondsLeft <= 0) return;
    const timer = setInterval(
      () => setResendSecondsLeft((s) => Math.max(0, s - 1)),
      1000,
    );
    return () => clearInterval(timer);
  }, [resendSecondsLeft]);

  React.useEffect(() => {
    if (!googleClientId) return;

    const markReady = () => setGisReady(true);
    const existing = document.getElementById("google-gsi");
    if (existing) {
      if (window.google?.accounts?.id) {
        markReady();
      } else {
        existing.addEventListener("load", markReady);
        return () => existing.removeEventListener("load", markReady);
      }
      return;
    }

    const script = document.createElement("script");
    script.id = "google-gsi";
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = markReady;
    script.onerror = () =>
      toast.error("Không tải được Google Identity Services");
    document.head.appendChild(script);
  }, [googleClientId]);

  async function completeGoogleLogin(idToken: string) {
    setVerifying(true);
    try {
      const result = await authApi.loginGoogle({ idToken });
      const requiresFaceKyc =
        result.requiresFaceKyc ?? !result.user.isKycVerified;
      const requiresProfileSetup = deriveRequiresProfileSetup(
        {
          ...result.user,
          requiresProfileSetup:
            result.requiresProfileSetup ?? result.user.requiresProfileSetup,
          isProfileCompleted:
            result.isProfileCompleted ?? result.user.isProfileCompleted,
        },
        result.requiresProfileSetup,
      );
      const requiresOnboarding = needsOnboarding({
        requiresOnboarding: result.requiresOnboarding,
        requiresAgeVerification: result.requiresAgeVerification,
        requiresFaceKyc,
        requiresProfileSetup,
      });
      setSessionFromAuth({
        user: result.user,
        requiresAgeVerification: result.requiresAgeVerification,
        requiresFaceKyc,
        requiresProfileSetup,
      });
      onSuccess?.({
        requiresAgeVerification: result.requiresAgeVerification,
        requiresFaceKyc,
        requiresProfileSetup,
        requiresOnboarding,
      });
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : "Đăng nhập Google thất bại.";
      toast.error(message);
    } finally {
      setVerifying(false);
    }
  }

  completeGoogleLoginRef.current = completeGoogleLogin;

  React.useEffect(() => {
    if (!googleClientId || !gisReady || !window.google?.accounts?.id) return;

    window.google.accounts.id.initialize({
      client_id: googleClientId,
      callback: (response) => {
        void completeGoogleLoginRef.current(response.credential);
      },
      auto_select: false,
      cancel_on_tap_outside: true,
    });
  }, [googleClientId, gisReady]);

  React.useEffect(() => {
    if (
      !googleClientId ||
      !gisReady ||
      !adultOk ||
      verifying ||
      !googleBtnRef.current ||
      !window.google?.accounts?.id
    ) {
      return;
    }

    const parent = googleBtnRef.current;
    parent.innerHTML = "";

    const width = Math.max(parent.offsetWidth || parent.clientWidth || 320, 240);
    // Invisible click target over our design shell (filled_black avoids white flash)
    window.google.accounts.id.renderButton(parent, {
      theme: "filled_black",
      size: "large",
      shape: "pill",
      text: "signin_with",
      width,
      locale: "vi",
      logo_alignment: "left",
    });

    return () => {
      parent.innerHTML = "";
    };
  }, [
    googleClientId,
    gisReady,
    adultOk,
    verifying,
    googleMountKey,
  ]);

  function requireAdult(): boolean {
    if (skipAdultGate) return true;
    if (!adultConfirmed) {
      toast.error("Bạn cần xác nhận đủ 18 tuổi.");
      return false;
    }
    return true;
  }

  async function handleSendOtp(): Promise<boolean> {
    if (!requireAdult()) return false;
    setSending(true);
    try {
      const res = await authApi.requestOtp(phone);
      setOtpSent(true);
      setSecondsLeft(res.expiresInSeconds || 300);
      setResendSecondsLeft(
        res.resendAfterSeconds ?? (res.devOtp ? 0 : 60),
      );
      if (res.devOtp) {
        setOtp(res.devOtp);
        toast.success(`OTP (dev): ${res.devOtp}`);
      } else {
        setOtp("");
        toast.success(res.message);
      }
      return true;
    } catch (error) {
      toast.error(otpErrorMessage(error, "Không gửi được OTP. Thử lại nhé."));
      return false;
    } finally {
      setSending(false);
    }
  }

  async function handleVerify() {
    if (!adultOk || otp.length < 6) return;
    setVerifying(true);
    try {
      const result = await authApi.verifyOtp(phone, otp);
      const requiresFaceKyc =
        result.requiresFaceKyc ?? !result.user.isKycVerified;
      const requiresProfileSetup = deriveRequiresProfileSetup(
        {
          ...result.user,
          requiresProfileSetup:
            result.requiresProfileSetup ?? result.user.requiresProfileSetup,
          isProfileCompleted:
            result.isProfileCompleted ?? result.user.isProfileCompleted,
        },
        result.requiresProfileSetup,
      );
      const requiresOnboarding = needsOnboarding({
        requiresOnboarding: result.requiresOnboarding,
        requiresAgeVerification: result.requiresAgeVerification,
        requiresFaceKyc,
        requiresProfileSetup,
      });
      setSessionFromAuth({
        user: result.user,
        requiresAgeVerification: result.requiresAgeVerification,
        requiresFaceKyc,
        requiresProfileSetup,
      });
      onSuccess?.({
        requiresAgeVerification: result.requiresAgeVerification,
        requiresFaceKyc,
        requiresProfileSetup,
        requiresOnboarding,
      });
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code === API_ERROR_CODES.AUTH_OTP_INVALID
      ) {
        setOtp("");
      }
      toast.error(otpErrorMessage(error, "Xác thực OTP thất bại."));
    } finally {
      setVerifying(false);
    }
  }

  async function handleDevGoogleLogin() {
    if (!requireAdult()) return;
    await completeGoogleLogin(`dev-google-${Date.now()}`);
  }

  const showOfficialGoogleButton =
    Boolean(googleClientId) && adultOk && gisReady && !verifying;

  return {
    googleClientId,
    secondsLeft,
    resendSecondsLeft,
    otpSent,
    sending,
    verifying,
    gisReady,
    googleBtnRef,
    showOfficialGoogleButton,
    requireAdult,
    handleSendOtp,
    handleVerify,
    handleDevGoogleLogin,
  };
}

export function formatOtpCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function formatVnPhoneDisplay(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const national =
    digits.startsWith("84") && digits.length > 9
      ? digits.slice(2)
      : digits.startsWith("0")
        ? digits.slice(1)
        : digits;
  if (national.length <= 3) return `+84 ${national}`;
  if (national.length <= 6) {
    return `+84 ${national.slice(0, 3)} ${national.slice(3)}`;
  }
  return `+84 ${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6, 10)}`;
}
