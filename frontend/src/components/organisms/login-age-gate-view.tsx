"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LegalComplianceBanner } from "@/components/atoms";
import {
  LoginOtpStep,
  LoginPhoneStep,
  LoginWelcomeStep,
} from "@/components/molecules";
import { useLoginAuth } from "@/hooks/use-login-auth";
import { needsOnboarding } from "@/lib/auth/needs-onboarding";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type LoginStep = "welcome" | "phone" | "otp";
type AuthIntent = "register" | "login";

export function LoginAgeGateView() {
  const router = useRouter();
  const [step, setStep] = React.useState<LoginStep>("welcome");
  const [authIntent, setAuthIntent] = React.useState<AuthIntent>("register");
  const [adultConfirmed, setAdultConfirmed] = React.useState(false);
  const [phone, setPhone] = React.useState("");
  const [otp, setOtp] = React.useState("");

  const auth = useLoginAuth({
    adultConfirmed,
    skipAdultGate: authIntent === "login",
    phone,
    otp,
    setOtp,
    googleMountKey: step,
    onSuccess: ({
      requiresAgeVerification,
      requiresFaceKyc,
      requiresProfileSetup,
      requiresOnboarding,
    }) => {
      const goOnboarding = needsOnboarding({
        requiresOnboarding,
        requiresAgeVerification,
        requiresFaceKyc,
        requiresProfileSetup,
      });
      router.push(goOnboarding ? "/onboarding" : "/discover");
    },
  });

  function goToPhoneIfAdult() {
    // Intent updates async — check checkbox directly for register path
    setAuthIntent("register");
    if (!adultConfirmed) {
      toast.error("Bạn cần xác nhận đủ 18 tuổi.");
      return;
    }
    setStep("phone");
  }

  /** Existing accounts: skip soft 18+ checkbox; BE Adult18Guard still enforces. */
  function goToPhoneForLogin() {
    setAuthIntent("login");
    setStep("phone");
  }

  async function sendOtpAndGo() {
    const ok = await auth.handleSendOtp();
    if (ok) setStep("otp");
  }

  const isWelcome = step === "welcome";

  return (
    <div
      className={cn(
        "relative min-h-dvh overflow-x-hidden bg-[#020617]",
        isWelcome ? "overflow-y-auto" : "flex justify-center overflow-y-auto",
      )}
    >
      {!isWelcome ? (
        <>
          {/* Dark neon stage — soft hero haze, not a second lifestyle screen */}
          <div className="pointer-events-none absolute inset-0 bg-[#020617]" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,_rgba(56,189,248,0.22),_transparent_68%)]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-[radial-gradient(ellipse_at_bottom,_rgba(37,99,235,0.12),_transparent_70%)]" />
        </>
      ) : null}

      <div
        className={cn(
          "relative z-10 w-full",
          !isWelcome && "mx-auto max-w-md",
        )}
      >
        {step === "welcome" ? (
          <LoginWelcomeStep
            adultConfirmed={adultConfirmed}
            onAdultConfirmedChange={setAdultConfirmed}
            onContinue={goToPhoneIfAdult}
            onGoToLogin={goToPhoneForLogin}
            googleClientId={auth.googleClientId}
            showOfficialGoogleButton={auth.showOfficialGoogleButton}
            gisReady={auth.gisReady}
            verifying={auth.verifying}
            googleBtnRef={auth.googleBtnRef}
            onGoogleBlocked={() => {
              void auth.requireAdult();
            }}
            onDevGoogleLogin={() => void auth.handleDevGoogleLogin()}
          />
        ) : null}

        {step === "phone" ? (
          <LoginPhoneStep
            phone={phone}
            onPhoneChange={setPhone}
            onBack={() => {
              setAuthIntent("register");
              setStep("welcome");
            }}
            onContinue={() => void sendOtpAndGo()}
            sending={auth.sending}
            canResend={!auth.sending}
            adultConfirmed={adultConfirmed}
            googleClientId={auth.googleClientId}
            showOfficialGoogleButton={auth.showOfficialGoogleButton}
            gisReady={auth.gisReady}
            verifying={auth.verifying}
            googleBtnRef={auth.googleBtnRef}
            onGoogleBlocked={() => {
              void auth.requireAdult();
            }}
            onDevGoogleLogin={() => void auth.handleDevGoogleLogin()}
          />
        ) : null}

        {step === "otp" ? (
          <LoginOtpStep
            phone={phone}
            otp={otp}
            onOtpChange={setOtp}
            onBack={() => setStep("phone")}
            onChangePhone={() => setStep("phone")}
            onResend={() => void auth.handleSendOtp()}
            onConfirm={() => void auth.handleVerify()}
            secondsLeft={auth.secondsLeft}
            resendSecondsLeft={auth.resendSecondsLeft}
            sending={auth.sending}
            verifying={auth.verifying}
          />
        ) : null}

        {step === "welcome" ? (
          <div className="relative z-10 mx-auto hidden max-w-md px-5 pb-6 lg:block">
            <LegalComplianceBanner />
          </div>
        ) : null}
      </div>
    </div>
  );
}
