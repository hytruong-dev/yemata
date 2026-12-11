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
import { cn } from "@/lib/utils";

type LoginStep = "welcome" | "phone" | "otp";

export function LoginAgeGateView() {
  const router = useRouter();
  const [step, setStep] = React.useState<LoginStep>("welcome");
  const [adultConfirmed, setAdultConfirmed] = React.useState(false);
  const [phone, setPhone] = React.useState("");
  const [otp, setOtp] = React.useState("");

  const auth = useLoginAuth({
    adultConfirmed,
    phone,
    otp,
    setOtp,
    googleMountKey: step,
    onSuccess: ({ requiresAgeVerification }) => {
      router.push(requiresAgeVerification ? "/kyc" : "/discover");
    },
  });

  function goToPhoneIfAdult() {
    if (!auth.requireAdult()) return;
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
          <div
            className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-25"
            style={{ backgroundImage: "url(/brand/login-hero.png)" }}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#020617]/85 via-[#020617]/95 to-[#020617]" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(ellipse_at_top,_rgba(56,189,248,0.18),_transparent_70%)]" />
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
            onGoToLogin={goToPhoneIfAdult}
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
            onBack={() => setStep("welcome")}
            onContinue={() => void sendOtpAndGo()}
            sending={auth.sending}
            canResend={auth.secondsLeft <= 0}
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
