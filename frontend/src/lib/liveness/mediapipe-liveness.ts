"use client";

import type {
  FaceLandmarker as FaceLandmarkerType,
  GestureRecognizer as GestureRecognizerType,
} from "@mediapipe/tasks-vision";

export const LIVENESS_ENGINE_ID = "mediapipe-tasks-vision@0.10";

const LOCAL_WASM_PATH = "/mediapipe/wasm";
const CDN_WASM_PATH =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm";

const LOCAL_FACE_MODEL = "/mediapipe/models/face_landmarker.task";
const CDN_FACE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

const LOCAL_GESTURE_MODEL = "/mediapipe/models/gesture_recognizer.task";
const CDN_GESTURE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task";

export type MediaPipeGestureName =
  | "Thumb_Up"
  | "Thumb_Down"
  | "Victory"
  | "Open_Palm"
  | "Closed_Fist"
  | "Pointing_Up"
  | "ILoveYou"
  | "None";

export const STEP_TO_EXPECTED_GESTURE: Record<string, MediaPipeGestureName> = {
  thumbs_up: "Thumb_Up",
  peace_sign: "Victory",
  pointing_up: "Pointing_Up",
  wave_hand: "Open_Palm",
};

export const GESTURE_LABELS_VI: Record<string, string> = {
  Thumb_Up: "👍 Giơ ngón cái",
  Thumb_Down: "👎 Ngón cái chúc xuống",
  Victory: "✌️ Giơ 2 ngón chữ V",
  Open_Palm: "🖐️ Mở lòng bàn tay",
  Closed_Fist: "✊ Nắm tay",
  Pointing_Up: "☝️ Giơ 1 ngón trỏ",
  ILoveYou: "🤟 Ký hiệu tay khác",
};

export const STEP_GESTURE_LABEL_VI: Record<string, string> = {
  thumbs_up: "👍 Giơ ngón cái",
  peace_sign: "✌️ Giơ 2 ngón chữ V",
  pointing_up: "☝️ Giơ 1 ngón trỏ lên",
  wave_hand: "👋 Mở bàn tay và vẫy chào",
};

export interface FrameLivenessMetrics {
  timestampMs: number;
  faceCount: number;
  faceInOval: boolean;
  facePositionHint: string | null;
  faceWidthRatio: number;
  /** Signed head yaw in degrees (negative = one side, positive = opposite side). */
  yawDeg: number;
  /** Signed head pitch in degrees (negative = looking up, positive = looking down). */
  pitchDeg: number;
  /** Average eyeBlinkLeft / eyeBlinkRight blendshape (0..1). */
  blinkScore: number;
  /** Average mouthSmileLeft / mouthSmileRight blendshape (0..1). */
  smileScore: number;
  /** Detected hands and their top MediaPipe gesture category + wrist X (0..1). */
  hands: Array<{
    gesture: string;
    score: number;
    wristX: number;
    wristY: number;
  }>;
}

interface MediaPipeRuntime {
  faceLandmarker: FaceLandmarkerType;
  gestureRecognizer: GestureRecognizerType;
}

let runtimePromise: Promise<MediaPipeRuntime> | null = null;
let lastVideoTs = 0;

async function createRuntime(): Promise<MediaPipeRuntime> {
  const vision = await import("@mediapipe/tasks-vision");
  const { FilesetResolver, FaceLandmarker, GestureRecognizer } = vision;

  const fileset = await FilesetResolver.forVisionTasks(LOCAL_WASM_PATH).catch(
    () => FilesetResolver.forVisionTasks(CDN_WASM_PATH),
  );

  async function initFace(modelAssetPath: string, delegate: "GPU" | "CPU") {
    return FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath, delegate },
      runningMode: "VIDEO",
      numFaces: 2,
      minFaceDetectionConfidence: 0.55,
      minFacePresenceConfidence: 0.55,
      minTrackingConfidence: 0.5,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: false,
    });
  }

  async function initGesture(modelAssetPath: string, delegate: "GPU" | "CPU") {
    return GestureRecognizer.createFromOptions(fileset, {
      baseOptions: { modelAssetPath, delegate },
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  }

  // Try local self-hosted models with GPU first, fall back cleanly to CPU / CDN.
  const [faceLandmarker, gestureRecognizer] = await Promise.all([
    initFace(LOCAL_FACE_MODEL, "GPU")
      .catch(() => initFace(LOCAL_FACE_MODEL, "CPU"))
      .catch(() => initFace(CDN_FACE_MODEL, "CPU")),
    initGesture(LOCAL_GESTURE_MODEL, "GPU")
      .catch(() => initGesture(LOCAL_GESTURE_MODEL, "CPU"))
      .catch(() => initGesture(CDN_GESTURE_MODEL, "CPU")),
  ]);

  return { faceLandmarker, gestureRecognizer };
}

export function loadMediaPipeLiveness(): Promise<MediaPipeRuntime> {
  if (!runtimePromise) {
    runtimePromise = createRuntime().catch((err) => {
      runtimePromise = null;
      throw err;
    });
  }
  return runtimePromise;
}

function getBlendshape(
  categories: Array<{ categoryName: string; score: number }> | undefined,
  name: string,
): number {
  if (!categories) return 0;
  const hit = categories.find((c) => c.categoryName === name);
  return hit ? hit.score : 0;
}

/**
 * Analyses one live camera frame for face count, oval framing, 3D head yaw/pitch,
 * eye blinks, smile blendshape, and hand gestures.
 */
export function analyzeVideoFrame(
  runtime: MediaPipeRuntime,
  video: HTMLVideoElement,
  needHands: boolean,
): FrameLivenessMetrics {
  const now = Math.max(Math.round(performance.now()), lastVideoTs + 1);
  lastVideoTs = now;

  const faceRes = runtime.faceLandmarker.detectForVideo(video, now);
  const faces = faceRes.faceLandmarks ?? [];
  const faceCount = faces.length;

  let faceInOval = false;
  let facePositionHint: string | null = null;
  let faceWidthRatio = 0;
  let yawDeg = 0;
  let pitchDeg = 0;
  let blinkScore = 0;
  let smileScore = 0;

  if (faceCount === 0) {
    facePositionHint = "Không thấy khuôn mặt — hãy đưa mặt vào khung oval";
  } else if (faceCount > 1) {
    facePositionHint = "Phát hiện nhiều khuôn mặt — chỉ chủ tài khoản được ở trong khung!";
  } else {
    const lm = faces[0]!;
    let minX = 1;
    let maxX = 0;
    let minY = 1;
    let maxY = 0;
    for (let i = 0; i < lm.length; i++) {
      const p = lm[i]!;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    faceWidthRatio = maxX - minX;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    if (faceWidthRatio < 0.2) {
      facePositionHint = "Khuôn mặt hơi xa — đưa lại gần khung oval hơn";
    } else if (faceWidthRatio > 0.88) {
      facePositionHint = "Khuôn mặt quá gần — lùi nhẹ ra để thấy rõ toàn bộ mặt";
    } else if (cx < 0.26 || cx > 0.74 || cy < 0.18 || cy > 0.82) {
      facePositionHint = "Đưa khuôn mặt vào chính giữa khung oval";
    } else {
      faceInOval = true;
    }

    // Head yaw from nose tip (1) vs left/right face contour (234, 454)
    const nose = lm[1];
    const leftEdge = lm[234];
    const rightEdge = lm[454];
    if (nose && leftEdge && rightEdge) {
      const midX = (leftEdge.x + rightEdge.x) / 2;
      const halfSpan = Math.max(0.001, Math.abs(rightEdge.x - leftEdge.x) / 2);
      const ratio = (nose.x - midX) / halfSpan;
      // Calibrated: full cheek-turn (~30-35 deg) produces ratio ~ 0.55-0.65
      yawDeg = Math.max(-75, Math.min(75, ratio * 55));
    }

    // Head pitch from nose tip vs eyes (33, 263) and upper/lower mouth (13, 14)
    const eyeL = lm[33];
    const eyeR = lm[263];
    const mouthTop = lm[13];
    const mouthBot = lm[14];
    if (nose && eyeL && eyeR && mouthTop && mouthBot) {
      const eyeMidY = (eyeL.y + eyeR.y) / 2;
      const mouthMidY = (mouthTop.y + mouthBot.y) / 2;
      const spanY = Math.max(0.01, mouthMidY - eyeMidY);
      const rel = (nose.y - eyeMidY) / spanY; // ~0.58 frontal
      pitchDeg = Math.max(-60, Math.min(60, (rel - 0.58) * 110));
    }

    const blends = faceRes.faceBlendshapes?.[0]?.categories;
    const blinkL = getBlendshape(blends, "eyeBlinkLeft");
    const blinkR = getBlendshape(blends, "eyeBlinkRight");
    blinkScore = (blinkL + blinkR) / 2;

    const smileL = getBlendshape(blends, "mouthSmileLeft");
    const smileR = getBlendshape(blends, "mouthSmileRight");
    smileScore = (smileL + smileR) / 2;
  }

  const hands: FrameLivenessMetrics["hands"] = [];
  if (needHands) {
    const gestureRes = runtime.gestureRecognizer.recognizeForVideo(video, now);
    const handCount = gestureRes.gestures?.length ?? 0;
    for (let i = 0; i < handCount; i++) {
      const top = gestureRes.gestures[i]?.[0];
      const wrist = gestureRes.landmarks?.[i]?.[0];
      if (top && wrist) {
        hands.push({
          gesture: top.categoryName,
          score: top.score,
          wristX: wrist.x,
          wristY: wrist.y,
        });
      }
    }
  }

  return {
    timestampMs: now,
    faceCount,
    faceInOval,
    facePositionHint,
    faceWidthRatio,
    yawDeg,
    pitchDeg,
    blinkScore,
    smileScore,
    hands,
  };
}
