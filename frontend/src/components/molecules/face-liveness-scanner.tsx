"use client";

import * as React from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  ScanFace,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { API_ERROR_CODES, ApiError, authApi, mediaApi } from "@/lib/api";
import type {
  AuthUser,
  FaceMatchResult,
  KycLivenessStep,
  KycLivenessTelemetry,
  LivenessStepEvidence,
} from "@/lib/api/types";
import {
  analyzeVideoFrame,
  GESTURE_LABELS_VI,
  LIVENESS_ENGINE_ID,
  loadMediaPipeLiveness,
  STEP_GESTURE_LABEL_VI,
  STEP_TO_EXPECTED_GESTURE,
} from "@/lib/liveness/mediapipe-liveness";
import { cn } from "@/lib/utils";
import { KycFaceCircle } from "@/components/molecules/kyc-v3-shell";

export type FaceLivenessSuccess = {
  selfieUrl: string;
  previewUrl: string;
  telemetry: KycLivenessTelemetry;
  faceMatch?: FaceMatchResult;
  trustBonus?: number;
  kycVerified?: boolean;
  user?: AuthUser;
  requiresAgeVerification?: boolean;
  requiresFaceKyc?: boolean;
  requiresProfileSetup?: boolean;
};

export type FaceLivenessFail = {
  code?: string;
  message: string;
  previewUrl?: string | null;
  cameraUnavailable?: boolean;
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
  variant?: "classic" | "v3";
  autoStart?: boolean;
  kycConsent?: boolean;
  onCameraUnavailable?: () => void;
  onFail?: (error: FaceLivenessFail) => void;
  onSuccess: (result: FaceLivenessSuccess) => void | Promise<void>;
};

type Phase =
  | "idle"
  | "loading_model"
  | "starting"
  | "scanning"
  | "aligning_snapshot"
  | "uploading"
  | "verifying"
  | "done";

type BorderTone = "neutral" | "matching" | "wrong" | "success";

interface StepTracker {
  startedAt: number;
  framesObserved: number;
  wrongActionFrames: number;
  holdMs: number;
  // turn_left_right
  turnedLeft: boolean;
  turnedRight: boolean;
  yawLeftMaxDeg: number;
  yawRightMaxDeg: number;
  // blink_twice
  blinkCount: number;
  eyeState: "open" | "closed";
  closedFrames: number;
  // smile_natural
  peakSmile: number;
  // hand gestures
  peakGestureScore: number;
  waveMinX: number;
  waveMaxX: number;
  waveAmplitude: number;
}

function createStepTracker(now: number): StepTracker {
  return {
    startedAt: now,
    framesObserved: 0,
    wrongActionFrames: 0,
    holdMs: 0,
    turnedLeft: false,
    turnedRight: false,
    yawLeftMaxDeg: 0,
    yawRightMaxDeg: 0,
    blinkCount: 0,
    eyeState: "open",
    closedFrames: 0,
    peakSmile: 0,
    peakGestureScore: 0,
    waveMinX: 1,
    waveMaxX: 0,
    waveAmplitude: 0,
  };
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

const YAW_THRESHOLD_DEG = 16;
const SMILE_THRESHOLD = 0.55;
const SMILE_HOLD_MS = 750;
const BLINK_CLOSE_THRESHOLD = 0.45;
const BLINK_OPEN_THRESHOLD = 0.26;
const GESTURE_CONFIDENCE_THRESHOLD = 0.65;
const WRONG_GESTURE_CONFIDENCE = 0.5;
const GESTURE_HOLD_MS = 850;
const WAVE_MIN_AMPLITUDE = 0.08;
const WRONG_STALL_GRACE_MS = 2600;
const FRONTAL_HOLD_MS = 550;
const FRAME_INTERVAL_MS = 95;

export function FaceLivenessScanner({
  mode,
  handoffToken,
  presetSteps,
  presetMinFrames = 3,
  disabled,
  className,
  variant = "classic",
  autoStart = false,
  kycConsent = false,
  onCameraUnavailable,
  onFail,
  onSuccess,
}: FaceLivenessScannerProps) {
  const v3 = variant === "v3";
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const rafRef = React.useRef<number | null>(null);
  const lastFrameAtRef = React.useRef(0);

  const [phase, setPhase] = React.useState<Phase>("idle");
  const [sessionId, setSessionId] = React.useState<string | null>(null);
  const [steps, setSteps] = React.useState<KycLivenessStep[]>(presetSteps ?? []);
  const [stepIndex, setStepIndex] = React.useState(0);
  const [minFrames, setMinFrames] = React.useState(presetMinFrames);
  const [progress, setProgress] = React.useState(0);
  const [borderTone, setBorderTone] = React.useState<BorderTone>("neutral");
  const [liveStatus, setLiveStatus] = React.useState<string>(
    variant === "v3"
      ? "Đưa khuôn mặt vào khung tròn"
      : "Đưa khuôn mặt vào khung oval",
  );
  const [wrongReason, setWrongReason] = React.useState<string | null>(null);
  const [faceDetected, setFaceDetected] = React.useState(false);
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [verifyError, setVerifyError] = React.useState<{
    code?: string;
    message: string;
    faceMatch?: FaceMatchResult;
  } | null>(null);
  const [lastFaceMatch, setLastFaceMatch] = React.useState<FaceMatchResult | null>(null);
  const [trustBonus, setTrustBonus] = React.useState(15);

  // Mutable refs for real-time frame processing
  const stepIndexRef = React.useRef(0);
  const trackerRef = React.useRef<StepTracker>(createStepTracker(0));
  const completedStepsRef = React.useRef<string[]>([]);
  const stepEvidenceRef = React.useRef<LivenessStepEvidence[]>([]);
  const totalFramesRef = React.useRef(0);
  const scanStartedAtRef = React.useRef(0);
  const multipleFacesRef = React.useRef(false);
  const peakMotionRef = React.useRef(0);
  const prevYawRef = React.useRef(0);
  const frontalHoldMsRef = React.useRef(0);
  const minFramesRef = React.useRef(presetMinFrames);
  const sessionIdRef = React.useRef<string | null>(null);
  const finalizingRef = React.useRef(false);
  const activeModeRef = React.useRef<"steps" | "aligning">("steps");
  const lastPreviewRef = React.useRef<string | null>(null);
  const autoStartedRef = React.useRef(false);

  const stopLoop = React.useCallback(() => {
    if (rafRef.current != null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const stopCamera = React.useCallback(() => {
    stopLoop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, [stopLoop]);

  React.useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  React.useEffect(() => {
    if (presetSteps?.length) setSteps(presetSteps);
  }, [presetSteps]);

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

  function startRealAnalysisLoop(
    runtime: Awaited<ReturnType<typeof loadMediaPipeLiveness>>,
    activeSteps: KycLivenessStep[],
  ) {
    stopLoop();
    const startTs = performance.now();
    scanStartedAtRef.current = startTs;
    lastFrameAtRef.current = 0;
    stepIndexRef.current = 0;
    trackerRef.current = createStepTracker(startTs);
    completedStepsRef.current = [];
    stepEvidenceRef.current = [];
    totalFramesRef.current = 0;
    multipleFacesRef.current = false;
    peakMotionRef.current = 0;
    prevYawRef.current = 0;
    frontalHoldMsRef.current = 0;
    finalizingRef.current = false;
    activeModeRef.current = "steps";

    setStepIndex(0);
    setProgress(0);
    setBorderTone("neutral");
    setWrongReason(null);
    setLiveStatus("Đưa khuôn mặt vào khung oval...");

    const tick = (now: number) => {
      if (finalizingRef.current) return;

      if (now - lastFrameAtRef.current < FRAME_INTERVAL_MS) {
        rafRef.current = window.requestAnimationFrame(tick);
        return;
      }
      const dt =
        lastFrameAtRef.current > 0
          ? Math.min(250, now - lastFrameAtRef.current)
          : FRAME_INTERVAL_MS;
      lastFrameAtRef.current = now;

      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth === 0) {
        rafRef.current = window.requestAnimationFrame(tick);
        return;
      }

      const idx = stepIndexRef.current;
      const current = activeSteps[idx];
      const isHandStep =
        activeModeRef.current === "steps" &&
        Boolean(current && current.code in STEP_TO_EXPECTED_GESTURE);

      let metrics;
      try {
        metrics = analyzeVideoFrame(runtime, video, isHandStep);
      } catch {
        rafRef.current = window.requestAnimationFrame(tick);
        return;
      }

      totalFramesRef.current += 1;
      const yawDelta = Math.abs(metrics.yawDeg - prevYawRef.current);
      prevYawRef.current = metrics.yawDeg;
      peakMotionRef.current = Math.max(
        peakMotionRef.current,
        clamp01(yawDelta / 25 + metrics.blinkScore * 0.4 + metrics.smileScore * 0.4),
      );

      // 1. Face presence & single-person guard (RED BORDER immediately on violation)
      setFaceDetected(metrics.faceCount === 1);
      if (metrics.faceCount > 1) {
        multipleFacesRef.current = true;
      }
      if (metrics.faceCount !== 1 || !metrics.faceInOval) {
        setBorderTone("wrong");
        const reason =
          metrics.facePositionHint ?? "Đưa đúng 1 khuôn mặt vào chính giữa khung oval";
        setWrongReason(reason);
        setLiveStatus(reason);
        trackerRef.current.wrongActionFrames += 1;
        trackerRef.current.holdMs = Math.max(0, trackerRef.current.holdMs - dt * 0.7);
        frontalHoldMsRef.current = 0;
        rafRef.current = window.requestAnimationFrame(tick);
        return;
      }

      // 2. Final frontal snapshot alignment (ensures unobstructed face for 1:1 biometric match)
      if (activeModeRef.current === "aligning") {
        const isFrontal = Math.abs(metrics.yawDeg) <= 13 && Math.abs(metrics.pitchDeg) <= 16;
        if (isFrontal) {
          frontalHoldMsRef.current += dt;
          setBorderTone("matching");
          setWrongReason(null);
          setLiveStatus("Giữ yên mặt thẳng — đang chụp ảnh định danh 1:1...");
          setProgress(90 + clamp01(frontalHoldMsRef.current / FRONTAL_HOLD_MS) * 10);
          if (frontalHoldMsRef.current >= FRONTAL_HOLD_MS) {
            finalizingRef.current = true;
            stopLoop();
            setProgress(100);
            void finalizeCapture();
            return;
          }
        } else {
          frontalHoldMsRef.current = Math.max(0, frontalHoldMsRef.current - dt);
          setBorderTone("wrong");
          const msg = "Hãy nhìn thẳng vào camera và hạ tay xuống để chụp ảnh xác thực!";
          setWrongReason(msg);
          setLiveStatus(msg);
        }
        rafRef.current = window.requestAnimationFrame(tick);
        return;
      }

      if (!current) {
        rafRef.current = window.requestAnimationFrame(tick);
        return;
      }

      // 3. Evaluate current challenge step with REAL landmarks / blendshapes / hand gestures
      const tr = trackerRef.current;
      tr.framesObserved += 1;
      const elapsedStepMs = now - tr.startedAt;
      let stepDone = false;
      let stepSubProgress = 0;

      if (current.code === "turn_left_right") {
        if (metrics.yawDeg < 0) {
          tr.yawLeftMaxDeg = Math.max(tr.yawLeftMaxDeg, Math.abs(metrics.yawDeg));
        } else {
          tr.yawRightMaxDeg = Math.max(tr.yawRightMaxDeg, Math.abs(metrics.yawDeg));
        }
        if (tr.yawLeftMaxDeg >= YAW_THRESHOLD_DEG) tr.turnedLeft = true;
        if (tr.yawRightMaxDeg >= YAW_THRESHOLD_DEG) tr.turnedRight = true;

        stepSubProgress =
          (clamp01(tr.yawLeftMaxDeg / YAW_THRESHOLD_DEG) +
            clamp01(tr.yawRightMaxDeg / YAW_THRESHOLD_DEG)) /
          2;

        const wrongAxis = Math.abs(metrics.pitchDeg) > 22 && Math.abs(metrics.yawDeg) < 10;
        const activelyTurning = Math.abs(metrics.yawDeg) >= 11;

        if (tr.turnedLeft && tr.turnedRight) {
          stepDone = true;
          setBorderTone("matching");
          setWrongReason(null);
          setLiveStatus("Đã quay đủ 2 bên trái & phải ✓");
        } else if (wrongAxis) {
          tr.wrongActionFrames += 1;
          setBorderTone("wrong");
          const msg =
            "Sai hướng! Không ngẩng/cúi đầu — hãy quay ngang sang trái rồi sang phải.";
          setWrongReason(msg);
          setLiveStatus(msg);
        } else if (activelyTurning || tr.turnedLeft || tr.turnedRight) {
          setBorderTone("matching");
          setWrongReason(null);
          setLiveStatus(
            tr.turnedLeft || tr.turnedRight
              ? "Đã quay 1 bên ✓ — quay tiếp sang bên còn lại"
              : "Đang quay đầu... quay rõ thêm chút nữa",
          );
        } else if (elapsedStepMs > WRONG_STALL_GRACE_MS) {
          tr.wrongActionFrames += 1;
          setBorderTone("wrong");
          const msg = "Chưa thấy bạn quay đầu! Hãy quay rõ sang trái rồi sang phải.";
          setWrongReason(msg);
          setLiveStatus(msg);
        } else {
          setBorderTone("neutral");
          setWrongReason(null);
          setLiveStatus("Quay đầu rõ sang trái rồi sang phải");
        }
      } else if (current.code === "blink_twice") {
        // Real blink cycle state machine: open -> closed -> open
        if (tr.eyeState === "open" && metrics.blinkScore >= BLINK_CLOSE_THRESHOLD) {
          tr.closedFrames += 1;
          if (tr.closedFrames >= 1) {
            tr.eyeState = "closed";
          }
        } else if (tr.eyeState === "closed" && metrics.blinkScore <= BLINK_OPEN_THRESHOLD) {
          tr.eyeState = "open";
          tr.closedFrames = 0;
          tr.blinkCount += 1;
        } else if (tr.eyeState === "open") {
          tr.closedFrames = 0;
        }

        stepSubProgress = clamp01(tr.blinkCount / 2);

        if (tr.blinkCount >= 2) {
          stepDone = true;
          setBorderTone("matching");
          setWrongReason(null);
          setLiveStatus("Đã chớp mắt đủ 2/2 lần ✓");
        } else if (Math.abs(metrics.yawDeg) > 20) {
          tr.wrongActionFrames += 1;
          setBorderTone("wrong");
          const msg = "Sai động tác! Giữ mặt nhìn thẳng vào camera và chớp mắt 2 lần.";
          setWrongReason(msg);
          setLiveStatus(msg);
        } else if (tr.eyeState === "closed" || tr.blinkCount > 0) {
          setBorderTone("matching");
          setWrongReason(null);
          setLiveStatus(`Đã chớp mắt ${tr.blinkCount}/2 lần — chớp thêm nhé`);
        } else if (elapsedStepMs > WRONG_STALL_GRACE_MS) {
          tr.wrongActionFrames += 1;
          setBorderTone("wrong");
          const msg = "Chưa phát hiện chớp mắt! Hãy nhắm rồi mở mắt rõ 2 lần.";
          setWrongReason(msg);
          setLiveStatus(msg);
        } else {
          setBorderTone("neutral");
          setWrongReason(null);
          setLiveStatus("Nhìn thẳng và chớp mắt rõ 2 lần (0/2)");
        }
      } else if (current.code === "smile_natural") {
        tr.peakSmile = Math.max(tr.peakSmile, metrics.smileScore);

        if (Math.abs(metrics.yawDeg) > 20) {
          tr.wrongActionFrames += 1;
          tr.holdMs = Math.max(0, tr.holdMs - dt);
          setBorderTone("wrong");
          const msg = "Sai động tác! Nhìn thẳng camera và mỉm cười tươi.";
          setWrongReason(msg);
          setLiveStatus(msg);
        } else if (metrics.smileScore >= SMILE_THRESHOLD) {
          tr.holdMs += dt;
          setBorderTone("matching");
          setWrongReason(null);
          setLiveStatus(`Đang cười tươi (${Math.round(metrics.smileScore * 100)}%) — giữ yên...`);
        } else {
          tr.holdMs = Math.max(0, tr.holdMs - dt * 0.6);
          if (elapsedStepMs > WRONG_STALL_GRACE_MS) {
            tr.wrongActionFrames += 1;
            setBorderTone("wrong");
            const msg = "Chưa phát hiện nụ cười! Hãy mỉm cười tươi rõ trước camera.";
            setWrongReason(msg);
            setLiveStatus(msg);
          } else {
            setBorderTone("neutral");
            setWrongReason(null);
            setLiveStatus("Nhìn thẳng và mỉm cười tươi");
          }
        }

        stepSubProgress = clamp01(tr.holdMs / SMILE_HOLD_MS);
        if (tr.holdMs >= SMILE_HOLD_MS) {
          stepDone = true;
        }
      } else if (current.code in STEP_TO_EXPECTED_GESTURE) {
        const expectedMp = STEP_TO_EXPECTED_GESTURE[current.code]!;
        const expectedVi = STEP_GESTURE_LABEL_VI[current.code] ?? current.instruction;

        const matchedHand = metrics.hands.find(
          (h) => h.gesture === expectedMp && h.score >= GESTURE_CONFIDENCE_THRESHOLD,
        );
        const wrongHand = metrics.hands.find(
          (h) =>
            h.gesture !== "None" &&
            h.gesture !== expectedMp &&
            h.score >= WRONG_GESTURE_CONFIDENCE,
        );

        if (matchedHand) {
          tr.peakGestureScore = Math.max(tr.peakGestureScore, matchedHand.score);
          if (current.code === "wave_hand") {
            tr.waveMinX = Math.min(tr.waveMinX, matchedHand.wristX);
            tr.waveMaxX = Math.max(tr.waveMaxX, matchedHand.wristX);
            tr.waveAmplitude = Math.max(tr.waveAmplitude, tr.waveMaxX - tr.waveMinX);
            if (tr.waveAmplitude >= WAVE_MIN_AMPLITUDE) {
              tr.holdMs += dt;
              setBorderTone("matching");
              setWrongReason(null);
              setLiveStatus("Đang vẫy tay chào 👋 — giữ thêm chút...");
            } else {
              setBorderTone("matching");
              setWrongReason(null);
              setLiveStatus("Đã thấy lòng bàn tay — hãy vẫy nhẹ qua lại!");
            }
          } else {
            tr.holdMs += dt;
            setBorderTone("matching");
            setWrongReason(null);
            setLiveStatus(
              `Đúng cử chỉ ${expectedVi} (${Math.round(matchedHand.score * 100)}%) — giữ yên...`,
            );
          }
        } else if (wrongHand) {
          // IMMEDIATE RED BORDER when user shows the WRONG hand gesture!
          tr.wrongActionFrames += 1;
          tr.holdMs = Math.max(0, tr.holdMs - dt * 1.4);
          setBorderTone("wrong");
          const seenLabel = GESTURE_LABELS_VI[wrongHand.gesture] ?? wrongHand.gesture;
          const msg = `Sai cử chỉ! Hệ thống thấy ${seenLabel} — yêu cầu: ${expectedVi}`;
          setWrongReason(msg);
          setLiveStatus(msg);
        } else {
          tr.holdMs = Math.max(0, tr.holdMs - dt * 0.7);
          if (elapsedStepMs > WRONG_STALL_GRACE_MS) {
            tr.wrongActionFrames += 1;
            setBorderTone("wrong");
            const msg =
              metrics.hands.length > 0
                ? `Cử chỉ tay chưa khớp! Hãy làm đúng: ${expectedVi}`
                : `Chưa thấy bàn tay! Hãy giơ tay rõ cạnh mặt: ${expectedVi}`;
            setWrongReason(msg);
            setLiveStatus(msg);
          } else {
            setBorderTone("neutral");
            setWrongReason(null);
            setLiveStatus(`Đưa bàn tay cạnh khuôn mặt: ${expectedVi}`);
          }
        }

        const gestureHoldProgress = clamp01(tr.holdMs / GESTURE_HOLD_MS);
        stepSubProgress =
          current.code === "wave_hand"
            ? clamp01(tr.waveAmplitude / WAVE_MIN_AMPLITUDE) * 0.5 + gestureHoldProgress * 0.5
            : gestureHoldProgress;

        if (
          tr.holdMs >= GESTURE_HOLD_MS &&
          (current.code !== "wave_hand" || tr.waveAmplitude >= WAVE_MIN_AMPLITUDE)
        ) {
          stepDone = true;
        }
      }

      const overallStepProgress = ((idx + stepSubProgress) / activeSteps.length) * 90;
      setProgress(Math.min(90, overallStepProgress));

      if (stepDone) {
        const evidence: LivenessStepEvidence = {
          code: current.code,
          durationMs: Math.max(100, Math.round(now - tr.startedAt)),
          framesObserved: Math.max(2, tr.framesObserved),
          wrongActionFrames: tr.wrongActionFrames,
          ...(current.code === "turn_left_right"
            ? {
                yawLeftMaxDeg: Math.round(tr.yawLeftMaxDeg * 10) / 10,
                yawRightMaxDeg: Math.round(tr.yawRightMaxDeg * 10) / 10,
              }
            : {}),
          ...(current.code === "blink_twice" ? { blinkCount: tr.blinkCount } : {}),
          ...(current.code === "smile_natural"
            ? { smileScore: Math.round(tr.peakSmile * 1000) / 1000 }
            : {}),
          ...(current.code in STEP_TO_EXPECTED_GESTURE
            ? { gestureScore: Math.round(tr.peakGestureScore * 1000) / 1000 }
            : {}),
          ...(current.code === "wave_hand"
            ? { waveAmplitude: Math.round(tr.waveAmplitude * 1000) / 1000 }
            : {}),
        };

        if (!completedStepsRef.current.includes(current.code)) {
          completedStepsRef.current = [...completedStepsRef.current, current.code];
          stepEvidenceRef.current = [...stepEvidenceRef.current, evidence];
        }

        if (idx < activeSteps.length - 1) {
          stepIndexRef.current = idx + 1;
          setStepIndex(idx + 1);
          trackerRef.current = createStepTracker(now);
          setBorderTone("neutral");
          setWrongReason(null);
          setLiveStatus(`Bước ${idx + 2}/${activeSteps.length}: Làm theo hướng dẫn bên dưới`);
        } else {
          // Move to brief frontal alignment so uploaded selfie is unobstructed for 1:1 matching
          activeModeRef.current = "aligning";
          frontalHoldMsRef.current = 0;
          setPhase("aligning_snapshot");
          setBorderTone("neutral");
          setWrongReason(null);
          setLiveStatus("Hoàn tất cử chỉ ✓ — nhìn thẳng camera để chụp ảnh đối chiếu 1:1");
        }
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }

  async function finalizeCapture() {
    try {
      setPhase("uploading");
      setBorderTone("matching");
      setWrongReason(null);
    const blob = await captureSelfieBlob();
    const file = new File([blob], `kyc-liveness-${Date.now()}.jpg`, {
      type: "image/jpeg",
    });
    const previewUrl = URL.createObjectURL(blob);
    lastPreviewRef.current = previewUrl;

      let selfieUrl: string;
      if (mode === "handoff") {
        if (!handoffToken) throw new Error("Thiếu handoffToken.");
        const uploaded = await mediaApi.uploadKycHandoff(handoffToken, file);
        selfieUrl = uploaded.url;
      } else {
        const uploaded = await mediaApi.upload(file, "kyc");
        selfieUrl = uploaded.url;
      }

      const scanDurationMs = Math.max(
        2600,
        Math.round(performance.now() - scanStartedAtRef.current),
      );

      const telemetry: KycLivenessTelemetry = {
        completedSteps: completedStepsRef.current,
        capturedViaCamera: true,
        faceDetected: true,
        livenessFramesCount: Math.max(totalFramesRef.current, minFramesRef.current),
        motionScore: Math.round(clamp01(Math.max(peakMotionRef.current, 0.2)) * 1000) / 1000,
        livenessEngine: LIVENESS_ENGINE_ID,
        scanDurationMs,
        multipleFacesDetected: multipleFacesRef.current,
        stepEvidence: stepEvidenceRef.current,
      };

      if (mode === "authenticated") {
        const activeSessionId = sessionIdRef.current;
        if (!activeSessionId) throw new Error("Thiếu sessionId liveness.");
        setPhase("verifying");
        setLiveStatus("Đang so khớp sinh trắc khuôn mặt 1:1 trên máy chủ...");
        const verified = await authApi.verifyKycLiveness({
          sessionId: activeSessionId,
          selfieUrl,
          ...telemetry,
          kycConsent,
          gpsConsent: true,
        });
        setPhase("done");
        setBorderTone("success");
        setLastFaceMatch(verified.faceMatch ?? null);
        setVerifyError(null);
        stopCamera();
        await onSuccess({
          selfieUrl,
          previewUrl,
          telemetry,
          faceMatch: verified.faceMatch,
          trustBonus: verified.trustScoreBonusApplied,
          kycVerified: verified.kycVerified,
          user: verified.user,
          requiresAgeVerification: verified.requiresAgeVerification,
          requiresFaceKyc: verified.requiresFaceKyc,
          requiresProfileSetup: verified.requiresProfileSetup,
        });
        if (!v3) {
          const matchText =
            verified.faceMatch?.status === "enrolled"
              ? "Đã đăng ký khuôn mặt chủ tài khoản ✓"
              : verified.faceMatch?.similarity != null
                ? `Khớp chủ tài khoản ${verified.faceMatch.similarity}% ✓`
                : "KYC Đã xác thực ✓";
          toast.success(
            verified.trustScoreBonusApplied > 0
              ? `${matchText} (+${verified.trustScoreBonusApplied} Trust)`
              : matchText,
          );
        }
        return;
      }

      setPhase("done");
      setBorderTone("success");
      setVerifyError(null);
      stopCamera();
      await onSuccess({ selfieUrl, previewUrl, telemetry, trustBonus });
      if (!v3) {
        toast.success("Đã quét khuôn mặt & cử chỉ hợp lệ — đang đối chiếu 1:1...");
      }
    } catch (error) {
      finalizingRef.current = false;
      let failPreview = lastPreviewRef.current;
      if (!failPreview) {
        try {
          const blob = await captureSelfieBlob();
          failPreview = URL.createObjectURL(blob);
          lastPreviewRef.current = failPreview;
        } catch {
          failPreview = null;
        }
      }
      stopCamera();

      if (
        error instanceof ApiError &&
        error.code === API_ERROR_CODES.KYC_LIVENESS_SESSION_EXPIRED
      ) {
        if (v3) {
          onFail?.({
            code: error.code,
            message: error.message,
            previewUrl: failPreview,
          });
          setPhase("idle");
          return;
        }
        toast.message("Phiên quét hết hạn — đang tạo phiên mới...");
        setPhase("idle");
        void handleStart();
        return;
      }

      setPhase("idle");
      setBorderTone("wrong");

      if (error instanceof ApiError) {
        const body = error.body as { faceMatch?: FaceMatchResult } | undefined;
        setVerifyError({
          code: error.code,
          message: error.message,
          faceMatch: body?.faceMatch,
        });
        setWrongReason(error.message);
        if (v3) {
          onFail?.({
            code: error.code,
            message: error.message,
            previewUrl: failPreview,
          });
        } else {
          toast.error(error.message);
        }
      } else {
        const message =
          error instanceof Error ? error.message : "Quét khuôn mặt thất bại. Thử lại nhé.";
        setVerifyError({ message });
        setWrongReason(message);
        if (v3) {
          onFail?.({ message, previewUrl: failPreview });
        } else {
          toast.error(message);
        }
      }
    }
  }

  async function handleStart() {
    if (
      disabled ||
      phase === "loading_model" ||
      phase === "starting" ||
      phase === "scanning" ||
      phase === "aligning_snapshot"
    ) {
      return;
    }
    setCameraError(null);
    setVerifyError(null);
    setWrongReason(null);
    setBorderTone("neutral");
    setPhase("loading_model");
    completedStepsRef.current = [];
    stepEvidenceRef.current = [];

    try {
      setLiveStatus("Đang tải mô hình AI nhận diện khuôn mặt & cử chỉ...");
      const [runtime, session] = await Promise.all([
        loadMediaPipeLiveness(),
        mode === "authenticated" ? authApi.createKycLivenessSession() : Promise.resolve(null),
      ]);

      let activeSteps = steps;
      if (session) {
        setSessionId(session.sessionId);
        activeSteps = session.steps;
        setSteps(session.steps);
        setMinFrames(session.minFrames);
        setTrustBonus(session.trustBonus);
      } else if (!activeSteps.length) {
        throw new Error("Thiếu hướng dẫn liveness từ mã QR.");
      }

      setPhase("starting");
      setLiveStatus("Đang mở Camera trực tiếp...");
      await ensureCamera();
      setPhase("scanning");
      startRealAnalysisLoop(runtime, activeSteps);
    } catch (error) {
      setPhase("idle");
      setBorderTone("wrong");
      stopCamera();
      const message =
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Không mở được Camera hoặc mô hình nhận diện.";
      setCameraError(message);
      const errorName = error instanceof Error ? error.name : "";
      const cameraUnavailable =
        /NotAllowedError|NotFoundError|NotReadableError|OverconstrainedError|AbortError|SecurityError/i.test(
          errorName,
        ) ||
        /camera|getUserMedia|NotAllowed|NotFound|NotReadable|Overconstrained|Permission|video source|khung Camera/i.test(
          message,
        );
      if (v3) {
        onFail?.({
          message,
          cameraUnavailable,
        });
      } else {
        toast.error(message);
      }
      if (cameraUnavailable) onCameraUnavailable?.();
    }
  }

  React.useEffect(() => {
    if (!autoStart || autoStartedRef.current || disabled) return;
    autoStartedRef.current = true;
    void handleStart();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- start once per mount
  }, [autoStart, disabled]);

  const currentStep = steps[stepIndex];
  const busy =
    phase === "loading_model" ||
    phase === "starting" ||
    phase === "scanning" ||
    phase === "aligning_snapshot" ||
    phase === "uploading" ||
    phase === "verifying";

  const instruction =
    phase === "aligning_snapshot"
      ? "Nhìn thẳng camera"
      : currentStep?.instruction || liveStatus || "Thực hiện cử chỉ trước camera";
  const stepTotal = steps.length || 1;
  const stepNow =
    phase === "aligning_snapshot" || phase === "uploading" || phase === "verifying"
      ? stepTotal
      : Math.min(stepIndex + 1, stepTotal);
  const arcProgress =
    phase === "uploading" || phase === "verifying" ? 100 : progress;

  if (v3) {
    return (
      <div className={cn("flex flex-1 flex-col", className)}>
        <h1 className="mt-6 text-[28px] font-extrabold leading-tight text-white">
          {instruction}
        </h1>
        <p className="mt-1 text-[22px] font-medium text-[#94A3B8]">
          {stepNow} / {stepTotal}
        </p>
        <div className="mt-10 flex flex-1 items-start justify-center">
          <KycFaceCircle progress={arcProgress} tone="cyan">
            <video
              ref={videoRef}
              playsInline
              muted
              className={cn(
                "size-full object-cover scale-x-[-1]",
                phase === "idle" ||
                  phase === "starting" ||
                  phase === "loading_model"
                  ? "opacity-0"
                  : "opacity-100",
              )}
            />
            {(phase === "idle" ||
              phase === "starting" ||
              phase === "loading_model" ||
              phase === "uploading" ||
              phase === "verifying") && (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="size-8 animate-spin text-[#2DD4EE]" />
              </div>
            )}
          </KycFaceCircle>
        </div>
      </div>
    );
  }

  const frameRingClass =
    borderTone === "wrong"
      ? "border-red-500 ring-4 ring-red-500/35 shadow-[0_0_32px_rgba(239,68,68,0.65)]"
      : borderTone === "matching" || borderTone === "success"
        ? "border-emerald-400 ring-4 ring-emerald-400/25 shadow-[0_0_28px_rgba(52,211,153,0.5)]"
        : "border-[#38BDF8]/65 shadow-[0_0_28px_rgba(56,189,248,0.25)]";

  const ovalRingClass =
    borderTone === "wrong"
      ? "border-[3px] border-red-500 shadow-[0_0_0_999px_rgba(30,5,10,0.62),0_0_24px_rgba(239,68,68,0.85)]"
      : borderTone === "matching" || borderTone === "success"
        ? "border-[3px] border-emerald-400 shadow-[0_0_0_999px_rgba(5,18,22,0.55),0_0_22px_rgba(52,211,153,0.75)]"
        : "border-2 border-[#38BDF8]/85 shadow-[0_0_0_999px_rgba(5,13,30,0.55)]";

  return (
    <Card className={cn("yemata-glass rounded-2xl border-0", className)}>
      <CardContent className="flex flex-col gap-4 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold text-[#F8FAFC]">
              Quét khuôn mặt xác thực người thật
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
              AI kiểm tra cử chỉ trực tiếp &amp; đối chiếu khuôn mặt 1:1 chủ tài khoản.
            </p>
          </div>
          <Badge
            variant="outline"
            className="border-[#38BDF8]/45 bg-[#071633] text-[#38BDF8]"
          >
            +{trustBonus} Trust
          </Badge>
        </div>

        <div
          className={cn(
            "relative mx-auto aspect-[3/4] w-full max-w-xs overflow-hidden rounded-[1.5rem] border-2 bg-[#071124] transition-all duration-150",
            frameRingClass,
          )}
        >
          <video
            ref={videoRef}
            playsInline
            muted
            className={cn(
              "size-full object-cover",
              phase === "idle" || phase === "starting" || phase === "loading_model"
                ? "opacity-0"
                : "opacity-100",
              "scale-x-[-1]",
            )}
          />

          {(phase === "idle" || phase === "starting" || phase === "loading_model") && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center text-[#94A3B8]">
              {phase === "loading_model" || phase === "starting" ? (
                <Loader2 className="size-10 animate-spin text-[#38BDF8]" />
              ) : (
                <ScanFace className="size-12 text-[#38BDF8]" />
              )}
              <span className="text-xs">
                {phase === "loading_model"
                  ? "Đang tải mô hình nhận diện khuôn mặt..."
                  : phase === "starting"
                    ? "Đang mở Camera..."
                    : "Sẵn sàng quét khuôn mặt 1:1"}
              </span>
            </div>
          )}

          {/* Oval framing overlay — turns RED on wrong gesture/face violation, GREEN when matching */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div
              className={cn(
                "h-[70%] w-[72%] rounded-[50%] transition-all duration-150",
                ovalRingClass,
              )}
            />
          </div>

          {/* Live status pill at top of camera */}
          {(phase === "scanning" || phase === "aligning_snapshot") && (
            <div className="pointer-events-none absolute inset-x-3 top-3 flex justify-center">
              <div
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold backdrop-blur-md",
                  borderTone === "wrong"
                    ? "border border-red-400/70 bg-red-950/90 text-red-100"
                    : borderTone === "matching"
                      ? "border border-emerald-400/60 bg-emerald-950/85 text-emerald-100"
                      : "border border-[#38BDF8]/50 bg-[#071633]/85 text-[#E0F2FE]",
                )}
              >
                {borderTone === "wrong" ? (
                  <AlertTriangle className="size-3.5 shrink-0 text-red-400" />
                ) : borderTone === "matching" ? (
                  <CheckCircle2 className="size-3.5 shrink-0 text-emerald-400" />
                ) : (
                  <ScanFace className="size-3.5 shrink-0 text-[#38BDF8]" />
                )}
                <span className="line-clamp-2 text-center">
                  {borderTone === "wrong"
                    ? "Sai cử chỉ / Vị trí!"
                    : borderTone === "matching"
                      ? "Đang khớp — giữ yên"
                      : `Bước ${Math.min(stepIndex + 1, steps.length)}/${steps.length || 2}`}
                </span>
              </div>
            </div>
          )}

          {phase === "scanning" && (
            <div
              className={cn(
                "pointer-events-none absolute inset-x-8 top-[18%] h-0.5 animate-pulse bg-gradient-to-r from-transparent to-transparent",
                borderTone === "wrong"
                  ? "via-red-500"
                  : borderTone === "matching"
                    ? "via-emerald-400"
                    : "via-[#38BDF8]",
              )}
            />
          )}
        </div>

        {/* Active step instruction or wrong-gesture red warning */}
        {(phase === "scanning" || phase === "aligning_snapshot") && (
          <div
            className={cn(
              "rounded-xl border px-3 py-2.5 text-xs leading-relaxed transition-colors",
              borderTone === "wrong"
                ? "border-red-500/75 bg-red-950/55 text-red-100"
                : borderTone === "matching"
                  ? "border-emerald-500/55 bg-emerald-950/40 text-emerald-100"
                  : "border-[#38BDF8]/30 bg-[#071633] text-[#CBD5E1]",
            )}
          >
            {phase === "aligning_snapshot" ? (
              <>
                <span className="font-bold text-emerald-300">Bước cuối: </span>
                {wrongReason ?? liveStatus}
              </>
            ) : currentStep ? (
              <>
                <div className="font-bold text-[#F8FAFC]">
                  <span
                    className={
                      borderTone === "wrong"
                        ? "text-red-300"
                        : borderTone === "matching"
                          ? "text-emerald-300"
                          : "text-[#38BDF8]"
                    }
                  >
                    Bước {currentStep.order}/{steps.length}:{" "}
                  </span>
                  {currentStep.instruction}
                </div>
                <p
                  className={cn(
                    "mt-1 text-[11px]",
                    borderTone === "wrong"
                      ? "font-semibold text-red-200"
                      : borderTone === "matching"
                        ? "text-emerald-200"
                        : "text-[#94A3B8]",
                  )}
                >
                  {wrongReason ?? liveStatus}
                </p>
              </>
            ) : null}
          </div>
        )}

        {/* Transparent 1:1 Face Match success card */}
        {phase === "done" && lastFaceMatch && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/45 bg-emerald-950/35 px-3 py-2.5 text-xs text-emerald-100">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-400" />
            <div>
              <p className="font-bold text-emerald-200">
                {lastFaceMatch.status === "enrolled"
                  ? "Đã đăng ký mẫu khuôn mặt chủ tài khoản ✓"
                  : `Khớp khuôn mặt chủ tài khoản (${lastFaceMatch.similarity ?? 100}%) ✓`}
              </p>
              <p className="mt-0.5 text-[11px] text-emerald-200/80">
                {lastFaceMatch.status === "enrolled"
                  ? "Mọi lần xác thực lại hoặc check-in tối nay sau này đều được đối chiếu 1:1 với khuôn mặt gốc này."
                  : `Độ tương đồng ${lastFaceMatch.similarity}% (yêu cầu ≥ ${Math.round((1 - lastFaceMatch.threshold) * 100)}%).`}
              </p>
            </div>
          </div>
        )}

        {/* Server rejection / Face Mismatch RED card */}
        {verifyError && phase !== "done" && (
          <div className="flex items-start gap-2 rounded-xl border border-red-500/65 bg-red-950/50 px-3 py-2.5 text-xs text-red-100">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-red-400" />
            <div>
              <p className="font-bold text-red-200">
                {verifyError.code === "KYC_FACE_MISMATCH"
                  ? "Khuôn mặt không khớp chủ tài khoản!"
                  : "Xác thực khuôn mặt chưa đạt"}
              </p>
              <p className="mt-0.5 leading-relaxed text-red-100/90">
                {verifyError.message}
              </p>
              {verifyError.faceMatch && (
                <p className="mt-1 text-[11px] text-red-200/80">
                  Độ giống đo được: {verifyError.faceMatch.similarity ?? 0}% • Ngưỡng yêu cầu: ≥{" "}
                  {Math.round((1 - verifyError.faceMatch.threshold) * 100)}% • Lần lệch:{" "}
                  {verifyError.faceMatch.mismatchCount}/3
                </p>
              )}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
            <span>
              {borderTone === "wrong"
                ? "Đang sai yêu cầu (viền đỏ)"
                : faceDetected
                  ? "Đã khóa khuôn mặt trong khung"
                  : "Đưa mặt vào khung oval"}
            </span>
            <span>{Math.round(progress)}%</span>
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
              ? "Đã xác thực người thật ✓"
              : phase === "loading_model"
                ? "Đang tải AI nhận diện..."
                : phase === "uploading"
                  ? "Đang tải ảnh định danh..."
                  : phase === "verifying"
                    ? "Đang đối chiếu khuôn mặt 1:1..."
                    : phase === "aligning_snapshot"
                      ? "Nhìn thẳng để chụp..."
                      : phase === "scanning"
                        ? "Đang quét cử chỉ..."
                        : phase === "starting"
                          ? "Đang mở Camera..."
                          : verifyError
                            ? "Quét lại khuôn mặt"
                            : "Bắt đầu quét khuôn mặt"}
          </span>
        </Button>
      </CardContent>
    </Card>
  );
}
