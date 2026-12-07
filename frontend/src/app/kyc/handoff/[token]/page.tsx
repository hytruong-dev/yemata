"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { Camera, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PrimaryGradientButton, ZomateLogo } from "@/components/atoms";
import { ApiError, authApi, mediaApi } from "@/lib/api";
import { useAuth } from "@/providers/auth-provider";

export default function KycHandoffPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";
  const router = useRouter();
  const { status, refreshProfile } = useAuth();
  const [preview, setPreview] = React.useState<string | null>(null);
  const [selfieUrl, setSelfieUrl] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ảnh tối đa 5MB");
      return;
    }
    setPreview(URL.createObjectURL(file));
    setUploading(true);
    try {
      const res = await mediaApi.upload(file, "kyc");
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
    if (status !== "authenticated") {
      toast.error("Hãy đăng nhập cùng tài khoản trên điện thoại rồi mở lại link");
      router.push("/login");
      return;
    }
    setSubmitting(true);
    try {
      await authApi.completeKycHandoff(token, {
        gpsConsent: true,
        kycConsent: true,
        kycSelfieUrl: selfieUrl,
      });
      await refreshProfile().catch(() => undefined);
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
              Cần đăng nhập cùng tài khoản desktop. Chụp selfie rồi gửi để đồng
              bộ về Web.
            </p>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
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
              disabled={uploading || submitting || !selfieUrl}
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

            {status !== "authenticated" ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/login")}
                className="h-10 rounded-full border-[#1E3A6E] text-xs"
              >
                Đăng nhập để tiếp tục
              </Button>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
