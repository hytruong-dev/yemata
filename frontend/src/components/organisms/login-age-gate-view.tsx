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

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#050D1E] px-4 py-8">
      <div
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-35"
        style={{ backgroundImage: "url(/brand/login-hero.png)" }}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#050D1E]/80 via-[#050D1E]/92 to-[#050D1E]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#2563EB]/25 via-[#38BDF8]/10 to-transparent blur-2xl" />

      <div className="relative z-10 flex w-full max-w-sm flex-col gap-4">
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
          <div className="hidden pt-1 lg:block">
            <LegalComplianceBanner />
          </div>
        ) : null}
      </div>
    </div>
  );
}
