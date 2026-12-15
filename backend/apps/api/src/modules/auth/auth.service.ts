import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomInt } from 'crypto';
import {
  CompleteKycHandoffDto,
  GoogleAuthDto,
  isAdult,
  LivenessTelemetryDto,
  OtpRequestDto,
  OtpVerifyDto,
  VerifyAgeKycDto,
  VerifyKycLivenessDto,
  YEMATA_CONSTANTS,
  YEMATA_ERROR_CODES,
} from '@yemata/shared';
import { REDIS_KEYS } from '../../common/constants/redis-keys';
import { AuthUserPayload } from '../../common/decorators/current-user.decorator';
import {
  evaluateKycRisk,
  hasCompletedOnboardingProfile,
  hashDeviceFingerprint,
} from '../../common/utils/kyc-risk.util';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { NotificationService } from '../../infrastructure/notification/notification.service';
import { RedisService } from '../../infrastructure/redis/redis.service';
import {
  FaceBiometricsService,
  FaceMatchResult,
} from '../face-biometrics/face-biometrics.service';
import { SmsOtpService } from './sms-otp.service';

interface UserAuthRow {
  id: string;
  phone: string | null;
  email: string | null;
  google_id: string | null;
  display_name: string;
  birth_date: string;
  fav_drinks: string[] | null;
  style_tags: string[] | null;
  is_kyc_verified: boolean;
  kyc_verified_at: string | null;
  kyc_face_enrolled_at: string | null;
  kyc_reverify_required: boolean;
  kyc_reverify_reason: string | null;
  last_device_hash: string | null;
  trust_score: number;
  account_status: string;
  subscription_tier: string;
  gps_consent_at: string | null;
}

const USER_AUTH_COLUMNS =
  'id, phone, email, google_id, display_name, birth_date::text, fav_drinks, style_tags, is_kyc_verified, kyc_verified_at::text, kyc_face_enrolled_at::text, kyc_reverify_required, kyc_reverify_reason, last_device_hash, trust_score, account_status, subscription_tier, gps_consent_at::text';

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly notificationService: NotificationService,
    private readonly faceBiometrics: FaceBiometricsService,
    private readonly smsOtpService: SmsOtpService,
  ) {}

  async requestOtp(dto: OtpRequestDto) {
    const normalizedPhone = this.normalizeVnPhone(dto.phone);
    const blocked = await this.redis.client.get(
      REDIS_KEYS.underageBlockedSession(normalizedPhone),
    );
    if (blocked) {
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.AUTH_UNDERAGE_BLOCKED,
        message: YEMATA_CONSTANTS.LEGAL_WARNINGS.UNDER_18,
        detail: `Phone ${normalizedPhone} is blocked for 24h after failing the 18+ age gate.`,
      });
    }

    const provider = this.smsOtpService.resolveProvider();
    const cooldownSeconds =
      provider === 'console'
        ? 0
        : Math.max(0, Number(this.configService.get<number>('SMS_OTP_COOLDOWN_SECONDS') ?? 60));

    if (cooldownSeconds > 0) {
      const remaining = await this.redis.client.ttl(REDIS_KEYS.otpCooldown(normalizedPhone));
      if (remaining > 0) {
        throw new HttpException(
          {
            code: YEMATA_ERROR_CODES.THROTTLE_RATE_LIMITED,
            message: `Vui lòng chờ ${remaining} giây trước khi gửi lại mã OTP.`,
            detail: `OTP resend cooldown active for ${normalizedPhone} (${remaining}s left).`,
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    const code = String(randomInt(100000, 999999));
    await this.redis.client.set(REDIS_KEYS.otpCode(normalizedPhone), code, 'EX', 300);
    await this.redis.client.del(REDIS_KEYS.otpAttempts(normalizedPhone));

    let delivery;
    try {
      delivery = await this.smsOtpService.sendOtp(normalizedPhone, code);
    } catch (error) {
      await this.redis.client.del(REDIS_KEYS.otpCode(normalizedPhone));
      throw error;
    }

    if (cooldownSeconds > 0) {
      await this.redis.client.set(
        REDIS_KEYS.otpCooldown(normalizedPhone),
        '1',
        'EX',
        cooldownSeconds,
      );
    }

    const isDev = (this.configService.get<string>('NODE_ENV') ?? 'development') !== 'production';
    const exposeDevOtp = delivery.provider === 'console' && isDev;

    return {
      message:
        delivery.provider === 'console'
          ? 'Mã OTP đã được tạo (chế độ dev — chưa cấu hình kênh gửi thật).'
          : delivery.provider === 'telegram'
            ? 'Mã OTP đã được gửi tới Telegram của bạn.'
            : delivery.provider === 'zalo_zns'
              ? 'Mã OTP đã được gửi qua Zalo tới số điện thoại của bạn.'
              : 'Mã OTP đã được gửi qua SMS tới số điện thoại của bạn.',
      expiresInSeconds: 300,
      resendAfterSeconds: cooldownSeconds,
      deliveryChannel: delivery.provider,
      ...(exposeDevOtp ? { devOtp: code } : {}),
    };
  }

  async verifyOtp(dto: OtpVerifyDto, deviceFingerprint?: string) {
    const normalizedPhone = this.normalizeVnPhone(dto.phone);
    const storedCode = await this.redis.client.get(REDIS_KEYS.otpCode(normalizedPhone));

    if (!storedCode || storedCode !== dto.code) {
      if (storedCode) {
        const attempts = await this.redis.client.incr(REDIS_KEYS.otpAttempts(normalizedPhone));
        await this.redis.client.expire(REDIS_KEYS.otpAttempts(normalizedPhone), 300);
        if (attempts >= 5) {
          await this.redis.client.del(
            REDIS_KEYS.otpCode(normalizedPhone),
            REDIS_KEYS.otpAttempts(normalizedPhone),
          );
          throw new UnauthorizedException({
            code: YEMATA_ERROR_CODES.AUTH_OTP_INVALID,
            message: 'Bạn đã nhập sai OTP quá 5 lần. Vui lòng yêu cầu mã mới.',
            detail: 'Maximum OTP verification attempts exceeded; OTP invalidated.',
          });
        }
      }
      throw new UnauthorizedException({
        code: YEMATA_ERROR_CODES.AUTH_OTP_INVALID,
        message: 'Mã OTP không chính xác hoặc đã hết hạn.',
        detail: storedCode ? 'OTP mismatch.' : 'OTP expired or never requested.',
      });
    }

    await this.redis.client.del(
      REDIS_KEYS.otpCode(normalizedPhone),
      REDIS_KEYS.otpAttempts(normalizedPhone),
      REDIS_KEYS.otpCooldown(normalizedPhone),
    );

    let user = await this.findUserByPhone(normalizedPhone);
    let isNewUser = false;
    const deviceHash = hashDeviceFingerprint(deviceFingerprint);

    if (!user) {
      isNewUser = true;
      // Placeholder birth_date (2099-01-01) forces FR-01 18+ gate before any protected action
      const inserted = await this.db.query<UserAuthRow>(
        `INSERT INTO users (phone, display_name, birth_date, drinking_capacity, trust_score, last_device_hash)
         VALUES ($1, $2, '2099-01-01', 'moderate', $3, $4)
         RETURNING ${USER_AUTH_COLUMNS}`,
        [
          normalizedPhone,
          `Yemata_${normalizedPhone.slice(-4)}`,
          YEMATA_CONSTANTS.DEFAULT_TRUST_SCORE,
          deviceHash,
        ],
      );
      user = inserted.rows[0];
    } else {
      user = await this.applyLoginDeviceRiskCheck(user, deviceHash);
    }

    if (user.account_status === 'banned') {
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.AUTH_ACCOUNT_BANNED,
        message: 'Tài khoản đã bị khóa vĩnh viễn.',
        detail: `User ${user.id} account_status is banned.`,
      });
    }

    const tokens = await this.issueTokenPair(user);
    const requiresAgeVerification = !this.hasVerifiedAdultBirthDate(user.birth_date);
    const risk = evaluateKycRisk(user);
    const isProfileCompleted = hasCompletedOnboardingProfile(user);
    return {
      ...tokens,
      isNewUser,
      requiresAgeVerification,
      requiresFaceKyc: risk.requiresFaceKyc,
      kycReverifyRequired: risk.kycReverifyRequired,
      kycReverifyReason: risk.kycReverifyReason,
      requiresOnboarding: requiresAgeVerification || risk.requiresFaceKyc,
      isProfileCompleted,
      requiresProfileSetup: !isProfileCompleted,
      user: this.sanitizeUser(user),
      legalWarning: YEMATA_CONSTANTS.LEGAL_WARNINGS.UNDER_18,
    };
  }

  async loginWithGoogle(dto: GoogleAuthDto, deviceFingerprint?: string) {
    const { googleSub, email, displayName } = await this.resolveGoogleIdentity(dto);
    const deviceHash = hashDeviceFingerprint(deviceFingerprint);

    let result = await this.db.query<UserAuthRow>(
      `SELECT ${USER_AUTH_COLUMNS}
       FROM users WHERE google_id = $1 OR email = $2 LIMIT 1`,
      [googleSub, email],
    );

    let isNewUser = false;
    let user = result.rows[0];

    if (!user) {
      isNewUser = true;
      result = await this.db.query<UserAuthRow>(
        `INSERT INTO users (google_id, email, display_name, birth_date, drinking_capacity, trust_score, last_device_hash)
         VALUES ($1, $2, $3, '2099-01-01', 'moderate', $4, $5)
         RETURNING ${USER_AUTH_COLUMNS}`,
        [googleSub, email, displayName, YEMATA_CONSTANTS.DEFAULT_TRUST_SCORE, deviceHash],
      );
      user = result.rows[0];
    } else {
      // Backfill google_id if the existing user was matched by email
      if (!user.google_id && googleSub) {
        const backfilled = await this.db.query<UserAuthRow>(
          `UPDATE users
           SET google_id = COALESCE(google_id, $2),
               updated_at = NOW()
           WHERE id = $1 AND google_id IS NULL
           RETURNING ${USER_AUTH_COLUMNS}`,
          [user.id, googleSub],
        );
        if (backfilled.rows[0]) {
          user = backfilled.rows[0];
        }
      }
      user = await this.applyLoginDeviceRiskCheck(user, deviceHash);
    }

    if (user.account_status === 'banned') {
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.AUTH_ACCOUNT_BANNED,
        message: 'Tài khoản đã bị khóa vĩnh viễn.',
        detail: `User ${user.id} account_status is banned.`,
      });
    }

    const tokens = await this.issueTokenPair(user);
    const requiresAgeVerification = !this.hasVerifiedAdultBirthDate(user.birth_date);
    const risk = evaluateKycRisk(user);
    const isProfileCompleted = hasCompletedOnboardingProfile(user);
    return {
      ...tokens,
      isNewUser,
      requiresAgeVerification,
      requiresFaceKyc: risk.requiresFaceKyc,
      kycReverifyRequired: risk.kycReverifyRequired,
      kycReverifyReason: risk.kycReverifyReason,
      requiresOnboarding: requiresAgeVerification || risk.requiresFaceKyc,
      isProfileCompleted,
      requiresProfileSetup: !isProfileCompleted,
      user: this.sanitizeUser(user),
      legalWarning: YEMATA_CONSTANTS.LEGAL_WARNINGS.UNDER_18,
    };
  }

  async verifyAgeAndKyc(userId: string, dto: VerifyAgeKycDto, deviceFingerprint?: string) {
    if (!dto.gpsConsent) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.AUTH_GPS_CONSENT_REQUIRED,
        message:
          'Theo Nghị định 13/2023/NĐ-CP, bạn cần đồng ý quyền truy cập vị trí để sử dụng tính năng tìm bạn nhậu gần đây.',
        detail: 'gpsConsent must be true.',
      });
    }

    const existingRes = await this.db.query<UserAuthRow>(
      `SELECT ${USER_AUTH_COLUMNS} FROM users WHERE id = $1`,
      [userId],
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      throw new UnauthorizedException({
        code: YEMATA_ERROR_CODES.AUTH_USER_NOT_FOUND,
        message: 'Không tìm thấy tài khoản.',
        detail: `User ${userId} does not exist.`,
      });
    }

    if (!isAdult(dto.birthDate)) {
      const blockId = existing.phone ?? existing.email ?? userId;
      // Record underage session block for 24h (FR-01 BR-01.1)
      await this.redis.client.set(
        REDIS_KEYS.underageBlockedSession(blockId),
        '1',
        'EX',
        86400,
      );
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.AUTH_UNDERAGE_BLOCKED,
        message: `Hệ thống từ chối đăng ký vì bạn chưa đủ 18 tuổi. ${YEMATA_CONSTANTS.LEGAL_WARNINGS.UNDER_18}`,
        detail: `Provided birthDate ${dto.birthDate} is under 18 years old.`,
      });
    }

    // Security: verify-age-kyc handles 18+ DOB & Decree 13 GPS consent ONLY.
    // Face KYC verification & 1:1 biometric enrollment/matching MUST go through
    // POST /api/auth/kyc-liveness/verify or POST /api/auth/kyc-handoff/:token/complete.
    const deviceHash = hashDeviceFingerprint(deviceFingerprint);

    const updated = await this.db.query<UserAuthRow>(
      `UPDATE users
       SET birth_date = $2::date,
           display_name = COALESCE($3, display_name),
           gender = COALESCE($4, gender),
           drinking_capacity = COALESCE($7, drinking_capacity),
           fav_drinks = COALESCE($8::text[], fav_drinks),
           fav_foods = COALESCE($9::text[], fav_foods),
           style_tags = COALESCE($10::text[], style_tags),
           gps_consent_at = COALESCE(gps_consent_at, NOW()),
           kyc_consent_at = CASE WHEN $5 THEN COALESCE(kyc_consent_at, NOW()) ELSE kyc_consent_at END,
           last_device_hash = COALESCE($6, last_device_hash),
           updated_at = NOW()
       WHERE id = $1
       RETURNING ${USER_AUTH_COLUMNS}`,
      [
        userId,
        dto.birthDate,
        dto.displayName ?? null,
        dto.gender ?? null,
        dto.kycConsent,
        deviceHash,
        dto.drinkingCapacity ?? null,
        dto.favDrinks ?? null,
        dto.favFoods ?? null,
        dto.styleTags ?? null,
      ],
    );

    const user = updated.rows[0];
    const tokens = await this.issueTokenPair(user);
    const risk = evaluateKycRisk(user);
    const isProfileCompleted = hasCompletedOnboardingProfile(user);

    return {
      ...tokens,
      user: this.sanitizeUser(user),
      kycVerified: user.is_kyc_verified,
      requiresAgeVerification: false,
      requiresFaceKyc: risk.requiresFaceKyc,
      kycReverifyRequired: risk.kycReverifyRequired,
      kycReverifyReason: risk.kycReverifyReason,
      requiresOnboarding: risk.requiresFaceKyc,
      isProfileCompleted,
      requiresProfileSetup: !isProfileCompleted,
      trustScoreBonusApplied: 0,
    };
  }

  getKycChallenge() {
    const gestures = YEMATA_CONSTANTS.KYC_GESTURES;
    const gesture = gestures[randomInt(0, gestures.length)];
    return {
      gesture,
      instruction: this.gestureInstruction(gesture),
      trustBonus: YEMATA_CONSTANTS.KYC_TRUST_BONUS,
    };
  }

  /**
   * Generates a 5-minute single-use Face Liveness Verification session in Redis (Hard Gate).
   * Combines 2 randomized real-person checks: (1) head/face movement + (2) random hand gesture.
   */
  async createKycLivenessSession(userId: string) {
    const steps = this.buildLivenessSteps();
    const sessionId = randomBytes(24).toString('base64url');
    const expiresInSeconds = YEMATA_CONSTANTS.KYC_LIVENESS_SESSION_TTL_SECONDS;
    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();
    const gestureStep = steps[1];

    await this.redis.client.set(
      REDIS_KEYS.kycLivenessSession(sessionId),
      JSON.stringify({
        userId,
        status: 'pending',
        steps,
        gesture: gestureStep.code,
        expiresAt,
      }),
      'EX',
      expiresInSeconds,
    );

    return {
      sessionId,
      steps,
      gesture: gestureStep.code,
      instruction: gestureStep.instruction,
      minFrames: YEMATA_CONSTANTS.KYC_LIVENESS_MIN_FRAMES,
      minMotionScore: YEMATA_CONSTANTS.KYC_LIVENESS_MIN_MOTION_SCORE,
      expiresInSeconds,
      expiresAt,
      trustBonus: YEMATA_CONSTANTS.KYC_TRUST_BONUS,
    };
  }

  /**
   * Verifies a live camera Face Liveness capture against the server-issued Redis challenge session.
   * Rejects static photos, replayed sessions, wrong user ownership, and missing movements.
   */
  async verifyKycLiveness(
    userId: string,
    dto: VerifyKycLivenessDto,
    deviceFingerprint?: string,
  ) {
    if (!dto.kycConsent) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.KYC_CONSENT_REQUIRED,
        message: 'Theo Nghị định 13/2023/NĐ-CP, bạn cần đồng ý xác thực khuôn mặt KYC.',
        detail: 'kycConsent must be true.',
      });
    }

    const key = REDIS_KEYS.kycLivenessSession(dto.sessionId);
    const raw = await this.redis.client.get(key);
    if (!raw) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.KYC_LIVENESS_SESSION_EXPIRED,
        message: 'Phiên quét khuôn mặt không tồn tại hoặc đã hết hạn 5 phút. Vui lòng quét lại.',
        detail: `Liveness session ${dto.sessionId} not found or expired.`,
      });
    }

    const session = JSON.parse(raw) as {
      userId: string;
      status: 'pending' | 'completed';
      steps: Array<{ code: string; order: number; instruction: string }>;
      gesture: string;
      expiresAt: string;
    };

    if (session.userId !== userId) {
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.AUTH_TOKEN_INVALID,
        message: 'Phiên quét khuôn mặt không thuộc về tài khoản của bạn.',
        detail: `Liveness session ${dto.sessionId} belongs to a different user.`,
      });
    }

    if (session.status !== 'pending') {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.KYC_LIVENESS_SESSION_EXPIRED,
        message: 'Phiên quét khuôn mặt này đã được sử dụng. Vui lòng tạo phiên quét mới.',
        detail: `Liveness session ${dto.sessionId} already consumed.`,
      });
    }

    this.assertLivenessTelemetryValid(session.steps, {
      completedSteps: dto.completedSteps,
      capturedViaCamera: dto.capturedViaCamera,
      faceDetected: dto.faceDetected,
      livenessFramesCount: dto.livenessFramesCount,
      motionScore: dto.motionScore,
      livenessEngine: dto.livenessEngine,
      scanDurationMs: dto.scanDurationMs,
      multipleFacesDetected: dto.multipleFacesDetected,
      stepEvidence: dto.stepEvidence,
    });

    const existingRes = await this.db.query<UserAuthRow>(
      `SELECT ${USER_AUTH_COLUMNS} FROM users WHERE id = $1`,
      [userId],
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      throw new UnauthorizedException({
        code: YEMATA_ERROR_CODES.AUTH_USER_NOT_FOUND,
        message: 'Không tìm thấy tài khoản.',
        detail: `User ${userId} does not exist.`,
      });
    }

    if (dto.birthDate && !isAdult(dto.birthDate)) {
      const blockId = existing.phone ?? existing.email ?? existing.id;
      await this.redis.client.set(
        REDIS_KEYS.underageBlockedSession(blockId),
        '1',
        'EX',
        86400,
      );
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.AUTH_UNDERAGE_BLOCKED,
        message: `Hệ thống từ chối đăng ký vì bạn chưa đủ 18 tuổi. ${YEMATA_CONSTANTS.LEGAL_WARNINGS.UNDER_18}`,
        detail: `Provided birthDate ${dto.birthDate} is under 18 years old.`,
      });
    }

    const nextBirthDate = dto.birthDate ?? null;
    if (nextBirthDate && !dto.gpsConsent) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.AUTH_GPS_CONSENT_REQUIRED,
        message:
          'Theo Nghị định 13/2023/NĐ-CP, bạn cần đồng ý quyền truy cập vị trí để sử dụng tính năng tìm bạn nhậu gần đây.',
        detail: 'gpsConsent must be true when verifying age.',
      });
    }

    // Server-side 1:1 biometric enrollment (first scan) or owner face comparison (later scans)
    let faceMatch: FaceMatchResult;
    try {
      faceMatch = await this.faceBiometrics.verifyAgainstEnrollment({
        userId,
        selfieUrl: dto.selfieUrl,
        purpose: 'kyc_liveness',
        enrollIfMissing: true,
        throwOnMismatch: true,
      });
    } catch (err) {
      // Consume session on face mismatch so mismatched telemetry cannot be replayed
      const code = (err as { response?: { code?: string } }).response?.code;
      if (code === YEMATA_ERROR_CODES.KYC_FACE_MISMATCH) {
        await this.redis.client.del(key);
      }
      throw err;
    }

    const kycBonus = !existing.is_kyc_verified ? YEMATA_CONSTANTS.KYC_TRUST_BONUS : 0;
    const nextTrustScore = Math.min(
      YEMATA_CONSTANTS.MAX_TRUST_SCORE,
      existing.trust_score + kycBonus,
    );

    const deviceHash = hashDeviceFingerprint(deviceFingerprint);

    const updated = await this.db.query<UserAuthRow>(
      `UPDATE users
       SET birth_date = COALESCE($2::date, birth_date),
           display_name = COALESCE($3, display_name),
           gender = COALESCE($4, gender),
           gps_consent_at = CASE WHEN $5 THEN COALESCE(gps_consent_at, NOW()) ELSE gps_consent_at END,
           kyc_consent_at = COALESCE(kyc_consent_at, NOW()),
           kyc_selfie_url = $6,
           kyc_gesture = $7,
           is_kyc_verified = TRUE,
           kyc_verified_at = NOW(),
           kyc_reverify_required = FALSE,
           kyc_reverify_reason = NULL,
           last_device_hash = COALESCE($9, last_device_hash),
           trust_score = $8,
           updated_at = NOW()
       WHERE id = $1
       RETURNING ${USER_AUTH_COLUMNS}`,
      [
        userId,
        nextBirthDate,
        dto.displayName ?? null,
        dto.gender ?? null,
        dto.gpsConsent,
        dto.selfieUrl,
        session.gesture,
        nextTrustScore,
        deviceHash,
      ],
    );

    // Consume session immediately so it can never be replayed
    await this.redis.client.set(
      key,
      JSON.stringify({ ...session, status: 'completed' }),
      'EX',
      60,
    );

    const updatedUser = updated.rows[0];
    const tokens = await this.issueTokenPair(updatedUser);
    const requiresAgeVerification = !this.hasVerifiedAdultBirthDate(updatedUser.birth_date);
    const isProfileCompleted = hasCompletedOnboardingProfile(updatedUser);

    return {
      livenessPassed: true,
      kycVerified: true,
      faceMatch,
      requiresAgeVerification,
      requiresFaceKyc: false,
      kycReverifyRequired: false,
      kycReverifyReason: null,
      requiresOnboarding: requiresAgeVerification,
      isProfileCompleted,
      requiresProfileSetup: !isProfileCompleted,
      trustScoreBonusApplied: kycBonus,
      ...tokens,
      user: this.sanitizeUser(updatedUser),
    };
  }

  /**
   * Transparent self-service audit view for the logged-in user (Decree 13/2023/ND-CP):
   * returns enrollment status, threshold %, mismatch count, and recent verification logs
   * (NEVER exposes the biometric descriptor vector).
   */
  async getKycFaceStatus(userId: string) {
    const [userRes, historyRes] = await Promise.all([
      this.db.query<{
        is_kyc_verified: boolean;
        kyc_verified_at: string | null;
        kyc_face_enrolled_at: string | null;
        kyc_face_mismatch_count: number;
        kyc_reverify_required: boolean;
        kyc_reverify_reason: string | null;
        trust_score: number;
      }>(
        `SELECT is_kyc_verified, kyc_verified_at::text, kyc_face_enrolled_at::text,
                kyc_face_mismatch_count, kyc_reverify_required, kyc_reverify_reason, trust_score
         FROM users WHERE id = $1`,
        [userId],
      ),
      this.db.query<{
        id: string;
        purpose: string;
        outcome: string;
        distance: number | null;
        similarity: number | null;
        detection_score: number | null;
        reason: string | null;
        created_at: string;
      }>(
        `SELECT id, purpose, outcome, distance, similarity, detection_score, reason, created_at::text
         FROM kyc_face_verifications
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 20`,
        [userId],
      ),
    ]);

    const user = userRes.rows[0];
    if (!user) {
      throw new UnauthorizedException({
        code: YEMATA_ERROR_CODES.AUTH_USER_NOT_FOUND,
        message: 'Không tìm thấy tài khoản.',
      });
    }
    const risk = evaluateKycRisk(user);
    return {
      isKycVerified: risk.isKycVerified,
      kycVerifiedAt: risk.kycVerifiedAt,
      faceEnrolled: Boolean(user.kyc_face_enrolled_at),
      faceEnrolledAt: user.kyc_face_enrolled_at,
      kycReverifyRequired: risk.kycReverifyRequired,
      kycReverifyReason: risk.kycReverifyReason,
      mismatchCount: user.kyc_face_mismatch_count,
      maxMismatchesBeforeLock: YEMATA_CONSTANTS.KYC_FACE_MAX_MISMATCHES,
      matchThresholdDistance: YEMATA_CONSTANTS.KYC_FACE_MATCH_THRESHOLD,
      matchThresholdPercent: Math.round((1 - YEMATA_CONSTANTS.KYC_FACE_MATCH_THRESHOLD) * 100),
      recentVerifications: historyRes.rows.map((r) => ({
        id: r.id,
        purpose: r.purpose,
        outcome: r.outcome,
        similarity: r.similarity,
        distance: r.distance,
        detectionScore: r.detection_score,
        reason: r.reason,
        createdAt: r.created_at,
      })),
    };
  }

  /**
   * Generates a 10-minute Desktop->Mobile QR Handoff token for Face Liveness KYC (API_UI_GAP.md).
   */
  async createKycHandoff(userId: string) {
    const livenessSteps = this.buildLivenessSteps();
    const gestureStep = livenessSteps[1];
    const handoffToken = randomBytes(24).toString('base64url');
    const expiresInSeconds = 600;
    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();

    await this.redis.client.set(
      REDIS_KEYS.kycHandoff(handoffToken),
      JSON.stringify({
        userId,
        status: 'pending',
        gesture: gestureStep.code,
        instruction: gestureStep.instruction,
        livenessSteps,
        expiresAt,
      }),
      'EX',
      expiresInSeconds,
    );

    const appUrl = (this.configService.get<string>('APP_PUBLIC_URL') ?? 'http://localhost:3000').replace(
      /\/+$/,
      '',
    );

    return {
      handoffToken,
      handoffUrl: `${appUrl}/kyc/handoff/${handoffToken}`,
      gesture: gestureStep.code,
      instruction: gestureStep.instruction,
      livenessSteps,
      minFrames: YEMATA_CONSTANTS.KYC_LIVENESS_MIN_FRAMES,
      minMotionScore: YEMATA_CONSTANTS.KYC_LIVENESS_MIN_MOTION_SCORE,
      expiresInSeconds,
      expiresAt,
    };
  }

  async getKycHandoffStatus(userId: string, handoffToken: string) {
    const raw = await this.redis.client.get(REDIS_KEYS.kycHandoff(handoffToken));
    if (!raw) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.KYC_HANDOFF_EXPIRED,
        message: 'Phiên QR xác thực KYC không tồn tại hoặc đã hết hạn 10 phút.',
        detail: `KYC handoff token ${handoffToken} not found or expired.`,
      });
    }

    const record = JSON.parse(raw) as {
      userId: string;
      status: 'pending' | 'completed';
      gesture: string;
      instruction: string;
      expiresAt: string;
      result?: {
        accessToken: string;
        refreshToken: string;
        user: ReturnType<AuthService['sanitizeUser']>;
        kycVerified: boolean;
        trustScoreBonusApplied: number;
      };
    };

    if (record.userId !== userId) {
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.AUTH_TOKEN_INVALID,
        message: 'Bạn không có quyền truy cập phiên QR KYC này.',
        detail: `Handoff token ${handoffToken} belongs to a different user.`,
      });
    }

    return {
      handoffToken,
      status: record.status,
      gesture: record.gesture,
      instruction: record.instruction,
      expiresAt: record.expiresAt,
      ...(record.result ?? {}),
    };
  }

  /**
   * Public non-sensitive metadata for cold-start mobile browsers scanning a Desktop KYC QR (BE-1).
   * Returns only gesture, instruction, status, and expiresAt (NEVER tokens or user PII).
   */
  async getPublicKycHandoffInfo(handoffToken: string) {
    const raw = await this.redis.client.get(REDIS_KEYS.kycHandoff(handoffToken));
    if (!raw) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.KYC_HANDOFF_EXPIRED,
        message: 'Phiên QR xác thực KYC không tồn tại hoặc đã hết hạn 10 phút.',
        detail: `KYC handoff token ${handoffToken} not found or expired.`,
      });
    }

    const record = JSON.parse(raw) as {
      status: 'pending' | 'completed';
      gesture: string;
      instruction: string;
      livenessSteps?: Array<{ code: string; order: number; instruction: string }>;
      expiresAt: string;
    };

    return {
      handoffToken,
      status: record.status,
      gesture: record.gesture,
      instruction: record.instruction,
      livenessSteps: record.livenessSteps ?? [
        {
          code: 'turn_left_right',
          order: 1,
          instruction: this.livenessMovementInstruction('turn_left_right'),
        },
        { code: record.gesture, order: 2, instruction: record.instruction },
      ],
      minFrames: YEMATA_CONSTANTS.KYC_LIVENESS_MIN_FRAMES,
      minMotionScore: YEMATA_CONSTANTS.KYC_LIVENESS_MIN_MOTION_SCORE,
      expiresAt: record.expiresAt,
    };
  }

  async completeKycHandoff(handoffToken: string, dto: CompleteKycHandoffDto) {
    const key = REDIS_KEYS.kycHandoff(handoffToken);
    const raw = await this.redis.client.get(key);
    if (!raw) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.KYC_HANDOFF_EXPIRED,
        message: 'Liên kết QR KYC không tồn tại hoặc đã hết hạn.',
        detail: `KYC handoff token ${handoffToken} not found or expired.`,
      });
    }

    const record = JSON.parse(raw) as {
      userId: string;
      status: 'pending' | 'completed';
      gesture: string;
      instruction: string;
      livenessSteps?: Array<{ code: string; order: number; instruction: string }>;
      expiresAt: string;
    };

    if (record.status === 'completed') {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.KYC_HANDOFF_EXPIRED,
        message: 'Phiên QR KYC này đã được hoàn tất trước đó.',
        detail: `Handoff token ${handoffToken} already completed.`,
      });
    }

    const expectedSteps = record.livenessSteps ?? [
      { code: record.gesture, order: 1, instruction: record.instruction },
    ];
    this.assertLivenessTelemetryValid(expectedSteps, dto.liveness);

    const existingRes = await this.db.query<UserAuthRow>(
      `SELECT ${USER_AUTH_COLUMNS} FROM users WHERE id = $1`,
      [record.userId],
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.AUTH_USER_NOT_FOUND,
        message: 'Không tìm thấy tài khoản.',
        detail: `User ${record.userId} does not exist.`,
      });
    }

    if (!dto.kycConsent) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.KYC_CONSENT_REQUIRED,
        message: 'Theo Nghị định 13/2023/NĐ-CP, bạn cần đồng ý xác thực khuôn mặt KYC.',
        detail: 'kycConsent must be true.',
      });
    }

    if (!dto.gpsConsent) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.AUTH_GPS_CONSENT_REQUIRED,
        message:
          'Theo Nghị định 13/2023/NĐ-CP, bạn cần đồng ý quyền truy cập vị trí để sử dụng tính năng tìm bạn nhậu gần đây.',
        detail: 'gpsConsent must be true.',
      });
    }

    if (dto.birthDate && !isAdult(dto.birthDate)) {
      const blockId = existing.phone ?? existing.email ?? existing.id;
      await this.redis.client.set(
        REDIS_KEYS.underageBlockedSession(blockId),
        '1',
        'EX',
        86400,
      );
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.AUTH_UNDERAGE_BLOCKED,
        message: `Hệ thống từ chối đăng ký vì bạn chưa đủ 18 tuổi. ${YEMATA_CONSTANTS.LEGAL_WARNINGS.UNDER_18}`,
        detail: `Provided birthDate ${dto.birthDate} is under 18 years old.`,
      });
    }

    // Server-side 1:1 biometric enrollment (first scan) or owner comparison (re-scan)
    const faceMatch = await this.faceBiometrics.verifyAgainstEnrollment({
      userId: record.userId,
      selfieUrl: dto.kycSelfieUrl,
      purpose: 'kyc_handoff',
      enrollIfMissing: true,
      throwOnMismatch: true,
    });

    const kycBonus = !existing.is_kyc_verified ? YEMATA_CONSTANTS.KYC_TRUST_BONUS : 0;
    const nextTrustScore = Math.min(
      YEMATA_CONSTANTS.MAX_TRUST_SCORE,
      existing.trust_score + kycBonus,
    );

    const updated = await this.db.query<UserAuthRow>(
      `UPDATE users
       SET birth_date = COALESCE($2::date, birth_date),
           display_name = COALESCE($3, display_name),
           gender = COALESCE($4, gender),
           gps_consent_at = COALESCE(gps_consent_at, NOW()),
           kyc_consent_at = COALESCE(kyc_consent_at, NOW()),
           kyc_selfie_url = $5,
           kyc_gesture = $6,
           is_kyc_verified = TRUE,
           kyc_verified_at = NOW(),
           kyc_reverify_required = FALSE,
           kyc_reverify_reason = NULL,
           trust_score = $7,
           updated_at = NOW()
       WHERE id = $1
       RETURNING ${USER_AUTH_COLUMNS}`,
      [
        record.userId,
        dto.birthDate ?? null,
        dto.displayName ?? null,
        dto.gender ?? null,
        dto.kycSelfieUrl,
        record.gesture,
        nextTrustScore,
      ],
    );

    const updatedUser = updated.rows[0];
    const tokens = await this.issueTokenPair(updatedUser);
    const requiresAgeVerification = !this.hasVerifiedAdultBirthDate(updatedUser.birth_date);
    const isProfileCompleted = hasCompletedOnboardingProfile(updatedUser);
    const kycResult = {
      ...tokens,
      user: this.sanitizeUser(updatedUser),
      kycVerified: true,
      faceMatch,
      requiresAgeVerification,
      isProfileCompleted,
      requiresProfileSetup: !isProfileCompleted,
      trustScoreBonusApplied: kycBonus,
    };

    await this.redis.client.set(
      key,
      JSON.stringify({
        ...record,
        status: 'completed',
        result: kycResult,
      }),
      'EX',
      300,
    );

    await this.notificationService.emitToUser({
      eventCode: 'EVT_REVIEW_PROMPT',
      userId: record.userId,
      title: 'Xác thực Selfie KYC thành công ✓',
      body: 'Hồ sơ của bạn đã được gắn tích xanh KYC và cộng +15 điểm uy tín!',
      data: {
        kind: 'kyc_handoff_completed',
        handoffToken,
        kycVerified: kycResult.kycVerified,
        user: kycResult.user,
      },
    });

    return {
      handoffToken,
      status: 'completed' as const,
      ...kycResult,
    };
  }

  async refreshTokens(refreshToken: string) {
    const tokenHash = this.hashToken(refreshToken);
    const rowRes = await this.db.query<{
      id: string;
      user_id: string;
      expires_at: string;
      revoked_at: string | null;
    }>(
      `SELECT id, user_id, expires_at::text, revoked_at::text
       FROM refresh_tokens WHERE token_hash = $1 LIMIT 1`,
      [tokenHash],
    );

    const record = rowRes.rows[0];
    if (!record || record.revoked_at || new Date(record.expires_at) <= new Date()) {
      throw new UnauthorizedException({
        code: YEMATA_ERROR_CODES.AUTH_REFRESH_TOKEN_INVALID,
        message: 'Refresh token không hợp lệ hoặc đã hết hạn.',
        detail: !record
          ? 'Refresh token not found.'
          : record.revoked_at
            ? 'Refresh token was already rotated/revoked.'
            : 'Refresh token expired.',
      });
    }

    // Revoke old token (rotation)
    await this.db.query(`UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1`, [
      record.id,
    ]);

    const userRes = await this.db.query<UserAuthRow>(
      `SELECT ${USER_AUTH_COLUMNS} FROM users WHERE id = $1`,
      [record.user_id],
    );
    const user = userRes.rows[0];
    if (!user || user.account_status === 'banned') {
      throw new ForbiddenException({
        code: YEMATA_ERROR_CODES.AUTH_ACCOUNT_BANNED,
        message: 'Tài khoản không khả dụng.',
        detail: !user ? 'User deleted.' : 'User is banned.',
      });
    }

    const tokens = await this.issueTokenPair(user);
    return { ...tokens, user: this.sanitizeUser(user) };
  }

  async logout(refreshToken?: string) {
    if (refreshToken) {
      await this.db.query(
        `UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1`,
        [this.hashToken(refreshToken)],
      );
    }
    return { message: 'Đăng xuất thành công.' };
  }

  private async resolveGoogleIdentity(dto: GoogleAuthDto): Promise<{
    googleSub: string;
    email: string;
    displayName: string;
  }> {
    const googleClientId = (this.configService.get<string>('GOOGLE_CLIENT_ID') ?? '').trim();
    const isProd = (this.configService.get<string>('NODE_ENV') ?? 'development') === 'production';

    if (!googleClientId) {
      if (isProd) {
        throw new ServiceUnavailableException({
          code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
          message: 'Đăng nhập Google chưa được cấu hình trên máy chủ (thiếu GOOGLE_CLIENT_ID).',
          detail: 'GOOGLE_CLIENT_ID env var must be configured in production.',
        });
      }
      const googleSub = createHash('sha256').update(dto.idToken).digest('hex').slice(0, 32);
      return {
        googleSub,
        email: dto.email?.toLowerCase() ?? `google_${googleSub.slice(0, 10)}@yemata.local`,
        displayName: dto.displayName?.trim() || 'Yemata Member',
      };
    }

    // Hardcoded trusted Google tokeninfo endpoint (zero user-controlled URL / SSRF-safe)
    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(dto.idToken)}`,
      { signal: AbortSignal.timeout(5000) },
    );

    if (!verifyRes.ok) {
      throw new UnauthorizedException({
        code: YEMATA_ERROR_CODES.AUTH_GOOGLE_INVALID,
        message: 'Google ID Token không hợp lệ hoặc đã hết hạn.',
        detail: `Google tokeninfo returned HTTP ${verifyRes.status}.`,
      });
    }

    const tokenInfo = (await verifyRes.json()) as {
      aud?: string;
      sub?: string;
      email?: string;
      email_verified?: string | boolean;
      name?: string;
      exp?: string;
    };

    const isEmailVerified =
      tokenInfo.email_verified === true || tokenInfo.email_verified === 'true';
    const isExpired = tokenInfo.exp ? Number(tokenInfo.exp) * 1000 <= Date.now() : false;

    if (
      tokenInfo.aud !== googleClientId ||
      !tokenInfo.sub ||
      !tokenInfo.email ||
      !isEmailVerified ||
      isExpired
    ) {
      throw new UnauthorizedException({
        code: YEMATA_ERROR_CODES.AUTH_GOOGLE_INVALID,
        message: 'Xác thực Google thất bại (token sai audience hoặc email chưa xác minh).',
        detail: 'Google ID token claims verification failed.',
      });
    }

    return {
      googleSub: tokenInfo.sub,
      email: tokenInfo.email.toLowerCase(),
      displayName: tokenInfo.name?.trim() || dto.displayName?.trim() || 'Yemata Member',
    };
  }

  private async issueTokenPair(user: UserAuthRow) {
    const payload: AuthUserPayload = {
      sub: user.id,
      phone: user.phone,
      email: user.email,
      isAdultVerified: this.hasVerifiedAdultBirthDate(user.birth_date),
      isKycVerified: user.is_kyc_verified,
      accountStatus: user.account_status,
      subscriptionTier: user.subscription_tier,
    };

    const accessSecret =
      this.configService.get<string>('JWT_ACCESS_SECRET') ?? 'dev-access-secret';
    const accessExpiresIn = this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') ?? '15m';

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: accessSecret,
      expiresIn: accessExpiresIn as `${number}m`,
    });

    const refreshToken = randomBytes(48).toString('base64url');
    const tokenHash = this.hashToken(refreshToken);
    const refreshExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.db.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
      [user.id, tokenHash, refreshExpiresAt.toISOString()],
    );

    return { accessToken, refreshToken };
  }

  private async findUserByPhone(phone: string): Promise<UserAuthRow | undefined> {
    const res = await this.db.query<UserAuthRow>(
      `SELECT ${USER_AUTH_COLUMNS} FROM users WHERE phone = $1 LIMIT 1`,
      [phone],
    );
    return res.rows[0];
  }

  private async applyLoginDeviceRiskCheck(
    user: UserAuthRow,
    deviceHash: string | null,
  ): Promise<UserAuthRow> {
    if (!deviceHash) return user;
    const isNewDeviceForVerifiedUser =
      user.is_kyc_verified && Boolean(user.last_device_hash) && user.last_device_hash !== deviceHash;

    const updated = await this.db.query<UserAuthRow>(
      `UPDATE users
       SET last_device_hash = $2,
           kyc_reverify_required = CASE WHEN $3 THEN TRUE ELSE kyc_reverify_required END,
           kyc_reverify_reason = CASE WHEN $3 THEN 'new_device' ELSE kyc_reverify_reason END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING ${USER_AUTH_COLUMNS}`,
      [user.id, deviceHash, isNewDeviceForVerifiedUser],
    );
    return updated.rows[0] ?? user;
  }

  private hasVerifiedAdultBirthDate(birthDate: string): boolean {
    if (!birthDate || birthDate.startsWith('2099')) return false;
    return isAdult(birthDate);
  }

  private normalizeVnPhone(phone: string): string {
    const cleaned = phone.trim().replace(/[\s.-]/g, '');
    if (cleaned.startsWith('0')) {
      return `+84${cleaned.slice(1)}`;
    }
    return cleaned;
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private sanitizeUser(user: UserAuthRow) {
    const risk = evaluateKycRisk(user);
    const isProfileCompleted = hasCompletedOnboardingProfile(user);
    return {
      id: user.id,
      phone: user.phone,
      email: user.email,
      displayName: user.display_name,
      isKycVerified: risk.isKycVerified,
      kycVerifiedAt: risk.kycVerifiedAt,
      kycFaceEnrolled: Boolean(user.kyc_face_enrolled_at),
      kycFaceEnrolledAt: user.kyc_face_enrolled_at,
      kycReverifyRequired: risk.kycReverifyRequired,
      kycReverifyReason: risk.kycReverifyReason,
      requiresFaceKyc: risk.requiresFaceKyc,
      trustScore: user.trust_score,
      accountStatus: user.account_status,
      subscriptionTier: user.subscription_tier,
      isAdultVerified: this.hasVerifiedAdultBirthDate(user.birth_date),
      isProfileCompleted,
      requiresProfileSetup: !isProfileCompleted,
    };
  }

  private buildLivenessSteps() {
    const movements = YEMATA_CONSTANTS.KYC_LIVENESS_MOVEMENTS;
    const movement = movements[randomInt(0, movements.length)];
    const gestures = YEMATA_CONSTANTS.KYC_GESTURES;
    const gesture = gestures[randomInt(0, gestures.length)];
    return [
      {
        code: movement,
        order: 1,
        instruction: this.livenessMovementInstruction(movement),
      },
      {
        code: gesture,
        order: 2,
        instruction: this.gestureInstruction(gesture),
      },
    ];
  }

  private assertLivenessTelemetryValid(
    expectedSteps: Array<{ code: string; order: number; instruction: string }>,
    telemetry: LivenessTelemetryDto,
  ) {
    if (!telemetry.capturedViaCamera) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.KYC_LIVENESS_FAILED,
        message: 'Bắt buộc quét khuôn mặt trực tiếp qua Camera (không chấp nhận ảnh tải từ thư viện).',
        detail: 'capturedViaCamera must be true.',
      });
    }

    if (!telemetry.faceDetected) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.KYC_LIVENESS_FAILED,
        message: 'Không phát hiện rõ khuôn mặt trong khung oval. Vui lòng giữ đủ sáng và thử lại.',
        detail: 'faceDetected must be true.',
      });
    }

    if (telemetry.multipleFacesDetected) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.KYC_FACE_MULTIPLE,
        message: 'Phát hiện nhiều hơn 1 khuôn mặt trong quá trình quét. Chỉ chủ tài khoản được ở trong khung.',
        detail: 'multipleFacesDetected is true.',
      });
    }

    if (telemetry.livenessFramesCount < YEMATA_CONSTANTS.KYC_LIVENESS_MIN_FRAMES) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.KYC_LIVENESS_FAILED,
        message: 'Không phát hiện đủ khung hình chuyển động người thật. Vui lòng quét lại theo hướng dẫn.',
        detail: `livenessFramesCount=${telemetry.livenessFramesCount} < ${YEMATA_CONSTANTS.KYC_LIVENESS_MIN_FRAMES}.`,
      });
    }

    if (telemetry.scanDurationMs < YEMATA_CONSTANTS.KYC_LIVENESS_MIN_DURATION_MS) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.KYC_LIVENESS_FAILED,
        message: 'Thời gian quét quá ngắn, không đủ bằng chứng chuyển động người thật.',
        detail: `scanDurationMs=${telemetry.scanDurationMs} < ${YEMATA_CONSTANTS.KYC_LIVENESS_MIN_DURATION_MS}.`,
      });
    }

    const completedSet = new Set(telemetry.completedSteps);
    const missing = expectedSteps.filter((step) => !completedSet.has(step.code));
    if (missing.length > 0) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.KYC_LIVENESS_FAILED,
        message: 'Bạn chưa hoàn tất đủ các bước chuyển động & cử chỉ xác thực khuôn mặt.',
        detail: `Missing required liveness steps: ${missing.map((s) => s.code).join(', ')}.`,
      });
    }

    // Strictly verify per-step machine-measured evidence against server-issued challenge
    const evidenceByCode = new Map(telemetry.stepEvidence.map((ev) => [ev.code, ev]));
    for (const step of expectedSteps) {
      const ev = evidenceByCode.get(step.code);
      if (!ev || ev.framesObserved < 2) {
        throw new BadRequestException({
          code: YEMATA_ERROR_CODES.KYC_LIVENESS_FAILED,
          message: `Chưa ghi nhận đủ bằng chứng thực hiện bước "${step.instruction}".`,
          detail: `Missing or insufficient stepEvidence for step=${step.code}.`,
        });
      }

      switch (step.code) {
        case 'turn_left_right':
          if (
            (ev.yawLeftMaxDeg ?? 0) < YEMATA_CONSTANTS.KYC_LIVENESS_MIN_YAW_DEG ||
            (ev.yawRightMaxDeg ?? 0) < YEMATA_CONSTANTS.KYC_LIVENESS_MIN_YAW_DEG
          ) {
            throw new BadRequestException({
              code: YEMATA_ERROR_CODES.KYC_LIVENESS_FAILED,
              message: 'Chưa quay đầu rõ sang cả 2 bên trái và phải theo yêu cầu.',
              detail: `turn_left_right yawLeft=${ev.yawLeftMaxDeg ?? 0}, yawRight=${ev.yawRightMaxDeg ?? 0} (min ${YEMATA_CONSTANTS.KYC_LIVENESS_MIN_YAW_DEG} deg).`,
            });
          }
          break;
        case 'blink_twice':
          if ((ev.blinkCount ?? 0) < 2) {
            throw new BadRequestException({
              code: YEMATA_ERROR_CODES.KYC_LIVENESS_FAILED,
              message: 'Chưa phát hiện đủ 2 lần chớp mắt rõ ràng theo yêu cầu.',
              detail: `blink_twice blinkCount=${ev.blinkCount ?? 0} (min 2).`,
            });
          }
          break;
        case 'smile_natural':
          if ((ev.smileScore ?? 0) < YEMATA_CONSTANTS.KYC_LIVENESS_MIN_SMILE_SCORE) {
            throw new BadRequestException({
              code: YEMATA_ERROR_CODES.KYC_LIVENESS_FAILED,
              message: 'Chưa phát hiện nụ cười rõ ràng theo yêu cầu.',
              detail: `smile_natural smileScore=${ev.smileScore ?? 0} (min ${YEMATA_CONSTANTS.KYC_LIVENESS_MIN_SMILE_SCORE}).`,
            });
          }
          break;
        case 'thumbs_up':
        case 'peace_sign':
        case 'pointing_up':
          if ((ev.gestureScore ?? 0) < YEMATA_CONSTANTS.KYC_LIVENESS_MIN_GESTURE_SCORE) {
            throw new BadRequestException({
              code: YEMATA_ERROR_CODES.KYC_LIVENESS_FAILED,
              message: `Cử chỉ tay chưa khớp yêu cầu: ${step.instruction}.`,
              detail: `${step.code} gestureScore=${ev.gestureScore ?? 0} (min ${YEMATA_CONSTANTS.KYC_LIVENESS_MIN_GESTURE_SCORE}).`,
            });
          }
          break;
        case 'wave_hand':
          if (
            (ev.gestureScore ?? 0) < YEMATA_CONSTANTS.KYC_LIVENESS_MIN_GESTURE_SCORE ||
            (ev.waveAmplitude ?? 0) < 0.06
          ) {
            throw new BadRequestException({
              code: YEMATA_ERROR_CODES.KYC_LIVENESS_FAILED,
              message: 'Chưa phát hiện bàn tay mở vẫy rõ ràng trước camera.',
              detail: `wave_hand gestureScore=${ev.gestureScore ?? 0}, waveAmplitude=${ev.waveAmplitude ?? 0}.`,
            });
          }
          break;
        default:
          break;
      }
    }
  }

  private livenessMovementInstruction(movement: string): string {
    switch (movement) {
      case 'turn_left_right':
        return 'Quay đầu rõ sang trái rồi quay sang phải trong khung oval';
      case 'blink_twice':
        return 'Nhìn thẳng vào camera và chớp mắt rõ 2 lần';
      default:
        return 'Nhìn thẳng vào camera và mỉm cười tươi';
    }
  }

  private gestureInstruction(gesture: string): string {
    switch (gesture) {
      case 'thumbs_up':
        return 'Giơ ngón cái 👍 rõ cạnh khuôn mặt trước camera';
      case 'peace_sign':
        return 'Giơ 2 ngón tay chữ V ✌️ rõ cạnh khuôn mặt';
      case 'pointing_up':
        return 'Giơ 1 ngón trỏ hướng lên ☝️ rõ cạnh khuôn mặt';
      case 'wave_hand':
        return 'Mở lòng bàn tay và vẫy chào 👋 rõ trước camera';
      default:
        return 'Giơ ngón cái 👍 rõ cạnh khuôn mặt trước camera';
    }
  }
}

