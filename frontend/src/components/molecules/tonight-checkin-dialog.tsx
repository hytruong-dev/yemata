"use client";

import * as React from "react";
import { Camera, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { mediaApi } from "@/lib/api";
import { cn } from "@/lib/utils";

type TonightCheckInDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCaptured: (url: string) => void;
};

export function TonightCheckInDialog({
  open,
  onOpenChange,
  onCaptured,
}: TonightCheckInDialogProps) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const [ready, setReady] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const stopCamera = React.useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setReady(false);
  }, []);

  React.useEffect(() => {
    if (!open) {
      stopCamera();
      setError(null);
      setUploading(false);
      return;
    }

    let cancelled = false;

    async function start() {
      setError(null);
      setReady(false);
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Trình duyệt không hỗ trợ Camera.");
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: "user",
            width: { ideal: 720 },
            height: { ideal: 960 },
          },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        setReady(true);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Không mở được Camera. Cho phép quyền camera rồi thử lại.",
        );
      }
    }

    void start();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, stopCamera]);

  async function handleCapture() {
    const video = videoRef.current;
    if (!video || uploading) return;
    setUploading(true);
    setError(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 720;
      canvas.height = video.videoHeight || 960;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Không chụp được khung hình.");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Không tạo được JPEG."))),
          "image/jpeg",
          0.85,
        );
      });

      const file = new File([blob], `tonight-checkin-${Date.now()}.jpg`, {
        type: "image/jpeg",
      });
      const uploaded = await mediaApi.upload(file, "kyc");
      stopCamera();
      onOpenChange(false);
      onCaptured(uploaded.url);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không upload được ảnh check-in.",
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-[#1E3A6E] bg-[#050D1E] text-[#F8FAFC] sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-base font-extrabold">
            Check-in tối nay
          </DialogTitle>
          <DialogDescription className="text-xs text-[#94A3B8]">
            Nhìn thẳng Camera, căn mặt trong khung oval rồi bấm &quot;Chụp
            ngay&quot; để nhận huy hiệu Live Badge.
          </DialogDescription>
        </DialogHeader>

        <div className="relative mx-auto aspect-[3/4] w-full max-w-[260px] overflow-hidden rounded-2xl border border-[#1E3A6E] bg-[#071124]">
          <video
            ref={videoRef}
            playsInline
            muted
            className={cn(
              "size-full object-cover scale-x-[-1]",
              !ready && "opacity-0",
            )}
          />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-[70%] w-[72%] rounded-[50%] border-2 border-[#38BDF8]/70 shadow-[0_0_0_999px_rgba(5,13,30,0.55)]" />
          </div>
          {!ready && !error ? (
            <div className="absolute inset-0 flex items-center justify-center text-xs text-[#94A3B8]">
              <Loader2 className="mr-2 size-4 animate-spin text-[#38BDF8]" />
              Đang mở Camera…
            </div>
          ) : null}
        </div>

        {error ? (
          <p className="text-center text-xs font-medium text-red-400">{error}</p>
        ) : (
          <p className="text-center text-[11px] text-[#64748B]">
            Giữ mặt thẳng, đủ sáng — tránh nghiêng hoặc che camera.
          </p>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            type="button"
            variant="outline"
            disabled={uploading}
            onClick={() => onOpenChange(false)}
            className="border-[#1E3A6E] bg-transparent text-[#CBD5E1]"
          >
            Hủy
          </Button>
          <Button
            type="button"
            disabled={!ready || uploading}
            onClick={() => void handleCapture()}
            className="bg-[#2563EB] text-[#F8FAFC]"
          >
            {uploading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Camera className="size-4" />
            )}
            Chụp ngay
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
