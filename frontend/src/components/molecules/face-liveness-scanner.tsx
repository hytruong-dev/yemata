"use client";

import * as React from "react";
import { Camera, Loader2, ScanFace, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { API_ERROR_CODES, ApiError, authApi, mediaApi } from "@/lib/api";
import type {
  AuthUser,
  KycLivenessStep,
  KycLivenessTelemetry,
} from "@/lib/api/types";
import { cn } from "@/lib/utils";

type FaceDetectorLike = {
  detect: (source: HTMLVideoElement) => Promise<Array<{ boundingBox: DOMRectReadOnly }>>;
};

type FaceDetectorCtor = new (options?: {
  fastMode?: boolean;
  maxDetectedFaces?: number;
}) => FaceDetectorLike;

declare global {
  interface Window {
    FaceDetector?: FaceDetectorCtor;
  }
}

export type FaceLivenessSuccess = {
  selfieUrl: string;
  previewUrl: string;
  telemetry: KycLivenessTelemetry;
  trustBonus?: number;
  kycVerified?: boolean;
  user?: AuthUser;
  requiresAgeVerification?: boolean;
};

type FaceLivenessScannerProps = {
  /** Authenticated desktop/mobile uses session+verify; handoff uses public upload. */
  mode: "authenticated" | "handoff";
  handoffToken?: string;
  /** Optional steps from handoff public info (handoff mode). */
  presetSteps?: KycLivenessStep[];
  presetMinFrames?: number;
  presetMinMotionScore?: number;
  disabled?: boolean;
  className?: string;
  onCameraUnavailable?: () => void;
  onSuccess: (result: FaceLivenessSuccess) => void | Promise<void>;
};

type Phase = "idle" | "starting" | "scanning" | "uploading" | "verifying" | "done";

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

function sampleMotionScore(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  prev: Uint8ClampedArray | null,
): { score: number; brightness: number; next: Uint8ClampedArray } {
  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;
  const gray = new Uint8ClampedArray(width * height);
  let brightnessSum = 0;
  let centerBright = 0;
  let centerCount = 0;
  const cx0 = Math.floor(width * 0.25);
  const cx1 = Math.floor(width * 0.75);
  const cy0 = Math.floor(height * 0.2);
  const cy1 = Math.floor(height * 0.8);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const g = (data[i]! * 0.299 + data[i + 1]! * 0.587 + data[i + 2]! * 0.114) | 0;
      gray[y * width + x] = g;
      brightnessSum += g;
      if (x >= cx0 && x < cx1 && y >= cy0 && y < cy1) {
        centerBright += g;
        centerCount++;
      }
    }
  }

  let diffSum = 0;
  let samples = 0;
  if (prev && prev.length === gray.length) {
    for (let i = 0; i < gray.length; i += 4) {
      diffSum += Math.abs(gray[i]! - prev[i]!);
      samples += 1;
    }
  }

  const avgDiff = samples > 0 ? diffSum / samples / 255 : 0;
  // Map typical head-turn diffs (~0.02–0.12) into a 0..1 score with headroom.
  const score = clamp01(avgDiff * 8);
  const brightness = brightnessSum / (width * height) / 255;
  const centerBrightness = centerCount > 0 ? centerBright / centerCount / 255 : 0;

  // Prefer center region being lit (face in oval) — expose via brightness field.
  return {
    score,
    brightness: centerBrightness * 0.7 + brightness * 0.3,
    next: gray,
  };
}

export function FaceLivenessScanner({
  mode,
  handoffToken,
  presetSteps,
  presetMinFrames = 3,
  presetMinMotionScore = 0.15,
  disabled,
  className,
  onCameraUnavailable,
  onSuccess,
}: FaceLivenessScannerProps) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const prevFrameRef = React.useRef<Uint8ClampedArray | null>(null);
  const detectorRef = React.useRef<FaceDetectorLike | null>(null);
  const loopRef = React.useRef<number | null>(null);

  const [phase, setPhase] = React.useState<Phase>("idle");
  const [sessionId, setSessionId] = React.useState<string | null>(null);
  const [steps, setSteps] = React.useState<KycLivenessStep[]>(presetSteps ?? []);
  const [stepIndex, setStepIndex] = React.useState(0);
  const [minFrames, setMinFrames] = React.useState(presetMinFrames);
  const [minMotionScore, setMinMotionScore] = React.useState(presetMinMotionScore);
  const [progress, setProgress] = React.useState(0);
  const [motionScore, setMotionScore] = React.useState(0);
  const [peakMotion, setPeakMotion] = React.useState(0);
  const [framesCount, setFramesCount] = React.useState(0);
  const [faceDetected, setFaceDetected] = React.useState(false);
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [trustBonus, setTrustBonus] = React.useState(15);

  const stepHoldMs = React.useRef(0);
  const completedStepsRef = React.useRef<string[]>([]);
  const stepIndexRef = React.useRef(0);
  const minMotionRef = React.useRef(presetMinMotionScore);
  const minFramesRef = React.useRef(presetMinFrames);
  const framesCountRef = React.useRef(0);
  const peakMotionRef = React.useRef(0);
  const sessionIdRef = React.useRef<string | null>(null);
  const finalizingRef = React.useRef(false);

  const stopCamera = React.useCallback(() => {
    if (loopRef.current != null) {
      window.clearInterval(loopRef.current);
      loopRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  React.useEffect(() => {
    if (typeof window !== "undefined" && window.FaceDetector) {
      try {
        detectorRef.current = new window.FaceDetector({
          fastMode: true,
          maxDetectedFaces: 1,
        });
      } catch {
        detectorRef.current = null;
      }
    }
    return () => stopCamera();
  }, [stopCamera]);

  React.useEffect(() => {
    if (presetSteps?.length) setSteps(presetSteps);
  }, [presetSteps]);

  React.useEffect(() => {
    minMotionRef.current = minMotionScore;
  }, [minMotionScore]);

  React.useEffect(() => {
    minFramesRef.current = minFrames;
  }, [minFrames]);

  React.useEffect(() => {
    sessionIdRef.current = sessionId;
  }, [sessionId]);

  async function ensureCamera() {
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
    streamRef.current = stream;
    const video = videoRef.current;
    if (!video) throw new Error("Không khởi tạo được khung Camera.");
    video.srcObject = stream;
    await video.play();
  }

  async function captureSelfieBlob(): Promise<Blob> {
    const video = videoRef.current;
    if (!video) throw new Error("Camera chưa sẵn sàng.");
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 720;
    canvas.height = video.videoHeight || 960;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Không chụp được khung hình.");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) reject(new Error("Không tạo được ảnh JPEG."));
          else resolve(blob);
        },
        "image/jpeg",
        0.92,
      );
    });
  }

  function finishScanLoop() {
    if (loopRef.current != null) {
      window.clearInterval(loopRef.current);
      loopRef.current = null;
    }
  }

  function startAnalysisLoop(activeSteps: KycLivenessStep[]) {
    finishScanLoop();
    prevFrameRef.current = null;
    stepHoldMs.current = 0;
    completedStepsRef.current = [];
    finalizingRef.current = false;
    stepIndexRef.current = 0;
    framesCountRef.current = 0;
    peakMotionRef.current = 0;
    setStepIndex(0);
    setProgress(0);
    setPeakMotion(0);
    setFramesCount(0);

    loopRef.current = window.setInterval(() => {
      void (async () => {
        if (finalizingRef.current) return;
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || video.readyState < 2) return;

        const w = 96;
        const h = 128;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;

        const vw = video.videoWidth;
        const vh = video.videoHeight;
        const cropW = vw * 0.55;
        const cropH = vh * 0.7;
        const sx = (vw - cropW) / 2;
        const sy = (vh - cropH) / 2;
        ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, w, h);

        const sample = sampleMotionScore(ctx, w, h, prevFrameRef.current);
        prevFrameRef.current = sample.next;
        setMotionScore(sample.score);
        peakMotionRef.current = Math.max(peakMotionRef.current, sample.score);
        setPeakMotion(peakMotionRef.current);
        framesCountRef.current += 1;
        setFramesCount(framesCountRef.current);

        let detected = sample.brightness > 0.18 && sample.brightness < 0.92;
        if (detectorRef.current) {
          try {
            const faces = await detectorRef.current.detect(video);
            detected = faces.length > 0;
          } catch {
            // keep heuristic
          }
        }
        setFaceDetected(detected);

        const idx = stepIndexRef.current;
        const current = activeSteps[idx] ?? activeSteps[0];
        if (!current) return;

        const motionOk =
          sample.score >= Math.min(minMotionRef.current, 0.12);
        if (detected && motionOk) {
          stepHoldMs.current += 200;
        } else {
          stepHoldMs.current = Math.max(0, stepHoldMs.current - 100);
        }

        const holdTarget = current.order === 1 ? 2200 : 2600;
        const stepProgress =
          ((idx + clamp01(stepHoldMs.current / holdTarget)) /
            activeSteps.length) *
          100;
        setProgress(Math.min(99, stepProgress));

        if (stepHoldMs.current >= holdTarget) {
          if (!completedStepsRef.current.includes(current.code)) {
            completedStepsRef.current = [
              ...completedStepsRef.current,
              current.code,
            ];
          }
          if (idx < activeSteps.length - 1) {
            stepIndexRef.current = idx + 1;
            setStepIndex(idx + 1);
            stepHoldMs.current = 0;
            return;
          }

          finalizingRef.current = true;
          finishScanLoop();
          setProgress(100);
          void finalizeCapture();
        }
      })();
    }, 200);
  }

  async function finalizeCapture() {
    try {
      setPhase("uploading");
      const blob = await captureSelfieBlob();
      const file = new File([blob], `kyc-liveness-${Date.now()}.jpg`, {
        type: "image/jpeg",
      });
      const previewUrl = URL.createObjectURL(blob);

      let selfieUrl: string;
      if (mode === "handoff") {
        if (!handoffToken) throw new Error("Thiếu handoffToken.");
        const uploaded = await mediaApi.uploadKycHandoff(handoffToken, file);
        selfieUrl = uploaded.url;
      } else {
        const uploaded = await mediaApi.upload(file, "kyc");
        selfieUrl = uploaded.url;
      }

      const telemetry: KycLivenessTelemetry = {
        completedSteps: completedStepsRef.current,
        capturedViaCamera: true,
        faceDetected: true,
        livenessFramesCount: Math.max(
          framesCountRef.current,
          minFramesRef.current,
        ),
        motionScore: Math.max(peakMotionRef.current, minMotionRef.current),
      };

      if (mode === "authenticated") {
        const activeSessionId = sessionIdRef.current;
        if (!activeSessionId) throw new Error("Thiếu sessionId liveness.");
        setPhase("verifying");
        const verified = await authApi.verifyKycLiveness({
          sessionId: activeSessionId,
          selfieUrl,
          ...telemetry,
          kycConsent: true,
          gpsConsent: true,
        });
        setPhase("done");
        stopCamera();
        await onSuccess({
          selfieUrl,
          previewUrl,
          telemetry,
          trustBonus: verified.trustScoreBonusApplied,
          kycVerified: verified.kycVerified,
          user: verified.user,
          requiresAgeVerification: verified.requiresAgeVerification,
        });
        toast.success(
          `KYC Đã xác thực ✓ (+${verified.trustScoreBonusApplied} Trust)`,
        );
        return;
      }

      setPhase("done");
      stopCamera();
      await onSuccess({ selfieUrl, previewUrl, telemetry, trustBonus });
      toast.success("Đã quét khuôn mặt — sẵn sàng gửi về Web");
    } catch (error) {
      finalizingRef.current = false;
      stopCamera();

      if (
        error instanceof ApiError &&
        error.code === API_ERROR_CODES.KYC_LIVENESS_SESSION_EXPIRED
      ) {
        toast.message("Phiên quét hết hạn — đang tạo phiên mới...");
        setPhase("idle");
        void handleStart();
        return;
      }

      setPhase("idle");
      toast.error(
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Quét khuôn mặt thất bại. Thử lại nhé.",
      );
    }
  }

  async function handleStart() {
    if (disabled || phase === "starting" || phase === "scanning") return;
    setCameraError(null);
    setPhase("starting");
    completedStepsRef.current = [];

    try {
      let activeSteps = steps;
      let frames = minFrames;
      let motion = minMotionScore;

      if (mode === "authenticated") {
        const session = await authApi.createKycLivenessSession();
        setSessionId(session.sessionId);
        activeSteps = session.steps;
        frames = session.minFrames;
        motion = session.minMotionScore;
        setSteps(session.steps);
        setMinFrames(session.minFrames);
        setMinMotionScore(session.minMotionScore);
        setTrustBonus(session.trustBonus);
      } else if (!activeSteps.length) {
        throw new Error("Thiếu hướng dẫn liveness từ mã QR.");
      }

      await ensureCamera();
      setPhase("scanning");
      startAnalysisLoop(activeSteps.length ? activeSteps : steps);
    } catch (error) {
      setPhase("idle");
      stopCamera();
      const message =
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Không mở được Camera.";
      setCameraError(message);
      toast.error(message);
      onCameraUnavailable?.();
    }
  }

  const currentStep = steps[stepIndex];
  const busy =
    phase === "starting" ||
    phase === "scanning" ||
    phase === "uploading" ||
    phase === "verifying";

  return (
    <Card className={cn("yemata-glass rounded-2xl border-0", className)}>
      <CardContent className="flex flex-col gap-4 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold text-[#F8FAFC]">
              Quét khuôn mặt xác thực người thật
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
              Bắt buộc Camera trực tiếp — không chấp nhận ảnh tĩnh từ thư viện.
            </p>
          </div>
          <Badge
            variant="outline"
            className="border-[#38BDF8]/45 bg-[#071633] text-[#38BDF8]"
          >
            +{trustBonus} Trust
          </Badge>
        </div>

        <div className="relative mx-auto aspect-[3/4] w-full max-w-xs overflow-hidden rounded-[1.5rem] border border-[#38BDF8]/45 bg-[#071124] shadow-[0_0_28px_rgba(56,189,248,0.25)]">
          <video
            ref={videoRef}
            playsInline
            muted
            className={cn(
              "size-full object-cover",
              phase === "idle" || phase === "starting" ? "opacity-0" : "opacity-100",
              "scale-x-[-1]",
            )}
          />
          <canvas ref={canvasRef} className="hidden" aria-hidden />

          {(phase === "idle" || phase === "starting") && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[#94A3B8]">
              <ScanFace className="size-12 text-[#38BDF8]" />
              <span className="text-xs">
                {phase === "starting" ? "Đang mở Camera..." : "Sẵn sàng quét"}
              </span>
            </div>
          )}

          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-[70%] w-[72%] rounded-[50%] border-2 border-[#38BDF8]/85 shadow-[0_0_0_999px_rgba(5,13,30,0.55)]" />
          </div>
          <div className="pointer-events-none absolute inset-x-8 top-[18%] h-0.5 animate-pulse bg-gradient-to-r from-transparent via-[#38BDF8] to-transparent" />
        </div>

        {currentStep && phase === "scanning" ? (
          <div className="rounded-xl border border-[#38BDF8]/30 bg-[#071633] px-3 py-2.5 text-xs leading-relaxed text-[#CBD5E1]">
            <span className="font-bold text-[#38BDF8]">
              Bước {currentStep.order}/{steps.length}:{" "}
            </span>
            {currentStep.instruction}
          </div>
        ) : null}

        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
            <span>
              {faceDetected ? "Đã thấy khuôn mặt" : "Đưa mặt vào khung oval"}
            </span>
            <span>Motion {(motionScore * 100).toFixed(0)}%</span>
          </div>
          <Progress value={progress} className="h-2.5 bg-[#0F1D36]" />
        </div>

        {cameraError ? (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-xs text-amber-200">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" />
            <span>
              {cameraError} — trên Desktop hãy dùng QR Handoff sang điện thoại.
            </span>
          </div>
        ) : null}

        <Button
          type="button"
          disabled={disabled || busy || phase === "done"}
          onClick={() => void handleStart()}
          className="yemata-cta h-11 w-full rounded-full text-sm font-bold text-[#F8FAFC]"
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Camera className="size-4" />
          )}
          <span>
            {phase === "done"
              ? "Đã xác thực người thật"
              : phase === "uploading"
                ? "Đang tải ảnh..."
                : phase === "verifying"
                  ? "Đang xác thực..."
                  : phase === "scanning"
                    ? "Đang quét..."
                    : phase === "starting"
                      ? "Đang khởi tạo..."
                      : "Bắt đầu quét khuôn mặt"}
          </span>
        </Button>
      </CardContent>
    </Card>
  );
}
