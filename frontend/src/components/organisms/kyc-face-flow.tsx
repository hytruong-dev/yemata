"use client";

import * as React from "react";
import { FaceLivenessScanner } from "@/components/molecules/face-liveness-scanner";
import { KycQrHandoffCard } from "@/components/molecules/kyc-qr-handoff-card";
import {
  KycConsentBlock,
  KycFaceCircle,
  KycScanFaceIcon,
  KycSuccessMark,
  KycV3Cta,
  KycV3Shell,
} from "@/components/molecules/kyc-v3-shell";
import type { FaceLivenessFail, FaceLivenessSuccess } from "@/components/molecules/face-liveness-scanner";
import { mapKycFaceErrorCopy } from "@/lib/kyc-messages";
import { useAuth } from "@/providers/auth-provider";
import { deriveRequiresProfileSetup } from "@/lib/auth/needs-onboarding";

type FlowStep = "consent" | "scan" | "error" | "success" | "qr";

export function KycFaceFlow({
  mode = "authenticated",
  handoffToken,
  presetSteps,
  presetMinFrames,
  presetMinMotionScore,
  onLater,
  onSuccess,
  onHandoffScan,
  onScanClose,
  initialStep = "consent",
  initialConsented = false,
}: {
  mode?: "authenticated" | "handoff";
  handoffToken?: string;
  presetSteps?: React.ComponentProps<typeof FaceLivenessScanner>["presetSteps"];
  presetMinFrames?: number;
  presetMinMotionScore?: number;
  onLater: () => void;
  onSuccess: (result?: FaceLivenessSuccess) => void;
  onHandoffScan?: (result: FaceLivenessSuccess) => void | Promise<void>;
  onScanClose?: () => void;
  initialStep?: "consent" | "scan";
  initialConsented?: boolean;
}) {
  const {
    setSessionFromAuth,
    requiresAgeVerification,
  } = useAuth();
  const [step, setStep] = React.useState<FlowStep>(initialStep);
  const [consented, setConsented] = React.useState(initialConsented);
  const [scannerKey, setScannerKey] = React.useState(0);
  const [fail, setFail] = React.useState<{
    title: string;
    subtitle: string;
    previewUrl?: string | null;
  } | null>(null);
  const successTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  React.useEffect(() => {
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, []);

  function goSuccess(result?: FaceLivenessSuccess) {
    setStep("success");
    successTimerRef.current = setTimeout(() => {
      onSuccess(result);
    }, 1200);
  }

  async function handleAuthenticatedSuccess(result: FaceLivenessSuccess) {
    if (result.user) {
      setSessionFromAuth({
        user: result.user,
        requiresAgeVerification:
          result.requiresAgeVerification ?? requiresAgeVerification,
        requiresFaceKyc: false,
        requiresProfileSetup: deriveRequiresProfileSetup(
          result.user,
          result.requiresProfileSetup,
        ),
        kycReverifyRequired: false,
        kycReverifyReason: null,
        skipProfileRefresh: true,
      });
    }
    goSuccess(result);
  }

  async function handleHandoffSuccess(result: FaceLivenessSuccess) {
    try {
      await onHandoffScan?.(result);
      goSuccess(result);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Không gửi được kết quả quét.";
      const copy = mapKycFaceErrorCopy({ message });
      setFail({
        title: copy.title,
        subtitle: copy.subtitle,
        previewUrl: result.previewUrl,
      });
      setStep("error");
    }
  }

  function handleFail(error: FaceLivenessFail) {
    if (error.cameraUnavailable && mode === "authenticated") {
      setStep("qr");
      return;
    }
    const copy = mapKycFaceErrorCopy({
      code: error.code,
      message: error.message,
    });
    setFail({
      title: copy.title,
      subtitle: copy.subtitle,
      previewUrl: error.previewUrl,
    });
    setStep("error");
  }

  function retryScan() {
    setFail(null);
    setScannerKey((k) => k + 1);
    setStep("scan");
  }

  if (step === "success") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#050B18] px-6 text-white">
        <KycSuccessMark />
        <p className="mt-6 text-[28px] font-extrabold">Đã xác minh</p>
      </div>
    );
  }

  if (step === "error" && fail) {
    return (
      <KycV3Shell onClose={onLater}>
        <div className="mt-10">
          <KycFaceCircle progress={38} tone="orange">
            {fail.previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={fail.previewUrl}
                alt=""
                className="size-full object-cover brightness-[0.55] scale-x-[-1]"
              />
            ) : null}
          </KycFaceCircle>
        </div>
        <h1 className="mt-10 text-[28px] font-extrabold leading-tight">
          {fail.title}
        </h1>
        <p className="mt-2 text-[16px] text-[#94A3B8]">{fail.subtitle}</p>
        <div className="mt-auto pt-10">
          <KycV3Cta onClick={retryScan}>Thử lại</KycV3Cta>
        </div>
      </KycV3Shell>
    );
  }

  if (step === "qr") {
    return (
      <KycV3Shell
        onBack={() => setStep("consent")}
        onClose={onLater}
        footer={
          <button
            type="button"
            onClick={onLater}
            className="h-11 w-full text-[16px] text-[#94A3B8]"
          >
            Để sau
          </button>
        }
      >
        <h1 className="mt-4 text-[28px] font-extrabold leading-tight">
          Quét bằng điện thoại
        </h1>
        <p className="mt-2 text-[16px] text-[#94A3B8]">
          Máy này không mở được camera. Quét mã QR để xác minh trên điện thoại.
        </p>
        <div className="mt-6">
          <KycQrHandoffCard
            onVerified={() => {
              goSuccess();
            }}
          />
        </div>
      </KycV3Shell>
    );
  }

  if (step === "scan") {
    return (
      <KycV3Shell
        onClose={() => {
          if (onScanClose) {
            onScanClose();
            return;
          }
          setStep("consent");
        }}
      >
        <FaceLivenessScanner
          key={scannerKey}
          variant="v3"
          autoStart
          kycConsent={consented}
          mode={mode}
          handoffToken={handoffToken}
          presetSteps={presetSteps}
          presetMinFrames={presetMinFrames}
          presetMinMotionScore={presetMinMotionScore}
          onFail={handleFail}
          onCameraUnavailable={() => {
            if (mode === "authenticated") setStep("qr");
          }}
          onSuccess={
            mode === "handoff" ? handleHandoffSuccess : handleAuthenticatedSuccess
          }
        />
      </KycV3Shell>
    );
  }

  return (
    <KycV3Shell
      onBack={onLater}
      footer={
        <>
          <KycV3Cta
            disabled={!consented}
            onClick={() => {
              if (!consented) return;
              setScannerKey((k) => k + 1);
              setStep("scan");
            }}
          >
            Mở camera
          </KycV3Cta>
          <button
            type="button"
            onClick={onLater}
            className="mt-4 h-11 w-full text-center text-[16px] text-[#94A3B8]"
          >
            Để sau
          </button>
        </>
      }
    >
      <h1 className="mt-5 text-[32px] font-extrabold leading-[1.15]">
        Xác minh khuôn mặt
      </h1>
      <p className="mt-2 text-[16px] text-[#94A3B8]">
        Thực hiện một cử chỉ trước camera.
      </p>
      <div className="mt-10">
        <KycScanFaceIcon />
      </div>
      <div className="mt-10">
        <KycConsentBlock checked={consented} onCheckedChange={setConsented} />
      </div>
    </KycV3Shell>
  );
}
