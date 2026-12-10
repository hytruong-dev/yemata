"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PrimaryGradientButton, YemataLogo } from "@/components/atoms";
import { FaceLivenessScanner } from "@/components/molecules";
import type { KycLivenessTelemetry } from "@/lib/api/types";
import { ApiError, authApi, authStorage } from "@/lib/api";
import { useAuth } from "@/providers/auth-provider";

export default function KycHandoffPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";
  const router = useRouter();
  const { setSessionFromAuth, refreshProfile } = useAuth();
  const [preview, setPreview] = React.useState<string | null>(null);
  const [selfieUrl, setSelfieUrl] = React.useState<string | null>(null);
  const [liveness, setLiveness] = React.useState<KycLivenessTelemetry | null>(
    null,
  );
  const [handoffError, setHandoffError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const publicQuery = useQuery({
    queryKey: ["auth", "kyc-handoff-public", token],
    enabled: Boolean(token),
    queryFn: () => authApi.getKycHandoffPublic(token),
    retry: false,
  });

  const handoff = publicQuery.data;
  const alreadyDone = handoff?.status === "completed";
  const livenessSteps = handoff?.livenessSteps ?? [];
  const minFrames = handoff?.minFrames ?? 3;
  const minMotionScore = handoff?.minMotionScore ?? 0.15;

  async function handleComplete() {
    if (!selfieUrl || !liveness) {
      toast.error("Hãy hoàn tất quét khuôn mặt trước");
      return;
    }
    setSubmitting(true);
    try {
      const result = await authApi.completeKycHandoff(token, {
        gpsConsent: true,
        kycConsent: true,
        kycSelfieUrl: selfieUrl,
        liveness,
      });

      if (result.accessToken && result.refreshToken) {
        authStorage.setTokens(result.accessToken, result.refreshToken);
        if (result.user) {
          setSessionFromAuth({
            user: result.user,
            requiresAgeVerification: !result.user.isAdultVerified,
            requiresFaceKyc: !result.user.isKycVerified,
          });
        }
      } else {
        await refreshProfile().catch(() => undefined);
      }

      toast.success("Đã hoàn tất KYC trên điện thoại");
      router.replace("/kyc");
    } catch (error) {
      const msg =
        error instanceof ApiError ? error.message : "Không hoàn tất được KYC";
      setHandoffError(msg);
      // Reset captured photo so user can immediately re-scan if face mismatched or quality failed
      setSelfieUrl(null);
      setPreview(null);
      setLiveness(null);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[#050D1E] px-4 py-8 text-[#F8FAFC]">
      <div className="mx-auto flex w-full max-w-md flex-col gap-5">
        <YemataLogo size="sm" showIcon />
        <Card className="yemata-glass rounded-2xl border-0">
          <CardHeader>
            <CardTitle className="text-lg font-extrabold">
              Quét khuôn mặt trên điện thoại
            </CardTitle>
            <p className="text-xs text-[#94A3B8]">
              Không cần đăng nhập. Quét mặt trực tiếp bằng Camera rồi gửi về
              Web — không chọn ảnh từ thư viện.
            </p>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {publicQuery.isLoading ? (
              <p className="text-sm text-[#94A3B8]">Đang tải hướng dẫn QR...</p>
            ) : null}

            {publicQuery.isError ? (
              <p className="text-sm text-red-400">
                {publicQuery.error instanceof ApiError
                  ? publicQuery.error.message
                  : "Mã QR không tồn tại hoặc đã hết hạn."}
              </p>
            ) : null}

            {handoff && !alreadyDone ? (
              <div className="rounded-xl border border-[#38BDF8]/35 bg-[#071633] p-3 text-xs leading-relaxed text-[#CBD5E1]">
                <span className="font-bold text-[#38BDF8]">Cử chỉ: </span>
                {handoff.instruction}
                {handoff.expiresAt ? (
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    Hết hạn:{" "}
                    {new Date(handoff.expiresAt).toLocaleString("vi-VN")}
                  </p>
                ) : null}
              </div>
            ) : null}

            {alreadyDone ? (
              <p className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-sm text-emerald-300">
                Phiên QR này đã hoàn tất KYC. Bạn có thể đóng trang.
              </p>
            ) : null}

            {handoffError ? (
              <div className="rounded-xl border border-red-500/65 bg-red-950/50 p-3 text-xs leading-relaxed text-red-100">
                <p className="font-bold text-red-200">Xác thực khuôn mặt không hợp lệ</p>
                <p className="mt-1">{handoffError}</p>
              </div>
            ) : null}

            {!alreadyDone && !publicQuery.isError && handoff ? (
              <>
                {selfieUrl && preview ? (
                  <div className="overflow-hidden rounded-2xl border border-emerald-500/40">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={preview}
                      alt="Selfie KYC"
                      className="aspect-[3/4] w-full object-cover"
                    />
                    <p className="bg-emerald-950/40 px-3 py-2 text-center text-xs text-emerald-300">
                      Đã quét khuôn mặt — gửi về Web để hoàn tất
                    </p>
                  </div>
                ) : (
                  <FaceLivenessScanner
                    mode="handoff"
                    handoffToken={token}
                    presetSteps={
                      livenessSteps.length
                        ? livenessSteps
                        : [
                            {
                              code: handoff.gesture || "thumbs_up",
                              order: 1,
                              instruction: handoff.instruction,
                            },
                          ]
                    }
                    presetMinFrames={minFrames}
                    presetMinMotionScore={minMotionScore}
                    disabled={publicQuery.isLoading}
                    onSuccess={(result) => {
                      setHandoffError(null);
                      setSelfieUrl(result.selfieUrl);
                      setPreview(result.previewUrl);
                      setLiveness(result.telemetry);
                    }}
                  />
                )}

                <PrimaryGradientButton
                  type="button"
                  disabled={submitting || !selfieUrl || !liveness}
                  onClick={() => void handleComplete()}
                  className="yemata-cta h-12 w-full rounded-full text-sm font-bold"
                >
                  <Check className="size-4" />
                  <span>
                    {submitting ? "Đang gửi..." : "Hoàn tất KYC & Gửi về Web"}
                  </span>
                </PrimaryGradientButton>
              </>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
