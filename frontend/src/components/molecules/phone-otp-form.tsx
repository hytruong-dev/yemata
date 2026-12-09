"use client";

import * as React from "react";
import { ArrowRight, Phone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Switch } from "@/components/ui/switch";
import {
  NoDrinkDriveSvg,
  PrimaryGradientButton,
  SaigonSkylineSvg,
} from "@/components/atoms";
import { ApiError, authApi } from "@/lib/api";
import { env } from "@/lib/env";
import { cn } from "@/lib/utils";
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

export function PhoneOtpForm({
  onSuccess,
}: {
  onSuccess?: (result: {
    requiresAgeVerification: boolean;
    requiresFaceKyc: boolean;
    requiresOnboarding: boolean;
  }) => void;
}) {
  const { setSessionFromAuth } = useAuth();
  const googleClientId = env.googleClientId;
  const [adultConfirmed, setAdultConfirmed] = React.useState(false);
  const [phone, setPhone] = React.useState("");
  const [otp, setOtp] = React.useState("");
  const [secondsLeft, setSecondsLeft] = React.useState(0);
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
      const requiresOnboarding =
        result.requiresOnboarding ??
        (result.requiresAgeVerification || requiresFaceKyc);
      setSessionFromAuth({
        user: result.user,
        requiresAgeVerification: result.requiresAgeVerification,
        requiresFaceKyc,
      });
      onSuccess?.({
        requiresAgeVerification: result.requiresAgeVerification,
        requiresFaceKyc,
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

  // Initialize GIS once when the script + client ID are ready.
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

  // Official Sign-In button (popup) — avoids One Tap cooldown from prompt().
  React.useEffect(() => {
    if (
      !googleClientId ||
      !gisReady ||
      !adultConfirmed ||
      verifying ||
      !googleBtnRef.current ||
      !window.google?.accounts?.id
    ) {
      return;
    }

    const parent = googleBtnRef.current;
    parent.innerHTML = "";

    const width = Math.max(parent.offsetWidth || parent.clientWidth || 320, 240);
    window.google.accounts.id.renderButton(parent, {
      theme: "outline",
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
  }, [googleClientId, gisReady, adultConfirmed, verifying]);

  async function handleSendOtp() {
    if (!adultConfirmed) {
      toast.error("Bạn cần xác nhận đủ 18 tuổi.");
      return;
    }
    setSending(true);
    try {
      const res = await authApi.requestOtp(phone);
      setOtpSent(true);
      setSecondsLeft(res.expiresInSeconds || 300);
      if (res.devOtp) {
        setOtp(res.devOtp);
        toast.success(`OTP (dev): ${res.devOtp}`);
      } else {
        toast.success(res.message);
      }
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : "Không gửi được OTP. Thử lại nhé.";
      toast.error(message);
    } finally {
      setSending(false);
    }
  }

  async function handleVerify() {
    if (!adultConfirmed || otp.length < 6) return;
    setVerifying(true);
    try {
      const result = await authApi.verifyOtp(phone, otp);
      const requiresFaceKyc =
        result.requiresFaceKyc ?? !result.user.isKycVerified;
      const requiresOnboarding =
        result.requiresOnboarding ??
        (result.requiresAgeVerification || requiresFaceKyc);
      setSessionFromAuth({
        user: result.user,
        requiresAgeVerification: result.requiresAgeVerification,
        requiresFaceKyc,
      });
      onSuccess?.({
        requiresAgeVerification: result.requiresAgeVerification,
        requiresFaceKyc,
        requiresOnboarding,
      });
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : "Xác thực OTP thất bại.";
      toast.error(message);
    } finally {
      setVerifying(false);
    }
  }

  async function handleDevGoogleLogin() {
    if (!adultConfirmed) {
      toast.error("Bạn cần xác nhận đủ 18 tuổi.");
      return;
    }
    // Only when NEXT_PUBLIC_GOOGLE_CLIENT_ID is unset and BE also has no GOOGLE_CLIENT_ID.
    await completeGoogleLogin(`dev-google-${Date.now()}`);
  }

  const showOfficialGoogleButton =
    Boolean(googleClientId) && adultConfirmed && gisReady && !verifying;

  return (
    <Card className="border-0 bg-transparent shadow-none">
      <CardContent className="flex flex-col gap-3.5 p-0">
        <div className="yemata-glass flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#38BDF8]/60 bg-[#071633] text-xs font-black text-[#38BDF8] shadow-[0_0_14px_rgba(56,189,248,0.3)]">
              18+
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold text-[#F8FAFC]">
                Tôi đủ 18 tuổi để đăng nhập
              </span>
              <span className="text-[11px] text-[#94A3B8]">
                Cam kết trước khi nhận OTP — ngày sinh xác minh sau đăng nhập
              </span>
            </div>
          </div>
          <Switch
            checked={adultConfirmed}
            onCheckedChange={setAdultConfirmed}
            aria-label="Cam kết đủ 18 tuổi trước khi đăng nhập"
          />
        </div>

        <div className="yemata-glass relative flex items-center gap-3 overflow-hidden rounded-2xl px-4 py-3">
          <NoDrinkDriveSvg className="size-9" />
          <div className="relative z-10 h-6 w-px bg-[#1E3A6E]" />
          <div className="relative z-10 text-xs font-semibold text-[#F8FAFC]">
            Đã uống rượu, bia —{" "}
            <span className="font-extrabold text-[#38BDF8]">Không lái xe</span>
          </div>
          <SaigonSkylineSvg className="absolute bottom-0 right-0 h-11 w-32 opacity-75" />
        </div>

        <div className="yemata-glass flex items-center gap-2 rounded-2xl p-1.5 pl-3.5">
          <Phone className="size-4 shrink-0 text-[#CBD5E1]" />
          <span className="shrink-0 whitespace-nowrap border-r border-[#1E3A6E] pr-2.5 text-xs font-bold text-[#F8FAFC]">
            +84 ▾
          </span>
          <Input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="h-9 border-0 bg-transparent px-1 text-sm font-medium text-[#F8FAFC] shadow-none focus-visible:ring-0"
            placeholder="090 123 4567"
          />
          <Button
            type="button"
            size="sm"
            disabled={sending || !phone.trim() || secondsLeft > 0}
            onClick={() => void handleSendOtp()}
            className="yemata-cta h-9 shrink-0 rounded-full px-4 text-xs font-bold text-[#F8FAFC]"
          >
            {sending ? "Đang gửi..." : otpSent ? "Gửi lại" : "Gửi OTP"}
          </Button>
        </div>

        <div className="flex flex-col items-center gap-1">
          <InputOTP maxLength={6} value={otp} onChange={setOtp}>
            <InputOTPGroup className="gap-2">
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <InputOTPSlot
                  key={index}
                  index={index}
                  className="yemata-glass size-12 rounded-xl text-lg font-bold text-[#F8FAFC] data-[active=true]:border-[#38BDF8] data-[active=true]:shadow-[0_0_16px_rgba(56,189,248,0.45)]"
                />
              ))}
            </InputOTPGroup>
          </InputOTP>
          <span className="text-[11px] text-[#64748B]">
            {secondsLeft > 0
              ? `Gửi lại sau ${secondsLeft}s`
              : "Có thể gửi lại mã"}
          </span>
        </div>

        <PrimaryGradientButton
          type="button"
          disabled={!adultConfirmed || otp.length < 6 || verifying}
          onClick={() => void handleVerify()}
          className="yemata-cta h-12 w-full rounded-full text-sm font-bold"
        >
          <span className="flex-1 text-center">
            {verifying ? "Đang xác nhận..." : "Xác nhận & Đăng nhập"}
          </span>
          <ArrowRight className="size-4" />
        </PrimaryGradientButton>

        {googleClientId ? (
          <div className="relative min-h-12 w-full">
            {!showOfficialGoogleButton ? (
              <Button
                type="button"
                variant="outline"
                disabled={!adultConfirmed || verifying || !gisReady}
                onClick={() => {
                  if (!adultConfirmed) {
                    toast.error("Bạn cần xác nhận đủ 18 tuổi.");
                  }
                }}
                className="yemata-glass h-12 w-full rounded-full text-sm font-semibold text-[#F8FAFC] hover:bg-[#13284D]"
              >
                <span className="mr-2 font-black text-[#38BDF8]">G</span>
                <span className="text-[#1E3A6E]">|</span>
                <span className="ml-2">
                  {!gisReady
                    ? "Đang tải Google..."
                    : verifying
                      ? "Đang đăng nhập..."
                      : "Đăng nhập bằng Google"}
                </span>
              </Button>
            ) : null}
            <div
              ref={googleBtnRef}
              className={cn(
                "flex h-12 w-full items-center justify-center overflow-hidden rounded-full [&_iframe]:!w-full",
                !showOfficialGoogleButton && "pointer-events-none absolute inset-0 opacity-0",
              )}
              aria-hidden={!showOfficialGoogleButton}
            />
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled={!adultConfirmed || verifying}
            onClick={() => void handleDevGoogleLogin()}
            className="yemata-glass h-12 w-full rounded-full text-sm font-semibold text-[#F8FAFC] hover:bg-[#13284D]"
          >
            <span className="mr-2 font-black text-[#38BDF8]">G</span>
            <span className="text-[#1E3A6E]">|</span>
            <span className="ml-2">Đăng nhập Google (dev)</span>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
