import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { YEMATA_CONSTANTS, YEMATA_ERROR_CODES } from '@yemata/shared';
import * as path from 'path';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { MediaService } from '../media/media.service';

/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-require-imports */

export type FaceVerificationPurpose = 'kyc_liveness' | 'kyc_handoff' | 'tonight_checkin';

export interface FaceAnalysis {
  descriptor: number[];
  detectionScore: number;
  faceWidthRatio: number;
  yawRatio: number;
}

export interface FaceMatchResult {
  /** enrolled = first scan saved as owner template; matched = same person as template. */
  status: 'enrolled' | 'matched' | 'mismatch' | 'not_enrolled';
  matched: boolean;
  /** 0..100 — 100 means identical. Displayed to the user for transparency. */
  similarity: number | null;
  /** Euclidean distance between 128-d descriptors (lower = more similar). */
  distance: number | null;
  threshold: number;
  detectionScore: number;
  enrolledAt: string | null;
  mismatchCount: number;
}

interface FaceEngine {
  tf: any;
  faceapi: any;
}

/**
 * Server-side face biometrics (1:1 verification), running fully on our own server:
 * - SSD MobileNet v1 face detector + 68-point landmarks + ResNet-34 128-d face descriptor
 *   (@vladmandic/face-api on TensorFlow.js WASM — no native binaries, no 3rd-party upload).
 * - FIRST successful liveness scan = enrollment (owner template).
 * - Every later scan (re-verify, QR handoff, "check-in tối nay") is compared 1:1 against it.
 * The client can never self-declare a match: the server decodes the stored selfie itself.
 */
@Injectable()
export class FaceBiometricsService implements OnModuleInit {
  private readonly logger = new Logger(FaceBiometricsService.name);
  private enginePromise: Promise<FaceEngine> | null = null;

  constructor(
    private readonly db: DatabaseService,
    private readonly media: MediaService,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit() {
    if ((this.configService.get<string>('NODE_ENV') ?? 'development') === 'test') return;
    // Warm up models in the background so the first KYC request is fast.
    void this.getEngine().catch((err) =>
      this.logger.error(`Face engine warm-up failed: ${(err as Error).message}`),
    );
  }

  private getEngine(): Promise<FaceEngine> {
    if (!this.enginePromise) {
      this.enginePromise = this.loadEngine().catch((err) => {
        this.enginePromise = null;
        throw err;
      });
    }
    return this.enginePromise;
  }

  private async loadEngine(): Promise<FaceEngine> {
    const started = Date.now();
    const tf = require('@tensorflow/tfjs');
    const wasm = require('@tensorflow/tfjs-backend-wasm');
    const faceapi = require('@vladmandic/face-api/dist/face-api.node-wasm.js');

    // Load the .wasm binaries straight from disk (Node fetch cannot read Windows file paths).
    const wasmDir = path.dirname(require.resolve('@tensorflow/tfjs-backend-wasm'));
    wasm.setWasmPaths(wasmDir + path.sep);
    await tf.setBackend('wasm');
    await tf.ready();

    const modelDir = path.join(
      path.dirname(require.resolve('@vladmandic/face-api/package.json')),
      'model',
    );
    await faceapi.nets.ssdMobilenetv1.loadFromDisk(modelDir);
    await faceapi.nets.faceLandmark68Net.loadFromDisk(modelDir);
    await faceapi.nets.faceRecognitionNet.loadFromDisk(modelDir);

    this.logger.log(
      `Face biometric engine ready (tfjs-${tf.getBackend()}, ${Date.now() - started}ms)`,
    );
    return { tf, faceapi };
  }

  /** Decodes JPEG/PNG into an RGB int32 tensor input. */
  private decodeImage(buffer: Buffer, ext: string): { data: Uint8Array; width: number; height: number } {
    if (ext === 'jpg') {
      const jpeg = require('jpeg-js');
      const raw = jpeg.decode(buffer, {
        useTArray: true,
        formatAsRGBA: false,
        maxResolutionInMP: 24,
        maxMemoryUsageInMB: 256,
      });
      return { data: raw.data, width: raw.width, height: raw.height };
    }
    if (ext === 'png') {
      const { PNG } = require('pngjs');
      const png = PNG.sync.read(buffer);
      const rgb = new Uint8Array(png.width * png.height * 3);
      for (let i = 0, j = 0; i < png.data.length; i += 4, j += 3) {
        rgb[j] = png.data[i];
        rgb[j + 1] = png.data[i + 1];
        rgb[j + 2] = png.data[i + 2];
      }
      return { data: rgb, width: png.width, height: png.height };
    }
    throw new BadRequestException({
      code: YEMATA_ERROR_CODES.MEDIA_INVALID_TYPE,
      message: 'Ảnh quét khuôn mặt phải ở định dạng JPG hoặc PNG.',
      detail: `Unsupported biometric image format: ${ext}.`,
    });
  }

  /**
   * Detects exactly one clear, frontal, close-enough face and extracts its 128-d descriptor.
   * Throws precise, user-facing errors for each quality failure.
   */
  async analyzeStoredSelfie(selfieUrl: string): Promise<FaceAnalysis> {
    const { buffer, ext } = await this.media.readStoredImage(selfieUrl, 'kyc');
    let engine: FaceEngine;
    try {
      engine = await this.getEngine();
    } catch (err) {
      throw new ServiceUnavailableException({
        code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
        message: 'Hệ thống so khớp khuôn mặt đang khởi động. Vui lòng thử lại sau ít giây.',
        detail: `Face engine unavailable: ${(err as Error).message}`,
      });
    }

    const { tf, faceapi } = engine;
    const image = this.decodeImage(buffer, ext);
    const tensor = tf.tensor3d(image.data, [image.height, image.width, 3], 'int32');
    let results: any[];
    try {
      results = await faceapi
        .detectAllFaces(tensor, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 }))
        .withFaceLandmarks()
        .withFaceDescriptors();
    } finally {
      tensor.dispose();
    }

    if (!results.length) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.KYC_FACE_NOT_DETECTED,
        message: 'Không tìm thấy khuôn mặt trong ảnh xác thực. Hãy nhìn thẳng camera, đủ ánh sáng và thử lại.',
        detail: 'Face detector returned 0 faces.',
      });
    }
    if (results.length > 1) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.KYC_FACE_MULTIPLE,
        message: 'Phát hiện nhiều hơn 1 khuôn mặt. Chỉ chủ tài khoản được ở trong khung khi quét.',
        detail: `Face detector returned ${results.length} faces.`,
      });
    }

    const face = results[0];
    const detectionScore: number = face.detection.score;
    const box = face.detection.box;
    const faceWidthRatio = box.width / image.width;
    const pts = face.landmarks.positions;
    const leftEye = pts[36];
    const rightEye = pts[45];
    const nose = pts[30];
    const eyeSpan = rightEye.x - leftEye.x;
    const yawRatio = eyeSpan !== 0 ? (nose.x - leftEye.x) / eyeSpan : 0.5;

    if (detectionScore < YEMATA_CONSTANTS.KYC_FACE_MIN_DETECTION_SCORE) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.KYC_FACE_LOW_QUALITY,
        message: 'Ảnh khuôn mặt chưa đủ rõ (thiếu sáng hoặc bị mờ). Vui lòng quét lại nơi đủ sáng.',
        detail: `detectionScore=${detectionScore.toFixed(3)} < ${YEMATA_CONSTANTS.KYC_FACE_MIN_DETECTION_SCORE}.`,
      });
    }
    if (faceWidthRatio < YEMATA_CONSTANTS.KYC_FACE_MIN_WIDTH_RATIO) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.KYC_FACE_LOW_QUALITY,
        message: 'Khuôn mặt ở quá xa camera. Hãy đưa mặt lại gần, lấp đầy khung oval.',
        detail: `faceWidthRatio=${faceWidthRatio.toFixed(3)} < ${YEMATA_CONSTANTS.KYC_FACE_MIN_WIDTH_RATIO}.`,
      });
    }
    if (yawRatio < 0.28 || yawRatio > 0.72) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.KYC_FACE_LOW_QUALITY,
        message: 'Ảnh chụp chưa nhìn thẳng. Vui lòng nhìn thẳng vào camera khi kết thúc quét.',
        detail: `yawRatio=${yawRatio.toFixed(3)} outside [0.28, 0.72].`,
      });
    }

    return {
      descriptor: Array.from(face.descriptor as Float32Array, (v) => Math.round(v * 1e6) / 1e6),
      detectionScore,
      faceWidthRatio,
      yawRatio,
    };
  }

  compareDescriptors(a: number[], b: number[]) {
    if (a.length !== b.length || a.length === 0) {
      return { distance: Number.POSITIVE_INFINITY, similarity: 0, matched: false };
    }
    let sum = 0;
    for (let i = 0; i < a.length; i++) {
      const d = a[i] - b[i];
      sum += d * d;
    }
    const distance = Math.sqrt(sum);
    const similarity = Math.max(0, Math.min(100, Math.round((1 - distance) * 100)));
    return {
      distance: Math.round(distance * 10000) / 10000,
      similarity,
      matched: distance <= YEMATA_CONSTANTS.KYC_FACE_MATCH_THRESHOLD,
    };
  }

  /**
   * Full 1:1 pipeline: analyse the stored selfie, then either ENROLL (first time) or MATCH
   * against the owner template. Every attempt is written to kyc_face_verifications (audit).
   *
   * - `enrollIfMissing=true` (liveness/handoff): first scan becomes the owner template.
   * - `throwOnMismatch=true`: a mismatch throws 403 KYC_FACE_MISMATCH.
   * - After KYC_FACE_MAX_MISMATCHES consecutive mismatches the account is flagged
   *   `kyc_reverify_required = face_mismatch` (only the real owner can unlock it).
   */
  async verifyAgainstEnrollment(params: {
    userId: string;
    selfieUrl: string;
    purpose: FaceVerificationPurpose;
    enrollIfMissing: boolean;
    throwOnMismatch: boolean;
  }): Promise<FaceMatchResult> {
    const threshold = YEMATA_CONSTANTS.KYC_FACE_MATCH_THRESHOLD;
    let analysis: FaceAnalysis;
    try {
      analysis = await this.analyzeStoredSelfie(params.selfieUrl);
    } catch (err) {
      const code = (err as { response?: { code?: string } }).response?.code ?? 'error';
      await this.logAttempt(params.userId, params.purpose, 'rejected', null, null, null, code);
      throw err;
    }

    const userRes = await this.db.query<{
      kyc_face_descriptor: number[] | null;
      kyc_face_enrolled_at: string | null;
      kyc_face_mismatch_count: number;
    }>(
      `SELECT kyc_face_descriptor, kyc_face_enrolled_at::text, kyc_face_mismatch_count
       FROM users WHERE id = $1`,
      [params.userId],
    );
    const row = userRes.rows[0];
    const template = row?.kyc_face_descriptor ?? null;

    if (!template || template.length !== analysis.descriptor.length) {
      if (!params.enrollIfMissing) {
        await this.logAttempt(
          params.userId, params.purpose, 'rejected', null, null, analysis.detectionScore, 'not_enrolled',
        );
        return {
          status: 'not_enrolled',
          matched: false,
          similarity: null,
          distance: null,
          threshold,
          detectionScore: analysis.detectionScore,
          enrolledAt: null,
          mismatchCount: row?.kyc_face_mismatch_count ?? 0,
        };
      }

      const enrolled = await this.db.query<{ kyc_face_enrolled_at: string }>(
        `UPDATE users
         SET kyc_face_descriptor = $2::real[],
             kyc_face_enrolled_at = NOW(),
             kyc_face_mismatch_count = 0,
             updated_at = NOW()
         WHERE id = $1
         RETURNING kyc_face_enrolled_at::text`,
        [params.userId, analysis.descriptor],
      );
      await this.logAttempt(
        params.userId, params.purpose, 'enrolled', 0, 100, analysis.detectionScore, null,
      );
      return {
        status: 'enrolled',
        matched: true,
        similarity: 100,
        distance: 0,
        threshold,
        detectionScore: analysis.detectionScore,
        enrolledAt: enrolled.rows[0]?.kyc_face_enrolled_at ?? new Date().toISOString(),
        mismatchCount: 0,
      };
    }

    const cmp = this.compareDescriptors(analysis.descriptor, template.map(Number));

    if (cmp.matched) {
      await this.db.query(
        `UPDATE users SET kyc_face_mismatch_count = 0 WHERE id = $1 AND kyc_face_mismatch_count <> 0`,
        [params.userId],
      );
      await this.logAttempt(
        params.userId, params.purpose, 'matched', cmp.distance, cmp.similarity, analysis.detectionScore, null,
      );
      return {
        status: 'matched',
        matched: true,
        similarity: cmp.similarity,
        distance: cmp.distance,
        threshold,
        detectionScore: analysis.detectionScore,
        enrolledAt: row.kyc_face_enrolled_at,
        mismatchCount: 0,
      };
    }

    const bumped = await this.db.query<{ kyc_face_mismatch_count: number }>(
      `UPDATE users
       SET kyc_face_mismatch_count = kyc_face_mismatch_count + 1,
           kyc_reverify_required = CASE WHEN kyc_face_mismatch_count + 1 >= $2 THEN TRUE ELSE kyc_reverify_required END,
           kyc_reverify_reason = CASE WHEN kyc_face_mismatch_count + 1 >= $2 THEN 'face_mismatch' ELSE kyc_reverify_reason END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING kyc_face_mismatch_count`,
      [params.userId, YEMATA_CONSTANTS.KYC_FACE_MAX_MISMATCHES],
    );
    const mismatchCount = bumped.rows[0]?.kyc_face_mismatch_count ?? 1;
    await this.logAttempt(
      params.userId, params.purpose, 'mismatch', cmp.distance, cmp.similarity, analysis.detectionScore, null,
    );
    this.logger.warn(
      `Face mismatch user=${params.userId} purpose=${params.purpose} distance=${cmp.distance} count=${mismatchCount}`,
    );

    const result: FaceMatchResult = {
      status: 'mismatch',
      matched: false,
      similarity: cmp.similarity,
      distance: cmp.distance,
      threshold,
      detectionScore: analysis.detectionScore,
      enrolledAt: row.kyc_face_enrolled_at,
      mismatchCount,
    };

    if (params.throwOnMismatch) {
      const remaining = Math.max(0, YEMATA_CONSTANTS.KYC_FACE_MAX_MISMATCHES - mismatchCount);
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.KYC_FACE_MISMATCH,
        message:
          remaining > 0
            ? `Khuôn mặt không khớp với chủ tài khoản đã xác thực (độ giống ${cmp.similarity}%, cần ≥ ${Math.round((1 - threshold) * 100)}%). Còn ${remaining} lần thử.`
            : 'Khuôn mặt không khớp với chủ tài khoản quá nhiều lần. Tài khoản tạm khóa tương tác để bảo vệ cộng đồng — chủ tài khoản vui lòng quét lại.',
        detail: `distance=${cmp.distance} > threshold=${threshold}; mismatchCount=${mismatchCount}.`,
        faceMatch: result,
      });
    }
    return result;
  }

  private async logAttempt(
    userId: string,
    purpose: FaceVerificationPurpose,
    outcome: 'enrolled' | 'matched' | 'mismatch' | 'rejected',
    distance: number | null,
    similarity: number | null,
    detectionScore: number | null,
    reason: string | null,
  ) {
    await this.db
      .query(
        `INSERT INTO kyc_face_verifications (user_id, purpose, outcome, distance, similarity, detection_score, reason)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [userId, purpose, outcome, distance, similarity, detectionScore, reason?.slice(0, 80) ?? null],
      )
      .catch((err) => this.logger.warn(`Face audit log failed: ${(err as Error).message}`));
  }
}

