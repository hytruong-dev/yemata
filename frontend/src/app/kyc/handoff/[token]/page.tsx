"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Camera, Check } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PrimaryGradientButton, ZomateLogo } from "@/components/atoms";
import { ApiError, authApi, authStorage, mediaApi } from "@/lib/api";
import { useAuth } from "@/providers/auth-provider";

export default function KycHandoffPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";
  const router = useRouter();
  const { setSessionFromAuth, refreshProfile } = useAuth();
  const [preview, setPreview] = React.useState<string | null>(null);
  const [selfieUrl, setSelfieUrl] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const publicQuery = useQuery({
    queryKey: ["auth", "kyc-handoff-public", token],
    enabled: Boolean(token),
    queryFn: () => authApi.getKycHandoffPublic(token),
    retry: false,
  });

  const handoff = publicQuery.data;
  const alreadyDone = handoff?.status === "completed";

  async function handleFile(file: File) {
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ảnh tối đa 5MB");
      return;
    }
    if (!token) {
      toast.error("Thiếu mã QR handoff");
      return;
    }
    setPreview(URL.createObjectURL(file));
    setUploading(true);
    try {
      // BE-1: public upload scoped to handoffToken — no JWT required
      const res = await mediaApi.uploadKycHandoff(token, file);
      setSelfieUrl(res.url);
      toast.success("Đã tải selfie");
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Không tải được selfie",
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleComplete() {
    if (!selfieUrl) {
      toast.error("Hãy chụp hoặc chọn selfie trước");
      return;
    }
    setSubmitting(true);
    try {
      const result = await authApi.completeKycHandoff(token, {
        gpsConsent: true,
        kycConsent: true,
        kycSelfieUrl: selfieUrl,
      });

      if (result.accessToken && result.refreshToken) {
        authStorage.setTokens(result.accessToken, result.refreshToken);
        if (result.user) {
          setSessionFromAuth({
            user: result.user,
            requiresAgeVerification: false,
          });
        }
      } else {
        await refreshProfile().catch(() => undefined);
      }

      toast.success("Đã hoàn tất KYC trên điện thoại");
      router.replace("/kyc");
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Không hoàn tất được KYC",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[#050D1E] px-4 py-8 text-[#F8FAFC]">
      <div className="mx-auto flex w-full max-w-md flex-col gap-5">
        <ZomateLogo size="sm" showIcon />
        <Card className="zomate-glass rounded-2xl border-0">
          <CardHeader>
            <CardTitle className="text-lg font-extrabold">
              Selfie KYC trên điện thoại
            </CardTitle>
            <p className="text-xs text-[#94A3B8]">
              Không cần đăng nhập. Chụp selfie theo cử chỉ rồi gửi để đồng bộ về
              Web.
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

            {!alreadyDone && !publicQuery.isError ? (
              <>
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="flex aspect-[3/4] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[#38BDF8]/50 bg-[#071124]"
                >
                  {preview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={preview}
                      alt="Selfie preview"
                      className="size-full object-cover"
                    />
                  ) : (
                    <>
                      <Camera className="size-10 text-[#38BDF8]" />
                      <span className="mt-2 text-xs text-[#94A3B8]">
                        Chạm để chụp / chọn ảnh
                      </span>
                    </>
                  )}
                </button>
                <input
                  ref={inputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="user"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFile(file);
                  }}
                />

                <PrimaryGradientButton
                  type="button"
                  disabled={
                    uploading ||
                    submitting ||
                    !selfieUrl ||
                    publicQuery.isLoading ||
                    publicQuery.isError
                  }
                  onClick={() => void handleComplete()}
                  className="zomate-cta h-12 w-full rounded-full text-sm font-bold"
                >
                  <Check className="size-4" />
                  <span>
                    {submitting
                      ? "Đang gửi..."
                      : uploading
                        ? "Đang tải ảnh..."
                        : "Hoàn tất KYC"}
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
