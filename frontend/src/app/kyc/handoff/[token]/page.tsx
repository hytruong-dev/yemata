"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { KycFaceFlow } from "@/components/organisms/kyc-face-flow";
import {
  KycClockIcon,
  KycConsentBlock,
  KycHandoffDevicesIcon,
  KycV3Cta,
  KycV3Shell,
} from "@/components/molecules/kyc-v3-shell";
import { authApi, authStorage } from "@/lib/api";
import { useAuth } from "@/providers/auth-provider";

export default function KycHandoffPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";
  const router = useRouter();
  const { setSessionFromAuth, refreshProfile } = useAuth();
  const [started, setStarted] = React.useState(false);
  const [consented, setConsented] = React.useState(false);

  const publicQuery = useQuery({
    queryKey: ["auth", "kyc-handoff-public", token],
    enabled: Boolean(token),
    queryFn: () => authApi.getKycHandoffPublic(token),
    retry: false,
  });

  const handoff = publicQuery.data;
  const expiredByTime = Boolean(
    handoff?.expiresAt && Date.parse(handoff.expiresAt) <= Date.now(),
  );
  const expired =
    !token || publicQuery.isError || expiredByTime;
  const alreadyDone = handoff?.status === "completed";
  const livenessSteps = handoff?.livenessSteps ?? [];
  const minFrames = handoff?.minFrames ?? 3;
  const minMotionScore = handoff?.minMotionScore ?? 0.15;

  function closePage() {
    window.close();
    router.replace("/login");
  }

  async function completeHandoff(result: {
    selfieUrl: string;
    telemetry: Parameters<typeof authApi.completeKycHandoff>[1]["liveness"];
  }) {
    const completed = await authApi.completeKycHandoff(token, {
      gpsConsent: true,
      kycConsent: true,
      kycSelfieUrl: result.selfieUrl,
      liveness: result.telemetry,
    });

    if (completed.accessToken && completed.refreshToken) {
      authStorage.setTokens(completed.accessToken, completed.refreshToken);
      if (completed.user) {
        setSessionFromAuth({
          user: completed.user,
          requiresAgeVerification: !completed.user.isAdultVerified,
          requiresFaceKyc: !completed.user.isKycVerified,
        });
      }
    } else {
      await refreshProfile().catch(() => undefined);
    }
  }

  if (publicQuery.isLoading) {
    return (
      <KycV3Shell>
        <p className="mt-10 text-sm text-[#94A3B8]">Đang tải hướng dẫn...</p>
      </KycV3Shell>
    );
  }

  if (expired && !alreadyDone) {
    return (
      <KycV3Shell onBack={closePage} footer={<KycV3Cta onClick={closePage}>Đóng</KycV3Cta>}>
        <div className="mt-16">
          <KycClockIcon />
        </div>
        <h1 className="mt-8 text-[32px] font-extrabold leading-tight">
          Mã đã hết hạn
        </h1>
        <p className="mt-2 text-[16px] text-[#94A3B8]">
          Mở mã mới trên máy tính rồi quét lại.
        </p>
      </KycV3Shell>
    );
  }

  if (alreadyDone) {
    return (
      <KycV3Shell footer={<KycV3Cta onClick={closePage}>Đóng</KycV3Cta>}>
        <h1 className="mt-10 text-[28px] font-extrabold">Đã xác minh</h1>
        <p className="mt-2 text-[16px] text-[#94A3B8]">
          Kết quả đã cập nhật trên máy tính.
        </p>
      </KycV3Shell>
    );
  }

  if (started) {
    return (
      <KycFaceFlow
        mode="handoff"
        initialStep="scan"
        initialConsented
        handoffToken={token}
        presetSteps={
          livenessSteps.length
            ? livenessSteps
            : handoff
              ? [
                  {
                    code: handoff.gesture || "thumbs_up",
                    order: 1,
                    instruction: handoff.instruction,
                  },
                ]
              : []
        }
        presetMinFrames={minFrames}
        presetMinMotionScore={minMotionScore}
        onLater={closePage}
        onScanClose={() => setStarted(false)}
        onSuccess={closePage}
        onHandoffScan={completeHandoff}
      />
    );
  }

  return (
    <KycV3Shell
      footer={
        <KycV3Cta
          disabled={!consented}
          onClick={() => {
            if (!consented) return;
            setStarted(true);
          }}
        >
          Mở camera
        </KycV3Cta>
      }
    >
      <h1 className="mt-5 text-[32px] font-extrabold leading-[1.15]">
        Xác minh trên điện thoại
      </h1>
      <p className="mt-2 text-[16px] text-[#94A3B8]">
        Kết quả sẽ cập nhật trên máy tính.
      </p>
      <div className="mt-12">
        <KycHandoffDevicesIcon />
      </div>
      <div className="mt-12">
        <KycConsentBlock checked={consented} onCheckedChange={setConsented} />
      </div>
    </KycV3Shell>
  );
}
